package com.akkuma.mosque_silent

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "mosque_silent/native")
            .setMethodCallHandler { call, result ->
                val store = NativeStore(this)
                when (call.method) {
                    "getPermissionStatus" -> result.success(permissionStatus())
                    "requestLocation" -> {
                        ActivityCompat.requestPermissions(this, arrayOf(
                            Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION), 1)
                        result.success(null)
                    }
                    "requestBackgroundLocation" -> {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                            // On Android 11+ this opens the app's location settings page,
                            // where the user picks "Allow all the time".
                            ActivityCompat.requestPermissions(this,
                                arrayOf(Manifest.permission.ACCESS_BACKGROUND_LOCATION), 2)
                        }
                        result.success(null)
                    }
                    "requestNotifications" -> {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !notificationAskedBefore()) {
                            markNotificationAsked()
                            ActivityCompat.requestPermissions(this,
                                arrayOf(Manifest.permission.POST_NOTIFICATIONS), 3)
                        } else {
                            // Already asked once (or older Android): only Settings can change it.
                            openAppSettings()
                        }
                        result.success(null)
                    }
                    "openDndSettings" -> {
                        startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
                        result.success(null)
                    }
                    "saveConfig" -> {
                        store.enabled = call.argument<Boolean>("enabled") ?: true
                        store.mode = call.argument<String>("mode") ?: "vibrate"
                        store.radius = (call.argument<Double>("radius") ?: 100.0).toFloat()
                        store.restoreOnExit = call.argument<Boolean>("restoreOnExit") ?: true
                        result.success(null)
                    }
                    "registerMosques" -> {
                        @Suppress("UNCHECKED_CAST")
                        val list = call.arguments as? List<Map<String, Any?>> ?: emptyList()
                        store.setMosques(list)
                        result.success(GeofenceManager.registerAll(this))
                    }
                    else -> result.notImplemented()
                }
            }
    }

    private fun granted(permission: String) =
        ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED

    private fun permissionStatus(): Map<String, Any> = mapOf(
        "location" to granted(Manifest.permission.ACCESS_FINE_LOCATION),
        "backgroundLocation" to (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
            granted(Manifest.permission.ACCESS_BACKGROUND_LOCATION)),
        "notifications" to NotificationManagerCompat.from(this).areNotificationsEnabled(),
        "dndAccess" to RingerController.hasDndAccess(this),
        "canChangeRinger" to true,
    )

    private fun notificationAskedBefore() =
        getSharedPreferences("mosque_silent_native", MODE_PRIVATE).getBoolean("notifAsked", false)

    private fun markNotificationAsked() =
        getSharedPreferences("mosque_silent_native", MODE_PRIVATE).edit().putBoolean("notifAsked", true).apply()

    private fun openAppSettings() {
        startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        // Location may have just been granted: (re)register the geofences.
        GeofenceManager.registerAll(this)
    }
}
