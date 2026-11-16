package com.akkuma.trail.domain

import java.time.ZoneOffset
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class RequestTest {
    private var nextId = 1L
    private fun e(type: EntryType, amount: Long, currency: String = "LKR", day: Long = nextId, note: String = "", deleted: Boolean = false) =
        Entry(id = nextId++, type = type, amount = amount, currency = currency, rate = 1.0, homeAmount = amount,
            date = day * 86_400_000L, personId = 7, note = note, deletedAt = if (deleted) 1 else null)

    private val profile = Profile(1, "Personal", "LKR")
    private val rates = mapOf("USD" to 300.0)

    @Test fun fillsKnownWordsAndLeavesOthers() {
        assertEquals("Hi Ravi, LKR 10.00 {oops}", fillTemplate("Hi {name}, {amount} {oops}", mapOf("name" to "Ravi", "amount" to "LKR 10.00")))
    }

    @Test fun outstandingStartsAfterTheLastFullSettlement() {
        val old = listOf(e(EntryType.LENT, 5000), e(EntryType.GOT_BACK, 5000))
        val now = listOf(e(EntryType.LENT, 10000, "USD", note = "Laptop"), e(EntryType.GOT_BACK, 4000, "USD"), e(EntryType.LENT, 2000))
        assertEquals(now, outstandingSince(old + now))
    }

    @Test fun oneCurrencySettledIsNotAFullSettlement() {
        val list = listOf(e(EntryType.LENT, 100, "USD"), e(EntryType.LENT, 500), e(EntryType.GOT_BACK, 100, "USD"))
        assertEquals(list, outstandingSince(list))
    }

    @Test fun deletedEntriesAreLeftOut() {
        val lent = e(EntryType.LENT, 100)
        assertEquals(listOf(lent), outstandingSince(listOf(lent, e(EntryType.LENT, 900, deleted = true))))
        assertEquals(emptyList<Entry>(), outstandingSince(emptyList()))
    }

    @Test fun invoiceLinesAddUpToTheTotalAtTodaysRate() {
        val list = listOf(e(EntryType.LENT, 10000, "USD", note = "Laptop"), e(EntryType.GOT_BACK, 4000, "USD"), e(EntryType.LENT, 50000))
        val inv = buildInvoice(profile, 7, "Ravi", list, { rates[it] }, now = 0, zone = ZoneOffset.UTC)
        assertEquals(listOf(3000000L, -1200000L, 50000L), inv.lines.map { it.homeAmount })
        assertEquals(1850000L, inv.total)
        assertEquals("LKR", inv.currency)
        assertEquals(listOf("1 USD = 300 LKR"), inv.rates)
        assertEquals("INV-700101-7", inv.number)
        assertEquals("Amount lent · Laptop", inv.lines[0].description)
        assertEquals("Payment received, thank you", inv.lines[1].description)
    }

    @Test fun aCurrencyWithNoRateIsShownWithoutAValue() {
        val inv = buildInvoice(profile, 7, "Ravi", listOf(e(EntryType.LENT, 100, "EUR"), e(EntryType.LENT, 500)), { null }, 0, ZoneOffset.UTC)
        assertNull(inv.lines[0].homeAmount)
        assertEquals(500L, inv.total)
    }

    @Test fun friendlyMessageUsesTheProfileWordingOrTheStandardOne() {
        val list = listOf(e(EntryType.LENT, 250000, day = 3))
        val standard = friendlyMessage(buildInvoice(profile, 7, "Ravi", list, { null }, 0, ZoneOffset.UTC))
        assertEquals(fillTemplate(DEFAULT_FRIENDLY_TEMPLATE, mapOf("name" to "Ravi", "amount" to "LKR 2,500.00", "since" to formatDate(3 * 86_400_000L))), standard)
        val own = profile.copy(friendlyTemplate = "{name}, {profile} needs {amount} back")
        assertEquals("Ravi, Personal needs LKR 2,500.00 back", friendlyMessage(buildInvoice(own, 7, "Ravi Perera", list, { null }, 0, ZoneOffset.UTC)))
    }
}
