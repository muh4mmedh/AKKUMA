package com.akkuma.trail.domain

/** What an entry does to [account]'s balance, in the main currency. */
fun Entry.effectOn(account: Long): Long = when {
    deletedAt != null -> 0
    type.isTransfer && toAccountId == account && accountId == account -> 0
    type.isTransfer && toAccountId == account -> homeAmount
    type.isTransfer && accountId == account -> -homeAmount
    accountId == account -> homeAmount * type.balanceSign
    else -> 0
}

/** Every account's balance now: its starting amount plus everything recorded against it. */
fun accountBalances(accounts: List<Account>, entries: List<Entry>): Map<Long, Long> =
    accounts.associate { a -> a.id to a.opening + entries.sumOf { it.effectOn(a.id) } }

/** Money recorded without an account (from before accounts were set up, or left blank). */
fun unassignedBalance(entries: List<Entry>): Long =
    entries.filter { it.deletedAt == null && it.accountId == null && !it.type.isTransfer }.sumOf { it.homeAmount * it.type.balanceSign }

/** entryId -> [account]'s balance right after that entry, oldest first. */
fun accountRunning(account: Account, entries: List<Entry>): Map<Long, Long> {
    var total = account.opening
    return entries.filter { it.deletedAt == null && (it.accountId == account.id || it.toAccountId == account.id) }
        .sortedWith(compareBy({ it.date }, { it.id }))
        .associate { total += it.effectOn(account.id); it.id to total }
}

/** The starting amount that makes [account]'s balance come to [now] given its entries. */
fun openingFor(account: Account, entries: List<Entry>, now: Long): Long =
    now - entries.sumOf { it.effectOn(account.id) }

/** A guess at the kind from the name someone typed: "Cash in hand" is cash, "BOC savings" a bank. */
fun guessKind(name: String): AccountKind {
    val n = name.lowercase()
    return when {
        listOf("cash", "wallet", "pocket", "hand").any { it in n } -> AccountKind.CASH
        listOf("card", "visa", "master", "amex", "credit").any { it in n } -> AccountKind.CARD
        listOf("bank", "saving", "current", "account", "boc", "sampath", "hnb", "commercial", "nsb", "peoples", "people's", "seylan", "dfcc", "ndb").any { it in n } -> AccountKind.BANK
        else -> AccountKind.OTHER
    }
}
