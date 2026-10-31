package com.akkuma.mosque_silent

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Geofences are cleared on reboot and app update, so register them again. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED -> GeofenceManager.registerAll(context)
        }
    }
}
