package com.akkuma.trail.domain

import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

private val json = Json { ignoreUnknownKeys = true }

/** A photo added to or removed from an entry; [file] is kept so the history says which. */
fun photoChange(added: Boolean, entryId: Long, file: String, at: Long): ChangeLog =
    ChangeLog(entryId = entryId, at = at, action = if (added) "ATTACH" else "DETACH", before = if (added) null else file, after = if (added) file else null)

fun changeFor(action: String, before: Entry?, after: Entry?, at: Long): ChangeLog = ChangeLog(
    entryId = (after ?: before)!!.id,
    at = at,
    action = action,
    before = before?.let { json.encodeToString(it) },
    after = after?.let { json.encodeToString(it) },
)

data class FieldChange(val field: String, val old: String, val new: String)

private val DATE_TIME = DateTimeFormatter.ofPattern("d MMM yyyy, HH:mm")
private val DATE = DateTimeFormatter.ofPattern("d MMM yyyy")

fun formatDateTime(ms: Long, zone: ZoneId = ZoneId.systemDefault()): String =
    DATE_TIME.format(Instant.ofEpochMilli(ms).atZone(zone))

fun formatDate(ms: Long, zone: ZoneId = ZoneId.systemDefault()): String =
    DATE.format(Instant.ofEpochMilli(ms).atZone(zone))

/** What an EDIT changed, in the words the screens use. Empty for other actions or unreadable rows. */
fun fieldChanges(
    log: ChangeLog, people: Map<Long, String>, categories: Map<Long, String>, pools: Map<Long, String> = emptyMap(),
    accounts: Map<Long, String> = emptyMap(),
): List<FieldChange> {
    if (log.action != "EDIT") return emptyList()
    val (a, b) = runCatching {
        json.decodeFromString<Entry>(log.before!!) to json.decodeFromString<Entry>(log.after!!)
    }.getOrNull() ?: return emptyList()

    fun name(id: Long?, names: Map<Long, String>) = if (id == null) "None" else names[id] ?: "Unknown"
    fun text(s: String) = s.ifEmpty { "None" }
    val fields: List<Pair<String, (Entry) -> String>> = listOf(
        "Type" to { it.type.label },
        "Amount" to { "${it.currency} ${formatAmount(it.amount)}" },
        "Rate" to { formatRate(it.rate) },
        "Date" to { formatDateTime(it.date) },
        "Category" to { name(it.categoryId, categories) },
        "Person" to { name(it.personId, people) },
        "Collection" to { name(it.poolId, pools) },
        "Account" to { name(it.accountId, accounts) },
        "To account" to { name(it.toAccountId, accounts) },
        "Due date" to { e -> e.dueDate?.let { formatDate(it) } ?: "None" },
        "Paid via" to { text(it.paidVia) },
        "Note" to { text(it.note) },
    )
    return fields.mapNotNull { (label, get) ->
        val old = get(a)
        val new = get(b)
        if (old == new) null else FieldChange(label, old, new)
    }
}
