import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../models/mosque.dart';

enum PhoneMode { vibrate, silent }

class AppSettings {
  final bool enabled;
  final PhoneMode mode;
  final double radiusMeters;
  final bool restoreOnExit;

  const AppSettings({
    this.enabled = true,
    this.mode = PhoneMode.vibrate,
    this.radiusMeters = 100,
    this.restoreOnExit = true,
  });

  AppSettings copyWith({
    bool? enabled,
    PhoneMode? mode,
    double? radiusMeters,
    bool? restoreOnExit,
  }) =>
      AppSettings(
        enabled: enabled ?? this.enabled,
        mode: mode ?? this.mode,
        radiusMeters: radiusMeters ?? this.radiusMeters,
        restoreOnExit: restoreOnExit ?? this.restoreOnExit,
      );

  Map<String, dynamic> toMap() => {
        'enabled': enabled,
        'mode': mode.name,
        'radius': radiusMeters,
        'restoreOnExit': restoreOnExit,
      };
}

/// Stores the settings and the mosque list on the device.
class SettingsStore {
  static const _kEnabled = 'enabled';
  static const _kMode = 'mode';
  static const _kRadius = 'radius';
  static const _kRestore = 'restoreOnExit';
  static const _kMosques = 'mosques';

  Future<AppSettings> loadSettings() async {
    final p = await SharedPreferences.getInstance();
    return AppSettings(
      enabled: p.getBool(_kEnabled) ?? true,
      mode: PhoneMode.values.firstWhere(
        (m) => m.name == p.getString(_kMode),
        orElse: () => PhoneMode.vibrate,
      ),
      radiusMeters: p.getDouble(_kRadius) ?? 100,
      restoreOnExit: p.getBool(_kRestore) ?? true,
    );
  }

  Future<void> saveSettings(AppSettings s) async {
    final p = await SharedPreferences.getInstance();
    await p.setBool(_kEnabled, s.enabled);
    await p.setString(_kMode, s.mode.name);
    await p.setDouble(_kRadius, s.radiusMeters);
    await p.setBool(_kRestore, s.restoreOnExit);
  }

  Future<List<Mosque>> loadMosques() async {
    final p = await SharedPreferences.getInstance();
    final raw = p.getString(_kMosques);
    if (raw == null) return [];
    return (jsonDecode(raw) as List<dynamic>)
        .map((e) => Mosque.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> saveMosques(List<Mosque> mosques) async {
    final p = await SharedPreferences.getInstance();
    await p.setString(
      _kMosques,
      jsonEncode(mosques.map((m) => m.toJson()).toList()),
    );
  }
}
