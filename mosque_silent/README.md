# Mosque Silent

A Flutter app for Android and iOS. When you walk into a mosque, it switches your phone to **vibrate** or **silent** (whichever you picked), and switches it back when you leave.

## How it works

1. When you open the app, it gets your location and asks the **Google Places API (New)** for mosques within 5 km (`includedTypes: ["mosque"]`, nearest 20).
2. It puts a **geofence** (a circle, 50–300 m, set in the app) around each mosque. You can also pin your current location as a mosque in case Google doesn't list it.
3. The geofences belong to the phone's OS, so they keep working when the app is closed:
   - **Android**: Play services geofencing → `GeofenceReceiver` → `AudioManager.ringerMode` is set to vibrate or silent. It saves your previous mode and restores it when you leave. Geofences are registered again after a reboot or app update (`BootReceiver`).
   - **iOS**: `CLLocationManager` region monitoring → a local notification: *"You're at X. Please switch your iPhone to silent."*

### iPhone limitation (important)

Apple gives apps **no public API to change the ringer or silent mode**. No App Store app can do it. So on iPhone, this app sends a reminder notification. For fully automatic silencing on iPhone, the app explains how to set up a location-based **Focus** (Settings → Focus → Custom → Set a Schedule → Location), which iOS turns on by itself at the mosque.

## Setup

### 1. Google API key

In [Google Cloud Console](https://console.cloud.google.com/):
- Enable **Places API (New)**.
- Create an API key and restrict it to Places API (New), plus your Android package / iOS bundle ID (`com.akkuma.mosque_silent`).

The key is passed in at build time and is never committed:

```bash
flutter run --dart-define=PLACES_API_KEY=YOUR_KEY
```

Each app open makes one Nearby Search request, with the field mask limited to `id`, `displayName`, `location`.

### 2. Run

```bash
cd mosque_silent
flutter pub get
flutter run --dart-define=PLACES_API_KEY=YOUR_KEY          # Android device
flutter run --dart-define=PLACES_API_KEY=YOUR_KEY -d ios   # iPhone (needs a Mac with Xcode)
```

### 3. Permissions the app asks for

| Permission | Android | iOS | Why |
|---|---|---|---|
| Location | ✓ | ✓ | Find nearby mosques |
| Background location ("Allow all the time" / "Always") | ✓ | ✓ | Detect a mosque while the app is closed |
| Do Not Disturb access | ✓ | — | Android requires it to switch to **silent** (vibrate works without it) |
| Notifications | ✓ | ✓ | Say what happened / remind you on iPhone |

## Project layout

```
lib/
  main.dart
  screens/home_screen.dart      UI: toggle, vibrate/silent, radius, permissions, mosque list
  services/places_service.dart  Google Places Nearby Search
  services/native_bridge.dart   MethodChannel "mosque_silent/native"
  services/settings_store.dart  Settings saved on the device
  models/mosque.dart
android/app/src/main/kotlin/com/akkuma/mosque_silent/
  MainActivity.kt               Channel handler, permission requests
  GeofenceManager.kt            Registers geofences (max 100)
  GeofenceReceiver.kt           Enter/exit → RingerController
  RingerController.kt           Sets and restores the ringer, handles overlapping mosques
  BootReceiver.kt               Registers again after reboot/update
  NativeStore.kt
ios/Runner/
  MosqueRegionMonitor.swift     Region monitoring (max 20) + notifications + channel
  AppDelegate.swift
```

## Known limitations

- The mosque list refreshes when you open the app (or pull to refresh). If you travel to a new city, open the app once there.
- Geofences usually fire within a minute or so. Android may delay them in deep battery saving.
- Some Android phones (Xiaomi, Huawei, Oppo, and others) kill background apps hard. You may need to turn off battery optimisation for the app.
- Publishing on Google Play with background location requires filling in Play's background-location declaration.
