package com.akkuma.mosque_silent

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioManager
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/** Changes the ringer when entering / leaving a mosque. */
object RingerController {
    private const val TAG = "MosqueRinger"
    private const val CHANNEL_ID = "mosque_mode"
    private const val NOTIFICATION_ID = 1

    fun hasDndAccess(context: Context): Boolean {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.M || nm.isNotificationPolicyAccessGranted
    }

    fun onEnter(context: Context, ids: List<String>) {
        val store = NativeStore(context)
        if (!store.enabled) return
        val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager

        val wasInside = store.insideIds.isNotEmpty()
        store.insideIds = store.insideIds + ids
        if (wasInside) return // already handled for an overlapping mosque

        if (store.savedRingerMode == -1) store.savedRingerMode = audio.ringerMode

        val wantSilent = store.mode == "silent"
        val target = if (wantSilent && hasDndAccess(context)) AudioManager.RINGER_MODE_SILENT
                     else AudioManager.RINGER_MODE_VIBRATE
        if (setRinger(context, audio, target)) {
            val label = if (target == AudioManager.RINGER_MODE_SILENT) "silent" else "vibrate"
            notify(context, "Phone set to $label", "You are at ${store.mosqueName(ids.first())}.")
        }
    }

    fun onExit(context: Context, ids: List<String>) {
        val store = NativeStore(context)
        store.insideIds = store.insideIds - ids.toSet()
        if (store.insideIds.isNotEmpty()) return // still inside another mosque area

        val saved = store.savedRingerMode
        store.savedRingerMode = -1
        if (!store.restoreOnExit || saved == -1) return

        val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        if (setRinger(context, audio, saved)) {
            notify(context, "Sound restored", "You left the mosque.")
        }
    }

    private fun setRinger(context: Context, audio: AudioManager, mode: Int): Boolean = try {
        audio.ringerMode = mode
        true
    } catch (e: SecurityException) {
        // Android 7+ needs Do Not Disturb access to enter or leave silent mode.
        Log.w(TAG, "No permission to change ringer mode to $mode", e)
        if (mode != AudioManager.RINGER_MODE_VIBRATE && audio.ringerMode == AudioManager.RINGER_MODE_NORMAL) {
            try { audio.ringerMode = AudioManager.RINGER_MODE_VIBRATE; true } catch (_: SecurityException) { false }
        } else false
    }

    private fun notify(context: Context, title: String, text: String) {
        val nm = NotificationManagerCompat.from(context)
        if (!nm.areNotificationsEnabled()) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(
                NotificationChannel(CHANNEL_ID, "Mosque mode", NotificationManager.IMPORTANCE_LOW)
            )
        }
        val n = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(text)
            .setAutoCancel(true)
            .build()
        try { nm.notify(NOTIFICATION_ID, n) } catch (_: SecurityException) { }
    }
}
