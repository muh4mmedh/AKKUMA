package com.akkuma.trail.domain

import java.time.Instant
import java.time.YearMonth
import java.time.ZoneId

private val Entry.live get() = deletedAt == null

fun balance(entries: List<Entry>): Long =
    entries.filter { it.live }.sumOf { it.homeAmount * it.type.balanceSign }

data class MonthTotals(val moneyIn: Long, val moneyOut: Long)

private fun Entry.inMonth(year: Int, month: Int, zone: ZoneId): Boolean =
    YearMonth.from(Instant.ofEpochMilli(date).atZone(zone)) == YearMonth.of(year, month)

/** Income vs expense only: lending and collections move money but are neither earned nor spent. */
fun monthTotals(entries: List<Entry>, year: Int, month: Int, zone: ZoneId): MonthTotals {
    val inMonth = entries.filter { it.live && it.inMonth(year, month, zone) }
    return MonthTotals(
        moneyIn = inMonth.filter { it.type == EntryType.INCOME }.sumOf { it.homeAmount },
        // Spending from a collection is the group's money, not the owner's own spending.
        moneyOut = inMonth.filter { it.type == EntryType.EXPENSE && it.poolId == null }.sumOf { it.homeAmount },
    )
}

/**
 * personId -> currency -> what they owe me (negative = I owe them), in that currency's
 * minor units. Kept per currency so repaying USD 100 clears a USD 100 loan at any rate.
 */
fun personBalances(entries: List<Entry>): Map<Long, Map<String, Long>> =
    entries.filter { it.live && it.type.isLoan && it.personId != null }
        .groupBy { it.personId!! }
        .mapValues { (_, list) ->
            list.groupBy { it.currency }
                .mapValues { (_, same) -> same.sumOf { it.amount * it.type.personSign } }
                .filterValues { it != 0L }
        }
        .filterValues { it.isNotEmpty() }

/** entryId -> my balance right after that entry, walking entries oldest first. */
fun runningBalances(entries: List<Entry>, start: Long = 0): Map<Long, Long> {
    var total = start
    return entries.filter { it.live }.sortedWith(compareBy({ it.date }, { it.id })).associate {
        total += it.homeAmount * it.type.balanceSign
        it.id to total
    }
}

fun categoryTotals(entries: List<Entry>, year: Int, month: Int, zone: ZoneId): Map<Long?, Long> =
    entries.filter { it.live && it.type == EntryType.EXPENSE && it.poolId == null && it.inMonth(year, month, zone) }
        .groupBy { it.categoryId }
        .mapValues { (_, list) -> list.sumOf { it.homeAmount } }

data class EntryFilter(
    val query: String = "",
    val types: Set<EntryType> = emptySet(),
    val personId: Long? = null,
    val categoryId: Long? = null,
    val from: Long? = null,
    val to: Long? = null,
    val currency: String? = null,
    /** Entries in or out of this account, including transfers either way. */
    val accountId: Long? = null,
) {
    val isEmpty: Boolean get() = this == EntryFilter()

    /** Live entries matching every set condition, newest first. */
    fun apply(entries: List<Entry>, people: Map<Long, String>, categories: Map<Long, String>): List<Entry> {
        val q = query.trim().lowercase()
        return entries.filter { e ->
            e.live &&
                (types.isEmpty() || e.type in types) &&
                (personId == null || e.personId == personId) &&
                (categoryId == null || e.categoryId == categoryId) &&
                (from == null || e.date >= from) &&
                (to == null || e.date <= to) &&
                (currency == null || e.currency == currency) &&
                (accountId == null || e.accountId == accountId || e.toAccountId == accountId) &&
                (q.isEmpty() || listOfNotNull(e.note, e.paidVia, people[e.personId], categories[e.categoryId])
                    .any { it.lowercase().contains(q) })
        }.sortedWith(compareByDescending<Entry> { it.date }.thenByDescending { it.id })
    }
}

/**
 * Lent/borrowed entries past their due date whose person still has an outstanding
 * balance in that currency in the same direction, oldest due first.
 */
fun overdue(entries: List<Entry>, now: Long): List<Entry> {
    val balances = personBalances(entries)
    return entries.filter { e ->
        val due = e.dueDate
        val outstanding = balances[e.personId]?.get(e.currency) ?: 0L
        e.live && e.type.hasDueDate && due != null && due < now && outstanding * e.type.personSign > 0
    }.sortedBy { it.dueDate }
}
