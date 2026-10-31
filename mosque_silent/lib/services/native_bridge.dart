import 'package:flutter/services.dart';

import '../models/mosque.dart';
import 'settings_store.dart';

/// What the phone currently allows the app to do.
class PermissionState {
  /// Location while the app is open.
  final bool location;

  /// "Allow all the time" (Android) / "Always" (iOS). Needed so the geofence
  /// fires while the app is closed.
  final bool backgroundLocation;

  final bool notifications;

  /// Android only: "Do Not Disturb access". Needed to switch to silent.
  /// Always true on iOS (not applicable).
  final bool dndAccess;

  /// False on iOS: Apple gives apps no way to change the ringer.
  final bool canChangeRinger;

  const PermissionState({
    required this.location,
    required this.backgroundLocation,
    required this.notifications,
    required this.dndAccess,
    required this.canChangeRinger,
  });

  factory PermissionState.fromMap(Map<dynamic, dynamic> m) => PermissionState(
        location: m['location'] as bool? ?? false,
        backgroundLocation: m['backgroundLocation'] as bool? ?? false,
        notifications: m['notifications'] as bool? ?? false,
        dndAccess: m['dndAccess'] as bool? ?? true,
        canChangeRinger: m['canChangeRinger'] as bool? ?? false,
      );
}

/// Talks to the native Android (Kotlin) / iOS (Swift) code, which owns the
/// geofences so they keep working when the app is closed.
class NativeBridge {
  static const _channel = MethodChannel('mosque_silent/native');

  Future<PermissionState> getPermissions() async {
    final m = await _channel.invokeMethod<Map<dynamic, dynamic>>(
      'getPermissionStatus',
    );
    return PermissionState.fromMap(m ?? const {});
  }

  Future<void> requestLocation() => _channel.invokeMethod('requestLocation');

  Future<void> requestBackgroundLocation() =>
      _channel.invokeMethod('requestBackgroundLocation');

  Future<void> requestNotifications() =>
      _channel.invokeMethod('requestNotifications');

  /// Android: opens the "Do Not Disturb access" settings page.
  Future<void> openDndSettings() => _channel.invokeMethod('openDndSettings');

  Future<void> saveConfig(AppSettings settings) =>
      _channel.invokeMethod('saveConfig', settings.toMap());

  /// Replaces all geofences with these mosques.
  Future<int> registerMosques(List<Mosque> mosques) async {
    final count = await _channel.invokeMethod<int>(
      'registerMosques',
      mosques.map((m) => m.toJson()).toList(),
    );
    return count ?? 0;
  }
}
