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
    PAID_BACK("Paid back", -1, +1);

    val needsPerson: Boolean get() = personSign != 0
    val hasCategory: Boolean get() = personSign == 0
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
