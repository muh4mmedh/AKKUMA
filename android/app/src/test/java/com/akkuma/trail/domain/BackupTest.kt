package com.akkuma.trail.domain

import java.time.ZoneOffset
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BackupTest {
    private val entry = Entry(id = 1, type = EntryType.LENT, amount = 10000, currency = "USD", rate = 300.5,
        homeAmount = 3005000, date = 0, personId = 1, note = "Lunch, \"team\"")
    private val data = BackupData(
        profiles = listOf(Profile(1, "Personal", "LKR"), Profile(2, "Business", "USD", color = 3)), entries = listOf(entry), people = listOf(Person(1, "Ravi")),
        categories = listOf(Category(1, "Food")), changes = listOf(changeFor("CREATE", null, entry, 1)),
    )

    @Test fun roundTrips() {
        assertEquals(data, decodeBackup(encodeBackup(data)).getOrThrow())
    }

    @Test fun rejectsFilesThatAreNotTrailBackups() {
        assertTrue(decodeBackup("hello").isFailure)
        assertTrue(decodeBackup("").isFailure)
        assertTrue(decodeBackup("{}").isFailure)
        assertTrue(decodeBackup("""{"app":"other","version":1,"profiles":[],"entries":[],"people":[],"categories":[],"changes":[]}""").isFailure)
        assertTrue(decodeBackup(encodeBackup(data).dropLast(20)).isFailure)
    }

    @Test fun rejectsNewerSchema() {
        assertTrue(decodeBackup(encodeBackup(data.copy(version = 99))).isFailure)
    }

    @Test fun csvHasHeaderAndEscapes() {
        val csv = toCsv(listOf(entry), mapOf(1L to "Ravi"), emptyMap(), ZoneOffset.UTC)
        val lines = csv.trim().lines()
        assertEquals("date,type,amount,currency,rate,home_amount,category,person,paid_via,note,collection,account,to_account", lines[0])
        assertEquals("1970-01-01 00:00,LENT,100.00,USD,300.5,30050.00,,Ravi,,\"Lunch, \"\"team\"\"\",,,", lines[1])
    }

    @Test fun csvSkipsDeleted() {
        val csv = toCsv(listOf(entry.copy(deletedAt = 5)), emptyMap(), emptyMap(), ZoneOffset.UTC)
        assertEquals(1, csv.trim().lines().size)
    }
}
