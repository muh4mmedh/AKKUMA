package com.akkuma.mosque_silent

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import com.google.android.gms.location.Geofence
import com.google.android.gms.location.GeofencingEvent

/** Called by Play services on geofence enter/exit, even when the app is closed. */
class GeofenceReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val event = GeofencingEvent.fromIntent(intent) ?: return
        if (event.hasError()) {
            Log.e("MosqueGeofence", "Geofence error ${event.errorCode}")
            return
        }
        val ids = event.triggeringGeofences?.map { it.requestId } ?: return
        if (ids.isEmpty()) return
        when (event.geofenceTransition) {
            Geofence.GEOFENCE_TRANSITION_ENTER -> RingerController.onEnter(context, ids)
            Geofence.GEOFENCE_TRANSITION_EXIT -> RingerController.onExit(context, ids)
        }
    }
}
