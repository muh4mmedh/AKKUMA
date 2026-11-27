package com.akkuma.trail.data

import android.content.Context
import androidx.room.withTransaction
import com.akkuma.trail.domain.Account
import com.akkuma.trail.domain.Attachment
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.Pool
import com.akkuma.trail.domain.PoolMember
import com.akkuma.trail.domain.BackupData
import com.akkuma.trail.domain.photoChange
import java.io.BufferedInputStream
import java.io.File
import java.io.InputStream
import java.io.OutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream
import com.akkuma.trail.domain.Category
import com.akkuma.trail.domain.ChangeLog
import com.akkuma.trail.domain.DEFAULT_CATEGORIES
import com.akkuma.trail.domain.Entry
import com.akkuma.trail.domain.Person
import com.akkuma.trail.domain.Profile
import com.akkuma.trail.domain.changeFor
import com.akkuma.trail.domain.decodeBackup
import com.akkuma.trail.domain.encodeBackup
import com.akkuma.trail.domain.parseRates
import com.akkuma.trail.domain.toCsv
import java.net.HttpURLConnection
import java.net.URL
import java.time.ZoneId
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withContext

private const val RATES_URL = "https://open.er-api.com/v6/latest/USD"
private const val BACKUP_JSON = "trail-backup.json"
private const val MAX_JSON = 50 * 1024 * 1024

/** Reads at most [limit] bytes; a longer stream is an error rather than a phone running out of memory. */
private fun InputStream.readLimited(limit: Int): ByteArray {
    val out = java.io.ByteArrayOutputStream()
    val buffer = ByteArray(64 * 1024)
    while (true) {
        val n = read(buffer)
        if (n < 0) break
        out.write(buffer, 0, n)
        require(out.size() <= limit) { "This backup is too large to read." }
    }
    return out.toByteArray()
}

class Repository private constructor(context: Context) {
    companion object {
        @Volatile private var instance: Repository? = null

        /** One repository (and one database connection) for the whole app. */
        fun get(context: Context): Repository =
            instance ?: synchronized(this) { instance ?: Repository(context.applicationContext).also { instance = it } }

        /** Tests run several fresh apps in one process; each needs its own database. */
        fun resetForTests() = synchronized(this) {
            instance?.db?.close()
            instance = null
        }
    }

    private val db = TrailDb.open(context)
    private val dao = db.dao()
    private val prefs = Prefs(context)
    val images = Images(context)

    val profiles: Flow<List<Profile>> = dao.profiles()
    val entries: Flow<List<Entry>> = dao.entries()
    val people: Flow<List<Person>> = dao.people()
    val categories: Flow<List<Category>> = dao.categories()
    val attachments: Flow<List<Attachment>> = dao.attachments()
    val accounts: Flow<List<Account>> = dao.accounts()

    suspend fun addAccount(a: Account): Long = dao.insertAccount(a)
    suspend fun saveAccount(a: Account) = dao.updateAccount(a)

    /** Deletes an account, only when nothing has been recorded in it. Returns whether it did. */
    suspend fun deleteAccount(id: Long): Boolean = db.withTransaction {
        if (dao.entriesInAccount(id) > 0) return@withTransaction false
        dao.deleteAccount(id)
        true
    }

    val pools: Flow<List<Pool>> = dao.pools()
    val poolMembers: Flow<List<PoolMember>> = dao.poolMembers()

    /** A new collection with [people] in it, each asked for the collection's share. */
    suspend fun addPool(profileId: Long, name: String, share: Long, people: List<Long>): Long = db.withTransaction {
        val id = dao.insertPool(Pool(profileId = profileId, name = name.trim(), share = share, createdAt = System.currentTimeMillis()))
        people.distinct().forEach { dao.insertPoolMember(PoolMember(poolId = id, personId = it, share = share)) }
        id
    }

    /**
     * Saves a collection. When its share changes, members who were on the old share move to the
     * new one; members given their own amount keep it.
     */
    suspend fun savePool(pool: Pool) = db.withTransaction {
        val old = dao.allPools().find { it.id == pool.id } ?: return@withTransaction
        dao.updatePool(pool)
        if (old.share != pool.share) {
            dao.allPoolMembers().filter { it.poolId == pool.id && it.share == old.share }
                .forEach { dao.updatePoolMember(it.copy(share = pool.share)) }
        }
    }

    /** Adds people to a collection at its share; anyone already in it is left as they are. */
    suspend fun addPoolMembers(pool: Pool, people: List<Long>) = db.withTransaction {
        val already = dao.allPoolMembers().filter { it.poolId == pool.id }.map { it.personId }.toSet()
        people.distinct().filter { it !in already }.forEach { dao.insertPoolMember(PoolMember(poolId = pool.id, personId = it, share = pool.share)) }
    }

    suspend fun savePoolMember(member: PoolMember) = dao.updatePoolMember(member)
    suspend fun removePoolMember(id: Long) = dao.deletePoolMember(id)

    /** Deletes a collection, only when nothing has been recorded in it. Returns whether it did. */
    suspend fun deletePool(id: Long): Boolean = db.withTransaction {
        if (dao.entriesInPool(id) > 0) return@withTransaction false
        dao.deleteMembersOf(id)
        dao.deletePool(id)
        true
    }
    fun changes(entryId: Long): Flow<List<ChangeLog>> = dao.changes(entryId)

    /** Deletes image files that no entry or profile uses, such as photos from an entry that was never saved. */
    suspend fun cleanUpImages() {
        val used = dao.allAttachments().map { it.file } + dao.allProfiles().mapNotNull { it.logo }
        images.keepOnly(used.toSet())
    }

    private val _active = MutableStateFlow(prefs.activeProfile)
    val activeProfile: StateFlow<Long> = _active

    fun setActiveProfile(id: Long) {
        prefs.activeProfile = id
        _active.value = id
    }

    /** A new profile starts with the default categories and becomes the active one. */
    suspend fun addProfile(name: String, homeCurrency: String, color: Int): Long {
        val id = db.withTransaction {
            val id = dao.insertProfile(Profile(name = name.trim(), homeCurrency = homeCurrency, color = color))
            dao.insertCategories(DEFAULT_CATEGORIES.map { Category(name = it, profileId = id) })
            id
        }
        setActiveProfile(id)
        return id
    }

    /** Saves profile changes; a replaced profile image's old file is removed. */
    suspend fun saveProfile(profile: Profile) {
        val old = dao.allProfiles().find { it.id == profile.id }
        dao.updateProfile(profile)
        if (old?.logo != null && old.logo != profile.logo) images.delete(old.logo)
    }

    /** Removes a profile and everything in it. There is no undo; callers confirm first. */
    suspend fun deleteProfile(id: Long) {
        val files = dao.attachmentsOf(id).map { it.file } + listOfNotNull(dao.allProfiles().find { it.id == id }?.logo)
        db.withTransaction {
            dao.dropAttachmentsOf(id)
            dao.dropPoolMembersOf(id); dao.dropPoolsOf(id); dao.dropAccountsOf(id)
            dao.dropChangesOf(id); dao.dropEntriesOf(id); dao.dropPeopleOf(id); dao.dropCategoriesOf(id); dao.dropProfile(id)
        }
        files.forEach(images::delete)
    }

    private val _theme = MutableStateFlow(prefs.themeMode)
    val themeMode: StateFlow<String> = _theme

    fun setThemeMode(mode: String) {
        prefs.themeMode = mode
        _theme.value = mode
    }

    private val _rates = MutableStateFlow(prefs.rates)
    val rates: StateFlow<Map<String, Double>> = _rates
    private val _ratesAt = MutableStateFlow(prefs.ratesAt)
    val ratesAt: StateFlow<Long> = _ratesAt

    /** Fetches fresh rates. On any failure the cached ones stay in place and this returns false. */
    suspend fun refreshRates(): Boolean = withContext(Dispatchers.IO) {
        val fresh = runCatching {
            val conn = URL(RATES_URL).openConnection() as HttpURLConnection
            conn.connectTimeout = 8000
            conn.readTimeout = 8000
            try {
                conn.inputStream.bufferedReader().use { it.readText() }
            } finally {
                conn.disconnect()
            }
        }.getOrNull()?.let(::parseRates) ?: return@withContext false
        val now = System.currentTimeMillis()
        prefs.saveRates(fresh, now)
        _rates.value = fresh
        _ratesAt.value = now
        true
    }

    /**
     * Every write to an entry goes through here so it always gets its change-log rows.
     * [addPhotos] are image files already copied into the app; [removePhotos] are attachment ids.
     */
    suspend fun saveEntry(entry: Entry, addPhotos: List<String> = emptyList(), removePhotos: List<Long> = emptyList()): Long {
        val removedFiles = mutableListOf<String>()
        val id = db.withTransaction {
            val now = System.currentTimeMillis()
            val id = if (entry.id == 0L) {
                val id = dao.insertEntry(entry)
                dao.insertChange(changeFor("CREATE", null, entry.copy(id = id), now))
                id
            } else {
                val before = dao.entry(entry.id) ?: return@withTransaction entry.id
                if (before != entry) {
                    dao.updateEntry(entry)
                    dao.insertChange(changeFor("EDIT", before, entry, now))
                }
                entry.id
            }
            // Paying into a collection makes you one of its members, if you were not already.
            if (entry.type == EntryType.COLLECTED && entry.poolId != null && entry.personId != null) {
                val pool = dao.allPools().find { it.id == entry.poolId }
                val members = dao.allPoolMembers().filter { it.poolId == entry.poolId }
                if (pool != null && members.none { it.personId == entry.personId }) {
                    dao.insertPoolMember(PoolMember(poolId = pool.id, personId = entry.personId, share = pool.share))
                }
            }
            removePhotos.forEach { photoId ->
                val a = dao.attachment(photoId) ?: return@forEach
                if (a.entryId != id) return@forEach
                dao.deleteAttachment(photoId)
                dao.insertChange(photoChange(false, id, a.file, now))
                removedFiles += a.file
            }
            addPhotos.forEach { file ->
                dao.insertAttachment(Attachment(entryId = id, file = file, addedAt = now))
                dao.insertChange(photoChange(true, id, file, now))
            }
            id
        }
        removedFiles.forEach(images::delete)
        return id
    }

    suspend fun deleteEntry(id: Long) = setDeleted(id, true)
    suspend fun restoreEntry(id: Long) = setDeleted(id, false)

    private suspend fun setDeleted(id: Long, deleted: Boolean) = db.withTransaction {
        val before = dao.entry(id) ?: return@withTransaction
        if ((before.deletedAt != null) == deleted) return@withTransaction
        val now = System.currentTimeMillis()
        val after = before.copy(deletedAt = if (deleted) now else null)
        dao.updateEntry(after)
        dao.insertChange(changeFor(if (deleted) "DELETE" else "RESTORE", before, after, now))
    }

    suspend fun addPerson(name: String, profileId: Long): Long = dao.insertPerson(Person(name = name.trim(), profileId = profileId))
    suspend fun savePerson(person: Person) = dao.updatePerson(person)
    suspend fun addCategory(name: String, profileId: Long): Long = dao.insertCategory(Category(name = name.trim(), profileId = profileId))
    suspend fun saveCategory(category: Category) = dao.updateCategory(category)

    /**
     * Writes a backup: a zip holding every profile's data as JSON plus every photo and
     * profile image, so a restore on a new phone brings everything back.
     */
    suspend fun exportBackup(out: OutputStream) = withContext(Dispatchers.IO) {
        val data = db.withTransaction {
            BackupData(
                profiles = dao.allProfiles(),
                entries = dao.allEntries(),
                people = dao.allPeople(),
                categories = dao.allCategories(),
                changes = dao.allChanges(),
                attachments = dao.allAttachments(),
                pools = dao.allPools(),
                poolMembers = dao.allPoolMembers(),
                accounts = dao.allAccounts(),
            )
        }
        ZipOutputStream(out.buffered()).use { zip ->
            zip.putNextEntry(ZipEntry(BACKUP_JSON))
            zip.write(encodeBackup(data).toByteArray())
            zip.closeEntry()
            val files = data.attachments.map { it.file } + data.profiles.mapNotNull { it.logo }
            files.distinct().map(images::file).filter { it.exists() }.forEach { f ->
                zip.putNextEntry(ZipEntry("images/${f.name}"))
                f.inputStream().use { it.copyTo(zip) }
                zip.closeEntry()
            }
        }
    }

    /**
     * Replaces everything with a backup: a zip from [exportBackup], or a plain JSON file from
     * the first version. Nothing is touched unless the whole file reads cleanly.
     */
    suspend fun importBackup(input: InputStream): Result<Unit> = withContext(Dispatchers.IO) {
        val staging = File(images.dir.parentFile, "images-restore").apply { deleteRecursively(); mkdirs() }
        runCatching {
            val stream = BufferedInputStream(input)
            stream.mark(4)
            val isZip = stream.read() == 'P'.code && stream.read() == 'K'.code
            stream.reset()
            val json = if (isZip) {
                var json: String? = null
                ZipInputStream(stream).use { zip ->
                    generateSequence { zip.nextEntry }.forEach { entry ->
                        val name = entry.name
                        when {
                            name == BACKUP_JSON -> json = zip.readLimited(MAX_JSON).toString(Charsets.UTF_8)
                            // Only plain file names under images/, so nothing can be written outside the folder.
                            name.startsWith("images/") && name.removePrefix("images/").let { it.matches(Regex("""[\w.-]+""")) && !it.startsWith(".") } ->
                                File(staging, name.removePrefix("images/")).outputStream().use { zip.copyTo(it) }
                        }
                    }
                }
                requireNotNull(json) { "This file is not a Trail backup." }
            } else {
                stream.readLimited(MAX_JSON).toString(Charsets.UTF_8)
            }
            val data = decodeBackup(json).getOrThrow()
            require(data.profiles.isNotEmpty()) { "This backup has no profiles in it." }
            db.withTransaction {
                dao.clearPoolMembers(); dao.clearPools(); dao.clearAccounts()
                dao.clearAttachments(); dao.clearEntries(); dao.clearPeople(); dao.clearCategories(); dao.clearChanges(); dao.clearProfiles()
                dao.putProfiles(data.profiles)
                dao.putPeople(data.people)
                dao.putCategories(data.categories)
                dao.putEntries(data.entries)
                dao.putChanges(data.changes)
                dao.putAttachments(data.attachments)
                dao.putPools(data.pools)
                dao.putPoolMembers(data.poolMembers)
                dao.putAccounts(data.accounts)
            }
            images.dir.listFiles()?.forEach { it.delete() }
            staging.listFiles()?.forEach { it.renameTo(images.file(it.name)) }
            setActiveProfile((data.profiles.firstOrNull { !it.archived } ?: data.profiles.first()).id)
        }.also { staging.deleteRecursively() }
    }

    suspend fun exportCsv(profileId: Long): String = toCsv(
        dao.allEntries().filter { it.profileId == profileId },
        dao.allPeople().associate { it.id to it.name },
        dao.allCategories().associate { it.id to it.name },
        ZoneId.systemDefault(),
        dao.allPools().associate { it.id to it.name },
        dao.allAccounts().associate { it.id to it.name },
    )
}
