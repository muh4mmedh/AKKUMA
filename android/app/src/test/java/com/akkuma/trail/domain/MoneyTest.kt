package com.akkuma.trail.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class MoneyTest {
    @Test fun parsesValidAmounts() {
        assertEquals(123450L, parseAmount("1,234.50"))
        assertEquals(1200L, parseAmount("12"))
        assertEquals(50L, parseAmount("0.5"))
        assertEquals(50L, parseAmount(".5"))
        assertEquals(1200L, parseAmount(" 12. "))
    }

    @Test fun rejectsInvalidAmounts() {
        for (bad in listOf("", "0", "0.00", "-5", "12.345", "abc", "1234567890123", "1.2.3", ".")) {
            assertNull(bad, parseAmount(bad))
        }
    }

    @Test fun formatsAmounts() {
        assertEquals("12,450.50", formatAmount(1245050))
        assertEquals("-0.05", formatAmount(-5))
        assertEquals("0.00", formatAmount(0))
        assertEquals("-1,000.00", formatAmount(-100000))
    }

    @Test fun convertsWithRate() {
        assertEquals(3005000L, convert(10000, 300.5))
        assertEquals(0L, convert(1, 0.004))
        assertEquals(1L, convert(1, 0.5))
        assertNull(convert(100, 0.0))
        assertNull(convert(100, -1.0))
        assertNull(convert(100, Double.NaN))
        assertNull(convert(100, Double.POSITIVE_INFINITY))
    }
}
