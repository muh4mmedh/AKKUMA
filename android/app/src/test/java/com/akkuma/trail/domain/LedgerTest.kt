package com.akkuma.trail.domain

import java.time.LocalDate
import java.time.ZoneOffset
import org.junit.Assert.assertEquals
import org.junit.Test

class LedgerTest {
    private val zone = ZoneOffset.UTC
    private fun day(y: Int, m: Int, d: Int) = LocalDate.of(y, m, d).atStartOfDay(zone).toInstant().toEpochMilli()
    private var nextId = 1L
    private fun e(
        type: EntryType, amount: Long = 10000, currency: String = "LKR", rate: Double = 1.0,
        date: Long = day(2026, 11, 10), person: Long? = null, category: Long? = null,
        note: String = "", deleted: Boolean = false, id: Long = nextId++,
    ) = Entry(id = id, type = type, amount = amount, currency = currency, rate = rate,
        homeAmount = convert(amount, rate)!!, date = date, personId = person, categoryId = category,
        note = note, deletedAt = if (deleted) 1L else null)

    @Test fun eachTypeMovesBalanceTheRightWay() {
        assertEquals(10000L, balance(listOf(e(EntryType.INCOME))))
        assertEquals(-10000L, balance(listOf(e(EntryType.EXPENSE))))
        assertEquals(-10000L, balance(listOf(e(EntryType.LENT, person = 1))))
        assertEquals(10000L, balance(listOf(e(EntryType.GOT_BACK, person = 1))))
        assertEquals(10000L, balance(listOf(e(EntryType.BORROWED, person = 1))))
        assertEquals(-10000L, balance(listOf(e(EntryType.PAID_BACK, person = 1))))
        assertEquals(0L, balance(EntryType.entries.filter { it.isLoan || it == EntryType.INCOME || it == EntryType.EXPENSE }.map { e(it, person = 1) }))
        assertEquals(10000L, balance(listOf(e(EntryType.COLLECTED, person = 1))))
    }

    @Test fun balanceUsesHomeAmount() {
        assertEquals(3005000L, balance(listOf(e(EntryType.INCOME, currency = "USD", rate = 300.5))))
    }

    @Test fun partialRepaymentsReducePersonBalanceInOriginalCurrency() {
        val lent = e(EntryType.LENT, currency = "USD", rate = 300.0, person = 7)
        val back40 = e(EntryType.GOT_BACK, amount = 4000, currency = "USD", rate = 310.0, person = 7)
        assertEquals(mapOf(7L to mapOf("USD" to 6000L)), personBalances(listOf(lent, back40)))
        val back60 = e(EntryType.GOT_BACK, amount = 6000, currency = "USD", rate = 320.0, person = 7)
        assertEquals(emptyMap<Long, Map<String, Long>>(), personBalances(listOf(lent, back40, back60)))
    }

    @Test fun borrowedIsNegativeAndCurrenciesStaySeparate() {
        val list = listOf(
            e(EntryType.BORROWED, amount = 5000, person = 2),
            e(EntryType.LENT, amount = 2000, currency = "USD", rate = 300.0, person = 2),
        )
        assertEquals(mapOf(2L to mapOf("LKR" to -5000L, "USD" to 2000L)), personBalances(list))
    }

    @Test fun movingAnEntryToAnotherPersonMovesTheBalance() {
        val lent = e(EntryType.LENT, person = 1)
        assertEquals(mapOf(2L to mapOf("LKR" to 10000L)), personBalances(listOf(lent.copy(personId = 2))))
    }

    @Test fun deletedEntriesAreIgnoredEverywhere() {
        val list = listOf(
            e(EntryType.INCOME, deleted = true),
            e(EntryType.EXPENSE, category = 3, deleted = true),
            e(EntryType.LENT, person = 1, deleted = true),
        )
        assertEquals(0L, balance(list))
        assertEquals(MonthTotals(0, 0), monthTotals(list, 2026, 11, zone))
        assertEquals(emptyMap<Long, Map<String, Long>>(), personBalances(list))
        assertEquals(emptyMap<Long, Long>(), runningBalances(list))
        assertEquals(emptyMap<Long?, Long>(), categoryTotals(list, 2026, 11, zone))
        assertEquals(emptyList<Entry>(), EntryFilter().apply(list, emptyMap(), emptyMap()))
    }

    @Test fun monthTotalsCountOnlyIncomeAndExpenseInThatMonth() {
        val list = listOf(
            e(EntryType.INCOME, amount = 30000),
            e(EntryType.EXPENSE, amount = 7000),
            e(EntryType.LENT, amount = 9000, person = 1),
            e(EntryType.GOT_BACK, amount = 9000, person = 1),
            e(EntryType.EXPENSE, amount = 500, date = day(2026, 10, 31)),
            e(EntryType.INCOME, amount = 500, date = day(2026, 12, 1)),
        )
        assertEquals(MonthTotals(30000, 7000), monthTotals(list, 2026, 11, zone))
    }

    @Test fun categoryTotalsGroupExpenses() {
        val list = listOf(
            e(EntryType.EXPENSE, amount = 100, category = 1),
            e(EntryType.EXPENSE, amount = 250, category = 1),
            e(EntryType.EXPENSE, amount = 40, category = null),
            e(EntryType.INCOME, amount = 999, category = 2),
        )
        assertEquals(mapOf<Long?, Long>(1L to 350L, null to 40L), categoryTotals(list, 2026, 11, zone))
    }

    @Test fun runningBalanceFollowsDateOrderNotIdOrder() {
        val later = e(EntryType.EXPENSE, amount = 300, date = day(2026, 11, 5), id = 1)
        val earlier = e(EntryType.INCOME, amount = 1000, date = day(2026, 11, 1), id = 2)
        assertEquals(mapOf(2L to 1000L, 1L to 700L), runningBalances(listOf(later, earlier)))
    }

    @Test fun filterMatchesQueryAcrossNotePersonAndCategory() {
        val a = e(EntryType.EXPENSE, note = "Team LUNCH", category = 1)
        val b = e(EntryType.LENT, person = 5)
        val c = e(EntryType.EXPENSE, category = 2)
        val all = listOf(a, b, c)
        val people = mapOf(5L to "Ravi")
        val cats = mapOf(1L to "Food", 2L to "Transport")
        assertEquals(listOf(a), EntryFilter(query = "lunch").apply(all, people, cats))
        assertEquals(listOf(b), EntryFilter(query = "rav").apply(all, people, cats))
        assertEquals(listOf(c), EntryFilter(query = "TRANS").apply(all, people, cats))
        assertEquals(listOf(b), EntryFilter(types = setOf(EntryType.LENT)).apply(all, people, cats))
        assertEquals(listOf(b), EntryFilter(personId = 5).apply(all, people, cats))
        assertEquals(listOf(c), EntryFilter(categoryId = 2).apply(all, people, cats))
    }

    @Test fun filterByDateRangeIsInclusiveAndNewestFirst() {
        val a = e(EntryType.EXPENSE, date = day(2026, 11, 1))
        val b = e(EntryType.EXPENSE, date = day(2026, 11, 2))
        val c = e(EntryType.EXPENSE, date = day(2026, 11, 3))
        val f = EntryFilter(from = day(2026, 11, 1), to = day(2026, 11, 2))
        assertEquals(listOf(b, a), f.apply(listOf(a, b, c), emptyMap(), emptyMap()))
    }

    @Test fun overdueOnlyWhileStillOutstanding() {
        val lent = e(EntryType.LENT, person = 1).copy(dueDate = day(2026, 11, 12))
        val now = day(2026, 11, 20)
        assertEquals(listOf(lent), overdue(listOf(lent), now))
        assertEquals(emptyList<Entry>(), overdue(listOf(lent), day(2026, 11, 11)))
        assertEquals(emptyList<Entry>(), overdue(listOf(lent, e(EntryType.GOT_BACK, person = 1)), now))
        assertEquals(emptyList<Entry>(), overdue(listOf(lent.copy(deletedAt = 1)), now))
        val borrowed = e(EntryType.BORROWED, person = 2).copy(dueDate = day(2026, 11, 1))
        assertEquals(listOf(borrowed, lent), overdue(listOf(lent, borrowed), now))
    }
}
