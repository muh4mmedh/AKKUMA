package com.akkuma.trail.data

import android.content.Context
import java.util.Currency
import java.util.Locale

/** Small settings that are not ledger data: active profile and the last fetched rates. */
class Prefs(context: Context) {
    private val sp = context.getSharedPreferences("trail", Context.MODE_PRIVATE)

    /** The profile the app is showing; 0 until one exists. */
    var activeProfile: Long
        get() = sp.getLong("profile", 0)
        set(value) = sp.edit().putLong("profile", value).apply()

    /** "dark" (the default), "light", or "system". */
    var themeMode: String
        get() = sp.getString("theme", "dark") ?: "dark"
        set(value) = sp.edit().putString("theme", value).apply()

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
