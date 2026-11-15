package com.akkuma.trail.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class RatesTest {
    private val sample = """{"result":"success","base_code":"USD","rates":{"USD":1,"LKR":300.5,"EUR":0.9,"BAD":0}}"""

    @Test fun parsesAndCrossesRates() {
        val rates = parseRates(sample)!!
        assertEquals(300.5, rateFor(rates, "USD", "LKR")!!, 1e-9)
        assertEquals(1 / 300.5, rateFor(rates, "LKR", "USD")!!, 1e-12)
        assertEquals(300.5 / 0.9, rateFor(rates, "EUR", "LKR")!!, 1e-9)
        assertEquals(1.0, rateFor(rates, "LKR", "LKR")!!, 0.0)
    }

    @Test fun missingOrZeroCurrencyGivesNoRate() {
        val rates = parseRates(sample)!!
        assertNull(rateFor(rates, "USD", "XXX"))
        assertNull(rateFor(rates, "XXX", "LKR"))
        assertNull(rateFor(rates, "BAD", "LKR"))
        assertNull(rateFor(emptyMap(), "USD", "LKR"))
        assertEquals(1.0, rateFor(emptyMap(), "USD", "USD")!!, 0.0)
    }

    @Test fun malformedResponsesGiveNull() {
        assertNull(parseRates("not json"))
        assertNull(parseRates("""{"result":"error"}"""))
        assertNull(parseRates("""{"result":"success"}"""))
        assertNull(parseRates("""{"result":"success","rates":{"USD":"x"}}"""))
        assertNull(parseRates(""))
    }
}
