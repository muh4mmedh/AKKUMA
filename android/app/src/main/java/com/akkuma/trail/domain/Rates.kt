package com.akkuma.trail.domain

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.double
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/** The USD-based "rates" table of an open.er-api.com response, or null if it is not a usable one. */
fun parseRates(json: String): Map<String, Double>? = runCatching {
    val root = Json.parseToJsonElement(json).jsonObject
    require(root.getValue("result").jsonPrimitive.content == "success")
    root.getValue("rates").jsonObject.mapValues { it.value.jsonPrimitive.double }.takeIf { it.isNotEmpty() }
}.getOrNull()

/** How many [to] units one [from] unit buys, or null if either currency has no usable rate. */
fun rateFor(rates: Map<String, Double>, from: String, to: String): Double? {
    if (from == to) return 1.0
    val f = rates[from]?.takeIf { it > 0 && it.isFinite() } ?: return null
    val t = rates[to]?.takeIf { it > 0 && it.isFinite() } ?: return null
    return t / f
}
