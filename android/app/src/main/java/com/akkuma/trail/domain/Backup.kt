package com.akkuma.trail.domain

import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

/** 2 added profile details and photos, 3 collections, 4 how they are split, 5 accounts; older files still restore. */
const val SCHEMA_VERSION = 5

@Serializable
data class BackupData(
    val app: String = "trail",
    val version: Int = SCHEMA_VERSION,
    val profiles: List<Profile>,
    val entries: List<Entry>,
    val people: List<Person>,
    val categories: List<Category>,
    val changes: List<ChangeLog>,
    val attachments: List<Attachment> = emptyList(),
    val pools: List<Pool> = emptyList(),
    val poolMembers: List<PoolMember> = emptyList(),
    val accounts: List<Account> = emptyList(),
)

private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }

fun encodeBackup(data: BackupData): String = json.encodeToString(data)

fun decodeBackup(text: String): Result<BackupData> = runCatching {
    val data = json.decodeFromString<BackupData>(text)
    require(data.app == "trail") { "This file is not a Trail backup." }
    require(data.version <= SCHEMA_VERSION) { "This backup was made by a newer version of Trail." }
    data
}

private val CSV_DATE = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")

private fun csvField(s: String): String =
    if (s.any { it == ',' || it == '"' || it == '\n' || it == '\r' }) "\"" + s.replace("\"", "\"\"") + "\"" else s

fun toCsv(
    entries: List<Entry>, people: Map<Long, String>, categories: Map<Long, String>, zone: ZoneId,
    pools: Map<Long, String> = emptyMap(),
    accounts: Map<Long, String> = emptyMap(),
): String =
    buildString {
        appendLine("date,type,amount,currency,rate,home_amount,category,person,paid_via,note,collection,account,to_account")
        entries.filter { it.deletedAt == null }.sortedWith(compareBy({ it.date }, { it.id })).forEach { e ->
            appendLine(
                listOf(
                    CSV_DATE.format(Instant.ofEpochMilli(e.date).atZone(zone)),
                    e.type.name,
                    plainAmount(e.amount),
                    e.currency,
                    e.rate.toString(),
                    plainAmount(e.homeAmount),
                    categories[e.categoryId].orEmpty(),
                    people[e.personId].orEmpty(),
                    e.paidVia,
                    e.note,
                    pools[e.poolId].orEmpty(),
                    accounts[e.accountId].orEmpty(),
                    accounts[e.toAccountId].orEmpty(),
                ).joinToString(",") { csvField(it) },
            )
        }
    }
