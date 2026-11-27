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

class SettleTest {
    private val pool = Pool(id = 1, profileId = 1, name = "Ella trip", share = 2000000)
    private var nextId = 1L
    private fun e(type: EntryType, amount: Long, person: Long? = null) =
        Entry(id = nextId++, type = type, amount = amount, currency = "LKR", rate = 1.0, homeAmount = amount, date = nextId, personId = person, poolId = 1)
    private fun summary(members: List<PoolMember>, entries: List<Entry>) = poolSummary(pool, members, entries)
    private val three = listOf(PoolMember(1, 1, 10, 2000000), PoolMember(2, 1, 11, 2000000), PoolMember(3, 1, 12, 2000000))

    @Test fun splitExactAlwaysAddsUp() {
        assertEquals(listOf(34L, 33L, 33L), splitExact(100, listOf(1, 1, 1)))
        assertEquals(listOf(50L, 25L, 25L), splitExact(100, listOf(2, 1, 1)))
        assertEquals(listOf(0L, 0L), splitExact(0, listOf(1, 1)))
        assertEquals(listOf(50L, 50L), splitExact(100, listOf(0, 0)))
        assertEquals(1000000007L, splitExact(1000000007L, listOf(3, 7, 11, 13)).sum())
    }

    @Test fun leftoverIsRefundedFairly() {
        // Everyone paid 20,000; 45,000 was spent: each fair part is 15,000, so each gets 5,000 back.
        val s = summary(three, three.map { e(EntryType.COLLECTED, 2000000, it.personId) } + e(EntryType.EXPENSE, 4500000))
        val plan = settle(s, SplitMode.EQUAL, includeMe = false)
        assertEquals(listOf(500000L, 500000L, 500000L), plan.lines.map { it.net })
        assertEquals(1500000L, plan.leftover)
        assertEquals(plan.leftover, plan.lines.sumOf { it.net })
    }

    @Test fun someoneWhoPaidLessOwesTheDifference() {
        val entries = listOf(e(EntryType.COLLECTED, 2000000, 10), e(EntryType.COLLECTED, 2000000, 11), e(EntryType.COLLECTED, 500000, 12), e(EntryType.EXPENSE, 4500000))
        val plan = settle(summary(three, entries), SplitMode.EQUAL, false)
        assertEquals(listOf(500000L, 500000L, -1000000L), plan.lines.map { it.net })
        assertEquals(listOf(12L), plan.toPay.map { it.personId })
    }

    @Test fun byShareFollowsWhatEachWasAsked() {
        val members = listOf(PoolMember(1, 1, 10, 3000000), PoolMember(2, 1, 11, 1000000))
        val entries = listOf(e(EntryType.COLLECTED, 3000000, 10), e(EntryType.COLLECTED, 1000000, 11), e(EntryType.EXPENSE, 2000000))
        assertEquals(listOf(1500000L, 500000L), settle(summary(members, entries), SplitMode.BY_SHARE, false).lines.map { it.fair })
        assertEquals(listOf(1000000L, 1000000L), settle(summary(members, entries), SplitMode.EQUAL, false).lines.map { it.fair })
    }

    @Test fun includingMeSharesWhatIPaidBeyondTheCollection() {
        // Collected 40,000, spent 60,000: I covered 20,000. Shared by three, each part is 20,000.
        val members = three.take(2)
        val entries = listOf(e(EntryType.COLLECTED, 2000000, 10), e(EntryType.COLLECTED, 2000000, 11), e(EntryType.EXPENSE, 6000000))
        val plan = settle(summary(members, entries), SplitMode.EQUAL, includeMe = true)
        assertEquals(listOf<Long?>(10, 11, null), plan.lines.map { it.personId })
        assertEquals(listOf(0L, 0L, 0L), plan.lines.map { it.net })
        assertEquals(0L, plan.lines.sumOf { it.net })
        assertTrue(plan.settled)
        // Without me, the two of them owe the 20,000 I covered.
        assertEquals(listOf(-1000000L, -1000000L), settle(summary(members, entries), SplitMode.EQUAL, false).lines.map { it.net })
    }

    @Test fun recordedRefundsSettleTheCollection() {
        val paid = three.map { e(EntryType.COLLECTED, 2000000, it.personId) } + e(EntryType.EXPENSE, 4500000)
        val refunds = three.map { e(EntryType.REFUNDED, 500000, it.personId) }
        val s = summary(three, paid + refunds)
        assertEquals(4500000L, s.collected)
        assertEquals(0L, s.inHand)
        assertTrue(settle(s, SplitMode.EQUAL, false).settled)
        // A refund lowers your balance and is not an expense.
        assertEquals(-500000L, balance(listOf(refunds[0])))
        assertEquals(MonthTotals(0, 0), monthTotals(refunds, 1970, 1, java.time.ZoneOffset.UTC))
    }

    @Test fun aClosedCollectionsSettleUpIsInMoneyToCollect() {
        val closed = pool.copy(closed = true)
        val entries = listOf(e(EntryType.COLLECTED, 2000000, 10), e(EntryType.COLLECTED, 2000000, 11), e(EntryType.COLLECTED, 500000, 12), e(EntryType.EXPENSE, 4500000))
        val report = owedReport(
            Profile(1, "Personal", "LKR"), mapOf(10L to "Ravi", 11L to "Nimal", 12L to "Sam"), entries,
            listOf(poolSummary(closed, three, entries)), { a, _ -> a }, { null }, 0,
        )
        assertEquals(listOf("Ella trip (settle-up)"), report.groups.map { it.title })
        assertEquals(listOf("Sam" to 1000000L), report.groups[0].lines.map { it.name to it.amount })
    }
}
