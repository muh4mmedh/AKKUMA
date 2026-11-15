package com.akkuma.trail.data

import android.content.Context
import java.util.Currency
import java.util.Locale

/** Small settings that are not ledger data: home currency and the last fetched rates. */
class Prefs(context: Context) {
    private val sp = context.getSharedPreferences("trail", Context.MODE_PRIVATE)

    /** Null until the user has confirmed a home currency on first run. */
    var homeCurrency: String?
        get() = sp.getString("home", null)
        set(value) = sp.edit().putString("home", value).apply()

    var ratesAt: Long
        get() = sp.getLong("ratesAt", 0)
        private set(value) = sp.edit().putLong("ratesAt", value).apply()

    var rates: Map<String, Double>
        get() = sp.getString("rates", "").orEmpty().split(';').mapNotNull {
            val (code, rate) = it.split('=').takeIf { p -> p.size == 2 } ?: return@mapNotNull null
            rate.toDoubleOrNull()?.let { r -> code to r }
        }.toMap()
        private set(value) = sp.edit()
            .putString("rates", value.entries.joinToString(";") { "${it.key}=${it.value}" }).apply()

    fun saveRates(rates: Map<String, Double>, at: Long) {
        this.rates = rates
        ratesAt = at
    }

    companion object {
        fun defaultCurrency(): String =
            runCatching { Currency.getInstance(Locale.getDefault()).currencyCode }.getOrNull() ?: "LKR"
    }
}
