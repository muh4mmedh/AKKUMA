package com.akkuma.chat.data

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.withContext

data class Chat(
    val id: Long,
    val title: String,
    val createdAt: Long,
    val updatedAt: Long,
    val pinned: Boolean,
    val preview: String,
)

data class ChatMessage(
    val id: Long,
    val chatId: Long,
    val role: String,          // "user" | "assistant"
    val content: String,
    val reasoning: String,
    val createdAt: Long,
    val stats: String,         // e.g. "12.3 tok/s · 245 tokens"
)

private class ChatDbHelper(context: Context) : SQLiteOpenHelper(context, "akkuma.db", null, 1) {
    override fun onConfigure(db: SQLiteDatabase) {
        db.setForeignKeyConstraintsEnabled(true)
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """CREATE TABLE chats (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                pinned INTEGER NOT NULL DEFAULT 0)"""
        )
        db.execSQL(
            """CREATE TABLE messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                reasoning TEXT NOT NULL DEFAULT '',
                created_at INTEGER NOT NULL,
                stats TEXT NOT NULL DEFAULT '')"""
        )
        db.execSQL("CREATE INDEX idx_messages_chat ON messages(chat_id, id)")
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) = Unit
}

/** Stores chats and messages in a local SQLite database. */
class ChatRepository(context: Context) {
    private val db = ChatDbHelper(context.applicationContext)

    // bumped on every write so observers re-query
    private val version = MutableStateFlow(0L)
    private fun changed() { version.value = version.value + 1 }

    fun observeChats(query: String = ""): Flow<List<Chat>> =
        version.map { loadChats(query) }.flowOn(Dispatchers.IO)

    fun observeMessages(chatId: Long): Flow<List<ChatMessage>> =
        version.map { loadMessages(chatId) }.flowOn(Dispatchers.IO)

    private fun loadChats(query: String): List<Chat> {
        val q = query.trim()
        val sql = buildString {
            append(
                """SELECT c.id, c.title, c.created_at, c.updated_at, c.pinned,
                   COALESCE((SELECT content FROM messages m WHERE m.chat_id = c.id ORDER BY m.id DESC LIMIT 1), '')
                   FROM chats c"""
            )
            if (q.isNotEmpty()) {
                append(" WHERE c.title LIKE ? OR EXISTS (SELECT 1 FROM messages m WHERE m.chat_id = c.id AND m.content LIKE ?)")
            }
            append(" ORDER BY c.pinned DESC, c.updated_at DESC")
        }
        val args = if (q.isNotEmpty()) arrayOf("%$q%", "%$q%") else null
        return db.readableDatabase.rawQuery(sql, args).use { c ->
            buildList {
                while (c.moveToNext()) {
                    add(
                        Chat(
                            id = c.getLong(0), title = c.getString(1), createdAt = c.getLong(2),
                            updatedAt = c.getLong(3), pinned = c.getInt(4) != 0,
                            preview = c.getString(5).take(120).replace('\n', ' '),
                        )
                    )
                }
            }
        }
    }

    private fun loadMessages(chatId: Long): List<ChatMessage> =
        db.readableDatabase.rawQuery(
            "SELECT id, chat_id, role, content, reasoning, created_at, stats FROM messages WHERE chat_id = ? ORDER BY id",
            arrayOf(chatId.toString()),
        ).use { c ->
            buildList {
                while (c.moveToNext()) {
                    add(ChatMessage(c.getLong(0), c.getLong(1), c.getString(2), c.getString(3), c.getString(4), c.getLong(5), c.getString(6)))
                }
            }
        }

    suspend fun messages(chatId: Long): List<ChatMessage> = withContext(Dispatchers.IO) { loadMessages(chatId) }

    suspend fun chat(chatId: Long): Chat? = withContext(Dispatchers.IO) { loadChats("").firstOrNull { it.id == chatId } }

    suspend fun createChat(title: String): Long = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        val id = db.writableDatabase.insert("chats", null, ContentValues().apply {
            put("title", title); put("created_at", now); put("updated_at", now)
        })
        changed(); id
    }

    suspend fun addMessage(chatId: Long, role: String, content: String, reasoning: String = "", stats: String = ""): Long =
        withContext(Dispatchers.IO) {
            val now = System.currentTimeMillis()
            val w = db.writableDatabase
            val id = w.insert("messages", null, ContentValues().apply {
                put("chat_id", chatId); put("role", role); put("content", content)
                put("reasoning", reasoning); put("created_at", now); put("stats", stats)
            })
            w.update("chats", ContentValues().apply { put("updated_at", now) }, "id = ?", arrayOf(chatId.toString()))
            changed(); id
        }

    suspend fun updateMessage(id: Long, content: String) = withContext(Dispatchers.IO) {
        db.writableDatabase.update("messages", ContentValues().apply { put("content", content) }, "id = ?", arrayOf(id.toString()))
        changed()
    }

    /** Deletes this message and everything after it in the same chat. */
    suspend fun deleteFrom(chatId: Long, messageId: Long) = withContext(Dispatchers.IO) {
        db.writableDatabase.delete("messages", "chat_id = ? AND id >= ?", arrayOf(chatId.toString(), messageId.toString()))
        changed()
    }

    suspend fun renameChat(chatId: Long, title: String) = withContext(Dispatchers.IO) {
        db.writableDatabase.update("chats", ContentValues().apply { put("title", title) }, "id = ?", arrayOf(chatId.toString()))
        changed()
    }

    suspend fun setPinned(chatId: Long, pinned: Boolean) = withContext(Dispatchers.IO) {
        db.writableDatabase.update("chats", ContentValues().apply { put("pinned", if (pinned) 1 else 0) }, "id = ?", arrayOf(chatId.toString()))
        changed()
    }

    suspend fun deleteChat(chatId: Long) = withContext(Dispatchers.IO) {
        db.writableDatabase.delete("chats", "id = ?", arrayOf(chatId.toString()))
        changed()
    }

    suspend fun deleteAll() = withContext(Dispatchers.IO) {
        db.writableDatabase.delete("chats", null, null)
        changed()
    }

    /** Plain-text export of one chat, for sharing. */
    suspend fun exportChat(chatId: Long): String = withContext(Dispatchers.IO) {
        val chat = chat(chatId)
        buildString {
            appendLine("# ${chat?.title ?: "Chat"}")
            appendLine()
            for (m in loadMessages(chatId)) {
                appendLine(if (m.role == "user") "**You:**" else "**Akkuma:**")
                appendLine(m.content)
                appendLine()
            }
        }
    }
}
