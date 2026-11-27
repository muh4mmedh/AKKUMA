package com.akkuma.trail.domain

import org.junit.Assert.assertEquals
import org.junit.Test

class AccountsTest {
    private val cash = Account(1, 1, "Cash in hand", AccountKind.CASH, opening = 500000)
    private val boc = Account(2, 1, "BOC", AccountKind.BANK, opening = 10000000)
    private var nextId = 1L
    private fun e(type: EntryType, amount: Long, account: Long?, to: Long? = null, deleted: Boolean = false) =
        Entry(id = nextId++, type = type, amount = amount, currency = "LKR", rate = 1.0, homeAmount = amount, date = nextId,
            accountId = account, toAccountId = to, personId = if (type.needsPerson) 9 else null, deletedAt = if (deleted) 1 else null)

    @Test fun balancesFollowEntriesAndTransfers() {
        val list = listOf(
            e(EntryType.INCOME, 18500000, 2),        // salary into the bank
            e(EntryType.TRANSFER, 2000000, 2, to = 1), // ATM: bank to cash
            e(EntryType.EXPENSE, 350000, 1),          // groceries in cash
            e(EntryType.LENT, 100000, 1),             // lent from cash
            e(EntryType.EXPENSE, 999999, 1, deleted = true),
        )
        assertEquals(mapOf(1L to 500000L + 2000000 - 350000 - 100000, 2L to 10000000L + 18500000 - 2000000), accountBalances(listOf(cash, boc), list))
        // A transfer moves money between accounts but changes nothing overall.
        assertEquals(0L, balance(listOf(list[1])))
        assertEquals(MonthTotals(0, 0), monthTotals(listOf(list[1]), 1970, 1, java.time.ZoneOffset.UTC))
    }

    @Test fun entriesWithoutAnAccountAreCountedSeparately() {
        val list = listOf(e(EntryType.INCOME, 1000, null), e(EntryType.EXPENSE, 300, null), e(EntryType.EXPENSE, 50, 1))
        assertEquals(700L, unassignedBalance(list))
        assertEquals(500000L - 50, accountBalances(listOf(cash), list)[1])
    }

    @Test fun runningBalanceAndCorrection() {
        val list = listOf(e(EntryType.EXPENSE, 1000, 1), e(EntryType.TRANSFER, 5000, 2, to = 1))
        assertEquals(listOf(499000L, 504000L), accountRunning(cash, list).values.toList())
        // Saying the cash is really 600,000.00 sets its start so the balance comes to that.
        assertEquals(60000000L - 4000, openingFor(cash, list, 60000000))
    }

    @Test fun filterByAccountIncludesTransfersEitherWay() {
        val list = listOf(e(EntryType.EXPENSE, 1, 1), e(EntryType.TRANSFER, 2, 2, to = 1), e(EntryType.EXPENSE, 3, 2))
        assertEquals(listOf(2L, 1L), EntryFilter(accountId = 1).apply(list, emptyMap(), emptyMap()).map { it.amount })
    }

    @Test fun kindIsGuessedFromTheName() {
        assertEquals(AccountKind.CASH, guessKind("Cash in hand"))
        assertEquals(AccountKind.BANK, guessKind("BOC savings"))
        assertEquals(AccountKind.BANK, guessKind("Sampath current"))
        assertEquals(AccountKind.CARD, guessKind("HNB credit card"))
        assertEquals(AccountKind.OTHER, guessKind("PayPal"))
    }
}
