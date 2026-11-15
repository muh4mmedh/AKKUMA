package com.akkuma.trail.domain

import java.math.BigDecimal
import java.math.RoundingMode
import kotlin.math.abs

private val AMOUNT = Regex("""\d{0,12}(\.\d{0,2})?""")

/** Text a person typed -> minor units, or null if it is not a positive amount with at most 2 decimals. */
fun parseAmount(text: String): Long? {
    val clean = text.replace(",", "").replace(" ", "")
    if (clean.none { it.isDigit() } || !AMOUNT.matches(clean)) return null
    val minor = BigDecimal(if (clean.startsWith(".")) "0$clean" else clean).movePointRight(2).toLong()
    return minor.takeIf { it > 0 }
}

fun formatAmount(minor: Long): String {
    val whole = abs(minor) / 100
    val cents = abs(minor) % 100
    val grouped = whole.toString().reversed().chunked(3).joinToString(",").reversed()
    return (if (minor < 0) "-" else "") + grouped + "." + cents.toString().padStart(2, '0')
}

/** Text for an amount field when editing: no grouping, so it parses back unchanged. */
fun plainAmount(minor: Long): String = formatAmount(minor).replace(",", "")

/** [amount] minor units times [rate], rounded half up; null if the rate is unusable. */
fun convert(amount: Long, rate: Double): Long? {
    if (!rate.isFinite() || rate <= 0.0) return null
    val result = BigDecimal(amount).multiply(BigDecimal(rate.toString())).setScale(0, RoundingMode.HALF_UP)
    return if (result.abs() < BigDecimal(Long.MAX_VALUE / 4)) result.toLong() else null
}

/** Rate shown in a text field: enough digits to be exact for small rates, no noise for big ones. */
fun formatRate(rate: Double): String =
    BigDecimal(rate).round(java.math.MathContext(8)).stripTrailingZeros().toPlainString()
