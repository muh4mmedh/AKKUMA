package com.akkuma.trail.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PoolsTest {
    private val pool = Pool(id = 1, profileId = 1, name = "Ella trip", share = 500000)
    private val members = listOf(
        PoolMember(1, 1, personId = 10, share = 500000),
        PoolMember(2, 1, personId = 11, share = 500000),
        PoolMember(3, 1, personId = 12, share = 300000), // given their own, smaller share
        PoolMember(4, 2, personId = 10, share = 999),     // another collection
    )
    private var nextId = 1L
    private fun paid(person: Long, amount: Long, poolId: Long = 1, currency: String = "LKR", rate: Double = 1.0, deleted: Boolean = false) =
        Entry(id = nextId++, type = EntryType.COLLECTED, amount = amount, currency = currency, rate = rate,
            homeAmount = convert(amount, rate)!!, date = nextId, personId = person, poolId = poolId, deletedAt = if (deleted) 1 else null)
    private fun spent(amount: Long) =
        Entry(id = nextId++, type = EntryType.EXPENSE, amount = amount, currency = "LKR", rate = 1.0, homeAmount = amount, date = nextId, poolId = 1)

    @Test fun collectionIsNotALoan() {
        val e = paid(10, 500000)
        assertEquals(500000L, balance(listOf(e)))
        assertEquals(emptyMap<Long, Map<String, Long>>(), personBalances(listOf(e)))
        assertEquals(MonthTotals(0, 0), monthTotals(listOf(e), 1970, 1, java.time.ZoneOffset.UTC))
        assertEquals(emptyList<Entry>(), outstandingSince(listOf(e)))
    }

    @Test fun spendingFromACollectionIsNotTheOwnersExpense() {
        val own = Entry(id = 90, type = EntryType.EXPENSE, amount = 1000, currency = "LKR", rate = 1.0, homeAmount = 1000, date = 0, categoryId = 5)
        val list = listOf(own, spent(5000).copy(date = 0, categoryId = 5))
        assertEquals(MonthTotals(0, 1000), monthTotals(list, 1970, 1, java.time.ZoneOffset.UTC))
        assertEquals(mapOf<Long?, Long>(5L to 1000L), categoryTotals(list, 1970, 1, java.time.ZoneOffset.UTC))
        assertEquals(-6000L, balance(list)) // but the money did leave your hands
    }

    @Test fun totalsPerMemberAndOverall() {
        val entries = listOf(
            paid(10, 500000),
            paid(11, 2000, currency = "USD", rate = 300.0), // USD 20 = LKR 6,000, saved rate
            paid(12, 350000),                               // paid more than their share
            paid(10, 100000, poolId = 2),                   // other collection
            paid(11, 100000, deleted = true),
            spent(120000),
        )
        val s = poolSummary(pool, members, entries)
        assertEquals(listOf(10L, 11L, 12L), s.members.map { it.personId })
        assertEquals(listOf(500000L, 600000L, 350000L), s.members.map { it.paid })
        assertEquals(1300000L, s.target)
        assertEquals(1450000L, s.collected)
        assertEquals(120000L, s.spent)
        assertEquals(1330000L, s.inHand)
        assertEquals(3, s.paidCount)
        assertEquals(100000L, s.members[1].extra)
        assertEquals(50000L, s.members[2].extra)
        assertTrue(s.waiting.isEmpty())
    }

    @Test fun someoneWhoPaidWithoutBeingAddedStillShows() {
        val s = poolSummary(pool, members, listOf(paid(99, 1000)))
        val stray = s.members.last()
        assertEquals(99L, stray.personId)
        assertEquals(0L, stray.share)
        assertEquals(3, s.waiting.size)
    }

    @Test fun messagesNameWhoStillHasToPay() {
        val s = poolSummary(pool, members, listOf(paid(10, 500000), paid(11, 200000)))
        val names = mapOf(10L to "Ravi Perera", 11L to "Nimal", 12L to "Sam")
        assertEquals(
            "Ella trip: LKR 7,000.00 collected of 13,000.00\nPaid: Ravi Perera\nStill to pay: Nimal (3,000.00), Sam (3,000.00)",
            poolUpdate(s, names, "LKR"),
        )
        assertEquals(
            "Hi Nimal! Thanks for the LKR 2,000.00 for Ella trip. LKR 3,000.00 more to go for your share of 5,000.00. Thanks!",
            poolReminder(s, s.members[1], "Nimal", "LKR"),
        )
        assertTrue(poolReminder(s, s.members[2], "Sam Silva", "LKR").startsWith("Hi Sam! For Ella trip, everyone's share is LKR 3,000.00."))
    }
}
