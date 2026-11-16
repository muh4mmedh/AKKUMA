package com.akkuma.trail.domain

import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

const val DEFAULT_FRIENDLY_TEMPLATE =
    "Hi {name}! Hope you're doing well. Just a friendly reminder about the {amount} from {since}. " +
        "Whenever it suits you. Thanks!"

const val DEFAULT_INVOICE_NOTE = "Thank you!"

/** Words that can go in a friendly reminder, each replaced with its value. */
val TEMPLATE_WORDS = listOf("{name}", "{amount}", "{since}", "{profile}")

/** Replaces each {word} in [template] with its value; unknown words are left as typed. */
fun fillTemplate(template: String, values: Map<String, String>): String =
    Regex("""\{(\w+)\}""").replace(template) { m -> values[m.groupValues[1]] ?: m.value }

/**
 * A person's entries since they were last fully settled (every currency back to zero), oldest
 * first. Those are what a reminder or invoice is about; anything before was already squared up.
 */
fun outstandingSince(personEntries: List<Entry>): List<Entry> {
    val ordered = personEntries.filter { it.deletedAt == null && it.type.needsPerson }.sortedWith(compareBy({ it.date }, { it.id }))
    val totals = mutableMapOf<String, Long>()
    var start = 0
    ordered.forEachIndexed { i, e ->
        totals[e.currency] = (totals[e.currency] ?: 0L) + e.amount * e.type.personSign
        if (totals.values.all { it == 0L }) start = i + 1
    }
    return ordered.drop(start)
}

data class InvoiceLine(
    val date: Long,
    val description: String,
    /** What this line adds to what they owe, in the entry's own currency (negative for payments). */
    val amount: Long,
    val currency: String,
    /** The same in the home currency at today's rate, or null if there is no rate. */
    val homeAmount: Long?,
)

data class Invoice(
    val number: String,
    val issued: Long,
    val profile: Profile,
    val personName: String,
    val lines: List<InvoiceLine>,
    val total: Long,
    val currency: String,
    /** "1 USD = 300.50 LKR" for each foreign currency on the invoice. */
    val rates: List<String>,
)

fun invoiceDescription(e: Entry, personName: String): String {
    val what = when (e.type) {
        EntryType.LENT -> "Amount lent"
        EntryType.GOT_BACK -> "Payment received, thank you"
        EntryType.BORROWED -> "Borrowed from $personName"
        EntryType.PAID_BACK -> "Repaid to $personName"
        else -> e.type.label
    }
    return if (e.note.isBlank()) what else "$what · ${e.note}"
}

/**
 * The invoice for what [personName] owes. Every line is valued in the home currency with the
 * same [rateToHome] (today's), so the lines add up exactly to the total shown in the app.
 */
fun buildInvoice(
    profile: Profile,
    personId: Long,
    personName: String,
    personEntries: List<Entry>,
    rateToHome: (String) -> Double?,
    now: Long,
    zone: ZoneId = ZoneId.systemDefault(),
): Invoice {
    val home = profile.homeCurrency
    val lines = outstandingSince(personEntries).map { e ->
        val signed = e.amount * e.type.personSign
        InvoiceLine(e.date, invoiceDescription(e, personName), signed, e.currency,
            if (e.currency == home) signed else rateToHome(e.currency)?.let { convert(signed, it) })
    }
    val rates = lines.map { it.currency }.distinct().filter { it != home }.mapNotNull { c ->
        rateToHome(c)?.let { "1 $c = ${formatRate(it)} $home" }
    }
    val day = DateTimeFormatter.ofPattern("yyMMdd").format(Instant.ofEpochMilli(now).atZone(zone))
    return Invoice(
        number = "INV-$day-$personId",
        issued = now,
        profile = profile,
        personName = personName,
        lines = lines,
        total = lines.sumOf { it.homeAmount ?: 0L },
        currency = home,
        rates = rates,
    )
}

/** The friendly reminder for an invoice's total, in the profile's own words. */
fun friendlyMessage(invoice: Invoice): String = fillTemplate(
    invoice.profile.friendlyTemplate.ifBlank { DEFAULT_FRIENDLY_TEMPLATE },
    mapOf(
        "name" to invoice.personName.trim().substringBefore(' '),
        "amount" to "${invoice.currency} ${formatAmount(invoice.total)}",
        "since" to (invoice.lines.firstOrNull()?.let { formatDate(it.date) } ?: "before"),
        "profile" to invoice.profile.name,
    ),
)
