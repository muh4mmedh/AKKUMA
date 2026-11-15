package com.akkuma.trail.domain

import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class HistoryTest {
    private val a = Entry(id = 4, type = EntryType.EXPENSE, amount = 10000, currency = "LKR", rate = 1.0,
        homeAmount = 10000, date = 1000, categoryId = 1, note = "Lunch")

    @Test fun changeKeepsFullBeforeAndAfter() {
        val b = a.copy(amount = 15000, homeAmount = 15000)
        val log = changeFor("EDIT", a, b, at = 5)
        assertEquals(4L, log.entryId)
        assertEquals(5L, log.at)
        assertEquals("EDIT", log.action)
        assertEquals(a, Json.decodeFromString<Entry>(log.before!!))
        assertEquals(b, Json.decodeFromString<Entry>(log.after!!))
    }

    @Test fun createHasNoBefore() {
        val log = changeFor("CREATE", null, a, at = 1)
        assertNull(log.before)
        assertEquals(4L, log.entryId)
    }

    @Test fun fieldChangesListOnlyWhatChanged() {
        val b = a.copy(amount = 15000, homeAmount = 15000, note = "Dinner")
        val changes = fieldChanges(changeFor("EDIT", a, b, 5), emptyMap(), mapOf(1L to "Food"))
        assertEquals(
            listOf(FieldChange("Amount", "LKR 100.00", "LKR 150.00"), FieldChange("Note", "Lunch", "Dinner")),
            changes,
        )
    }

    @Test fun fieldChangesUseNamesForPeopleAndCategories() {
        val lent = a.copy(type = EntryType.LENT, categoryId = null, personId = 1)
        val moved = lent.copy(personId = 2)
        assertEquals(
            listOf(FieldChange("Person", "Ravi", "Sam")),
            fieldChanges(changeFor("EDIT", lent, moved, 5), mapOf(1L to "Ravi", 2L to "Sam"), emptyMap()),
        )
        assertEquals(
            listOf(FieldChange("Category", "Food", "None")),
            fieldChanges(changeFor("EDIT", a, a.copy(categoryId = null), 5), emptyMap(), mapOf(1L to "Food")),
        )
    }

    @Test fun nonEditActionsHaveNoFieldChanges() {
        assertEquals(emptyList<FieldChange>(), fieldChanges(changeFor("CREATE", null, a, 1), emptyMap(), emptyMap()))
        assertEquals(emptyList<FieldChange>(), fieldChanges(changeFor("DELETE", a, a.copy(deletedAt = 9), 1), emptyMap(), emptyMap()))
    }
}
