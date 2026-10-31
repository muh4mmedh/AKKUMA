package com.akkuma.mosque_silent

import android.Manifest
import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import androidx.core.content.ContextCompat
import com.google.android.gms.location.Geofence
import com.google.android.gms.location.GeofencingRequest
import com.google.android.gms.location.LocationServices

/** Registers one circular geofence per mosque with Google Play services. */
object GeofenceManager {
    private const val TAG = "MosqueGeofence"

    // Play services allows up to 100 geofences per app.
    private const val MAX_GEOFENCES = 100

    private fun pendingIntent(context: Context): PendingIntent {
        val intent = Intent(context, GeofenceReceiver::class.java)
        var flags = PendingIntent.FLAG_UPDATE_CURRENT
        // Geofencing fills in the intent extras, so it must be mutable on Android 12+.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) flags = flags or PendingIntent.FLAG_MUTABLE
        return PendingIntent.getBroadcast(context, 0, intent, flags)
    }

    fun hasLocationPermission(context: Context): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED

    /** Replaces all geofences with the stored mosque list. Returns how many were registered. */
    @SuppressLint("MissingPermission")
    fun registerAll(context: Context): Int {
        val store = NativeStore(context)
        val client = LocationServices.getGeofencingClient(context)
        val pi = pendingIntent(context)

        client.removeGeofences(pi)

        val mosques = store.mosques().take(MAX_GEOFENCES)
        if (!store.enabled || mosques.isEmpty()) {
            // Turned off while inside a mosque: give the user their sound back.
            RingerController.onExit(context, store.insideIds.toList())
        }
        // Old "inside" state belongs to the old geofences; the initial ENTER
        // trigger below re-adds the mosque the user is in right now.
        store.insideIds = emptySet()

        if (!store.enabled || mosques.isEmpty() || !hasLocationPermission(context)) return 0

        val fences = mosques.map {
            Geofence.Builder()
                .setRequestId(it.id)
                .setCircularRegion(it.lat, it.lng, store.radius)
                .setExpirationDuration(Geofence.NEVER_EXPIRE)
                .setTransitionTypes(Geofence.GEOFENCE_TRANSITION_ENTER or Geofence.GEOFENCE_TRANSITION_EXIT)
                .build()
        }
        val request = GeofencingRequest.Builder()
            // Fire immediately if the user is already inside a mosque.
            .setInitialTrigger(GeofencingRequest.INITIAL_TRIGGER_ENTER)
            .addGeofences(fences)
            .build()

        client.addGeofences(request, pi)
            .addOnSuccessListener { Log.i(TAG, "Registered ${fences.size} geofences") }
            .addOnFailureListener { Log.e(TAG, "Failed to register geofences", it) }
        return fences.size
    }
}
