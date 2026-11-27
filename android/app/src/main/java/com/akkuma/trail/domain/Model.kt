package com.akkuma.trail.domain

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey
import kotlinx.serialization.Serializable

/**
 * [balanceSign] is the effect on my own balance; [personSign] is the effect on what
 * the other person owes me (positive = they owe me more).
 */
enum class EntryType(val label: String, val balanceSign: Int, val personSign: Int) {
    INCOME("Income", +1, 0),
    EXPENSE("Expense", -1, 0),
    LENT("Lent", -1, +1),
    GOT_BACK("Got back", +1, -1),
    BORROWED("Borrowed", +1, -1),
    PAID_BACK("Paid back", -1, +1),

    /** Someone paying their share into a collection (a trip fund, a gift). Not a loan: nobody owes it back. */
    COLLECTED("Collected", +1, 0),

    /** Money handed back to someone out of a collection, such as their part of what was left over. */
    REFUNDED("Refunded", -1, 0),

    /** Moving money between two of your own accounts (bank to cash, say). Your total does not change. */
    TRANSFER("Transfer", 0, 0);

    /** Lent, got back, borrowed, paid back: changes what someone owes. */
    val isLoan: Boolean get() = personSign != 0
    val needsPerson: Boolean get() = isLoan || needsPool
    val hasCategory: Boolean get() = this == INCOME || this == EXPENSE
    val isTransfer: Boolean get() = this == TRANSFER
    val needsPool: Boolean get() = this == COLLECTED || this == REFUNDED
    val hasDueDate: Boolean get() = this == LENT || this == BORROWED
}

/**
 * [amount] is in [currency] minor units as typed. [homeAmount] is its value in the home
 * currency at [rate], fixed when the entry was saved so that past totals never shift.
 */
@Serializable
@Entity
data class Entry(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val type: EntryType,
    val amount: Long,
    val currency: String,
    val rate: Double,
    val homeAmount: Long,
    val date: Long,
    val categoryId: Long? = null,
    val personId: Long? = null,
    val dueDate: Long? = null,
    val paidVia: String = "",
    val note: String = "",
    val deletedAt: Long? = null,
    val profileId: Long = 0,
    /** The collection this belongs to: a payment into it (COLLECTED), or an expense paid from it. */
    val poolId: Long? = null,
    /** The account the money went into or came out of; for a transfer, the account it left. */
    val accountId: Long? = null,
    /** For a transfer only: the account the money went to. */
    val toAccountId: Long? = null,
)

/** A separate ledger (Personal, Business, ...). Everything else belongs to exactly one profile. */
@Serializable
@Entity
data class Profile(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val homeCurrency: String,
    val color: Int = 0,
    val archived: Boolean = false,
    /** File name of the profile's image in the app's image folder, shown in the app and on invoices. */
    val logo: String? = null,
    /** Address, phone, email: printed under the name on invoices. */
    val contact: String = "",
    /** Bank or payment details printed on invoices. */
    val payment: String = "",
    /** Closing line of invoices; blank means [DEFAULT_INVOICE_NOTE]. */
    val invoiceNote: String = "",
    /** Wording of the friendly reminder; blank means [DEFAULT_FRIENDLY_TEMPLATE]. */
    val friendlyTemplate: String = "",
)

/**
 * A collection: money gathered from several people for one purpose, such as a trip.
 * [share] is what each person is asked to pay, in the profile's main currency; a member's
 * own [PoolMember.share] can differ from it.
 */
@Serializable
@Entity(indices = [Index("profileId")])
data class Pool(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val profileId: Long,
    val name: String,
    val share: Long,
    val note: String = "",
    val createdAt: Long = 0,
    val closed: Boolean = false,
    /** How the costs are shared when it is settled: "EQUAL" or "BY_SHARE" (see [SplitMode]). */
    val split: String = "EQUAL",
    /** Whether the organiser is one of the people the costs are shared between. */
    val includeMe: Boolean = false,
)

/** A person taking part in a collection, and what they are asked to pay into it. */
@Serializable
@Entity(indices = [Index("poolId")])
data class PoolMember(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val poolId: Long,
    val personId: Long,
    val share: Long,
)

/** Where money is kept: cash in hand, a bank account, a card. */
enum class AccountKind(val label: String) { CASH("Cash"), BANK("Bank"), CARD("Card"), OTHER("Other") }

/**
 * One place money is kept, in the profile's main currency. [opening] is what was in it before
 * its first entry here; its balance is that plus everything recorded against it.
 */
@Serializable
@Entity(indices = [Index("profileId")])
data class Account(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val profileId: Long,
    val name: String,
    val kind: AccountKind = AccountKind.OTHER,
    val opening: Long = 0,
    val archived: Boolean = false,
)

/** A photo (receipt, bill, anything) kept with an entry. [file] is a name in the app's image folder. */
@Serializable
@Entity(indices = [Index("entryId")])
data class Attachment(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val entryId: Long,
    val file: String,
    val addedAt: Long,
)

@Serializable
@Entity
data class Person(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val archived: Boolean = false,
    val profileId: Long = 0,
)

@Serializable
@Entity
data class Category(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val archived: Boolean = false,
    val profileId: Long = 0,
)

/** One row per create/edit/delete/restore, holding the whole entry before and after as JSON. */
@Serializable
@Entity(indices = [Index("entryId")])
data class ChangeLog(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val entryId: Long,
    val at: Long,
    val action: String,
    val before: String?,
    val after: String?,
)

val DEFAULT_CATEGORIES = listOf("Food", "Transport", "Bills", "Shopping", "Health", "Salary", "Other")
