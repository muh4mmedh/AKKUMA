package com.akkuma.mosque_silent

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** Native copy of the settings, readable when the Flutter UI is not running. */
class NativeStore(context: Context) {
    private val prefs = context.getSharedPreferences("mosque_silent_native", Context.MODE_PRIVATE)

    var enabled: Boolean
        get() = prefs.getBoolean("enabled", true)
        set(v) = prefs.edit().putBoolean("enabled", v).apply()

    /** "vibrate" or "silent" */
    var mode: String
        get() = prefs.getString("mode", "vibrate") ?: "vibrate"
        set(v) = prefs.edit().putString("mode", v).apply()

    var radius: Float
        get() = prefs.getFloat("radius", 100f)
        set(v) = prefs.edit().putFloat("radius", v).apply()

    var restoreOnExit: Boolean
        get() = prefs.getBoolean("restoreOnExit", true)
        set(v) = prefs.edit().putBoolean("restoreOnExit", v).apply()

    /** Ringer mode before we changed it, or -1 when we have not changed it. */
    var savedRingerMode: Int
        get() = prefs.getInt("savedRingerMode", -1)
        set(v) = prefs.edit().putInt("savedRingerMode", v).apply()

    /** Ids of mosque geofences the phone is currently inside (they can overlap). */
    var insideIds: Set<String>
        get() = prefs.getStringSet("insideIds", emptySet())?.toSet() ?: emptySet()
        set(v) = prefs.edit().putStringSet("insideIds", v).apply()

    var mosquesJson: String
        get() = prefs.getString("mosques", "[]") ?: "[]"
        set(v) = prefs.edit().putString("mosques", v).apply()

    data class Mosque(val id: String, val name: String, val lat: Double, val lng: Double)

    fun mosques(): List<Mosque> {
        val arr = JSONArray(mosquesJson)
        return (0 until arr.length()).map {
            val o = arr.getJSONObject(it)
            Mosque(o.getString("id"), o.getString("name"), o.getDouble("latitude"), o.getDouble("longitude"))
        }
    }

    fun setMosques(list: List<Map<String, Any?>>) {
        val arr = JSONArray()
        list.forEach { arr.put(JSONObject(it)) }
        mosquesJson = arr.toString()
    }

    fun mosqueName(id: String): String = mosques().firstOrNull { it.id == id }?.name ?: "the mosque"
}
