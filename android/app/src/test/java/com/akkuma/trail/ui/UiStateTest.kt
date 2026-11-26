package com.akkuma.trail.ui

import com.akkuma.trail.domain.Category
import com.akkuma.trail.domain.Entry
import com.akkuma.trail.domain.EntryType
import com.akkuma.trail.domain.Person
import com.akkuma.trail.domain.Profile
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class UiStateTest {
    private fun e(id: Long, type: EntryType, amount: Long, currency: String, profile: Long, person: Long? = null, rate: Double = 1.0) =
        Entry(id = id, type = type, amount = amount, currency = currency, rate = rate, homeAmount = (amount * rate).toLong(), date = id, personId = person, profileId = profile)

    private val state = UiState(
        loaded = true,
        profiles = listOf(Profile(1, "Personal", "LKR"), Profile(2, "Business", "USD"), Profile(3, "Old", "EUR", archived = true)),
        activeId = 1,
        allEntries = listOf(
            e(1, EntryType.INCOME, 10000, "LKR", profile = 1),
            e(2, EntryType.INCOME, 99900, "USD", profile = 2),
            e(3, EntryType.LENT, 10000, "USD", profile = 1, person = 7, rate = 300.0),
            e(4, EntryType.GOT_BACK, 4000, "USD", profile = 1, person = 7, rate = 300.0),
            e(5, EntryType.BORROWED, 50000, "LKR", profile = 1, person = 8),
        ),
        allPeople = listOf(Person(7, "Ravi", profileId = 1), Person(8, "Nimal", profileId = 1), Person(9, "Client", profileId = 2)),
        allCategories = listOf(Category(1, "Food", profileId = 1), Category(2, "Fees", profileId = 2)),
    )

    @Test fun screensSeeOnlyTheActiveProfile() {
        assertEquals("LKR", state.home)
        assertEquals(listOf(1L, 3L, 4L, 5L), state.entries.map { it.id })
        assertEquals(listOf("Ravi", "Nimal"), state.people.map { it.name })
        assertEquals(listOf("Food"), state.categories.map { it.name })

        val business = state.copy(activeId = 2)
        assertEquals("USD", business.home)
        assertEquals(listOf(2L), business.entries.map { it.id })
        assertEquals(listOf("Client"), business.people.map { it.name })
    }

    @Test fun missingOrArchivedActiveProfileFallsBackToAUsableOne() {
        assertEquals(1L, state.copy(activeId = 99).profile?.id)
        assertEquals(1L, state.copy(activeId = 3).profile?.id)
        assertNull(UiState(loaded = true).profile)
    }

    @Test fun repaymentDefaultsToTheCurrencyOwed() {
        assertEquals("USD", state.owedCurrency(7, EntryType.GOT_BACK))
        assertNull(state.owedCurrency(7, EntryType.PAID_BACK))
        assertEquals("LKR", state.owedCurrency(8, EntryType.PAID_BACK))
        assertNull(state.owedCurrency(8, EntryType.GOT_BACK))
        assertNull(state.owedCurrency(7, EntryType.LENT))
        assertNull(state.owedCurrency(null, EntryType.GOT_BACK))
    }

    @Test fun personTotalIsOneFigureInTheMainCurrency() {
        // Ravi: USD 60 outstanding, no downloaded rate, so the last rate used (300) applies.
        assertEquals(1800000L, state.personTotal(7))
        assertEquals(true, state.personTotalConverted(7))
        // With today's rate it follows the rate.
        assertEquals(1830000L, state.copy(rates = mapOf("USD" to 1.0, "LKR" to 305.0)).personTotal(7))
        // Nimal: I owe LKR 500, already in the main currency.
        assertEquals(-50000L, state.personTotal(8))
        assertEquals(false, state.personTotalConverted(8))
        assertNull(state.personTotal(99))
    }

    @Test fun moneyToCollectGroupsLoansAndEachCollection() {
        val trip = com.akkuma.trail.domain.Pool(id = 5, profileId = 1, name = "Ella trip", share = 20000)
        val gift = com.akkuma.trail.domain.Pool(id = 6, profileId = 1, name = "Gift", share = 1000, closed = true)
        val withPools = state.copy(
            allPools = listOf(trip, gift),
            allPoolMembers = listOf(
                com.akkuma.trail.domain.PoolMember(1, 5, personId = 7, share = 20000),
                com.akkuma.trail.domain.PoolMember(2, 5, personId = 8, share = 20000),
                com.akkuma.trail.domain.PoolMember(3, 6, personId = 8, share = 1000),
            ),
            allEntries = state.allEntries + Entry(id = 20, type = EntryType.COLLECTED, amount = 5000, currency = "LKR", rate = 1.0,
                homeAmount = 5000, date = 20, personId = 8, poolId = 5, profileId = 1),
        )
        val report = withPools.owedReport(now = 0)!!
        // Loans: only Ravi (Nimal is owed by me, not owing). Closed collections are left out.
        assertEquals(listOf("Loans", "Ella trip"), report.groups.map { it.title })
        assertEquals(listOf("Ravi" to 1800000L), report.groups[0].lines.map { it.name to it.amount })
        assertEquals(listOf("Ravi" to 20000L, "Nimal" to 15000L), report.groups[1].lines.map { it.name to it.amount })
        assertEquals("Paid 50.00 of 200.00", report.groups[1].lines[1].detail)
        assertEquals(1835000L, report.total)
        assertEquals(2, report.people)
        assertEquals(listOf("1 USD = 300 LKR"), report.rates)
    }
}
