import 'dart:io' show Platform;

import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';

import '../models/mosque.dart';
import '../services/native_bridge.dart';
import '../services/places_service.dart';
import '../services/settings_store.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with WidgetsBindingObserver {
  final _store = SettingsStore();
  final _native = NativeBridge();
  final _places = PlacesService();

  AppSettings _settings = const AppSettings();
  List<Mosque> _mosques = [];
  PermissionState? _perms;
  Position? _position;
  bool _loading = true;
  bool _searching = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _init();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // The user may have just granted a permission in system Settings.
    if (state == AppLifecycleState.resumed) _refreshPermissions();
  }

  Future<void> _init() async {
    final settings = await _store.loadSettings();
    final mosques = await _store.loadMosques();
    setState(() {
      _settings = settings;
      _mosques = mosques;
      _loading = false;
    });
    await _native.saveConfig(settings);
    await _refreshPermissions();
    // Refresh the nearby list each time the app opens, so the geofences
    // follow the user when they move to another area or city.
    if (_perms?.location ?? false) await _searchNearby(silent: true);
  }

  Future<void> _refreshPermissions() async {
    final perms = await _native.getPermissions();
    if (mounted) setState(() => _perms = perms);
  }

  Future<void> _updateSettings(AppSettings s) async {
    setState(() => _settings = s);
    await _store.saveSettings(s);
    await _native.saveConfig(s);
    await _native.registerMosques(_mosques);
  }

  Future<Position?> _currentPosition() async {
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (permission == LocationPermission.denied ||
        permission == LocationPermission.deniedForever) {
      setState(() => _error = 'Location permission is needed to find mosques.');
      return null;
    }
    final pos = await Geolocator.getCurrentPosition(
      locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
    );
    _position = pos;
    return pos;
  }

  Future<void> _searchNearby({bool silent = false}) async {
    if (!PlacesService.hasApiKey) {
      if (!silent) {
        setState(() => _error =
            'Missing Google API key. Build with --dart-define=PLACES_API_KEY=...');
      }
      return;
    }
    setState(() {
      _searching = true;
      _error = null;
    });
    try {
      final pos = await _currentPosition();
      if (pos == null) return;
      final found = await _places.findNearbyMosques(
        latitude: pos.latitude,
        longitude: pos.longitude,
      );
      // Keep the user's own custom places, replace the searched ones.
      final custom = _mosques.where((m) => m.custom).toList();
      final merged = [
        ...custom,
        ...found.where((f) => custom.every((c) => c.id != f.id)),
      ];
      await _saveAndRegister(merged);
    } catch (e) {
      if (!silent) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _searching = false);
    }
    await _refreshPermissions();
  }

  Future<void> _saveAndRegister(List<Mosque> mosques) async {
    // Nearest first: iOS can only watch 20 places at once.
    final pos = _position;
    if (pos != null) {
      mosques.sort((a, b) => _distance(a, pos).compareTo(_distance(b, pos)));
    }
    setState(() => _mosques = mosques);
    await _store.saveMosques(mosques);
    await _native.registerMosques(mosques);
  }

  Future<void> _addCurrentLocation() async {
    final pos = await _currentPosition();
    if (pos == null || !mounted) return;
    final controller = TextEditingController(text: 'My mosque');
    final name = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add this place as a mosque'),
        content: TextField(
          controller: controller,
          autofocus: true,
          decoration: const InputDecoration(labelText: 'Name'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, controller.text.trim()),
            child: const Text('Add'),
          ),
        ],
      ),
    );
    if (name == null || name.isEmpty) return;
    await _saveAndRegister([
      Mosque(
        id: 'custom-${DateTime.now().millisecondsSinceEpoch}',
        name: name,
        latitude: pos.latitude,
        longitude: pos.longitude,
        custom: true,
      ),
      ..._mosques,
    ]);
  }

  double _distance(Mosque m, Position p) => Geolocator.distanceBetween(
      p.latitude, p.longitude, m.latitude, m.longitude);

  String _formatDistance(Mosque m) {
    final p = _position;
    if (p == null) return '';
    final d = _distance(m, p);
    return d < 1000
        ? '${d.round()} m away'
        : '${(d / 1000).toStringAsFixed(1)} km away';
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    final perms = _perms;
    final isIOS = Platform.isIOS;

    return Scaffold(
      appBar: AppBar(title: const Text('Mosque Silent')),
      body: RefreshIndicator(
        onRefresh: _searchNearby,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: SwitchListTile(
                title: const Text('Auto mode'),
                subtitle: Text(_settings.enabled
                    ? (isIOS
                        ? 'You will be reminded when you arrive at a mosque'
                        : 'Your phone changes mode at the mosque')
                    : 'Off'),
                value: _settings.enabled,
                onChanged: (v) =>
                    _updateSettings(_settings.copyWith(enabled: v)),
              ),
            ),
            const SizedBox(height: 12),
            if (perms != null) _PermissionsCard(perms: perms, native: _native),
            const SizedBox(height: 12),
            _settingsCard(isIOS),
            if (isIOS) ...[
              const SizedBox(height: 12),
              const _IOSInfoCard(),
            ],
            const SizedBox(height: 12),
            _mosquesCard(),
          ],
        ),
      ),
    );
  }

  Widget _settingsCard(bool isIOS) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('When I enter a mosque',
                style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 12),
            SegmentedButton<PhoneMode>(
              segments: const [
                ButtonSegment(
                  value: PhoneMode.vibrate,
                  label: Text('Vibrate'),
                  icon: Icon(Icons.vibration),
                ),
                ButtonSegment(
                  value: PhoneMode.silent,
                  label: Text('Silent'),
                  icon: Icon(Icons.volume_off),
                ),
              ],
              selected: {_settings.mode},
              onSelectionChanged: (s) =>
                  _updateSettings(_settings.copyWith(mode: s.first)),
            ),
            const SizedBox(height: 16),
            Text('Detection radius: ${_settings.radiusMeters.round()} m'),
            Slider(
              min: 50,
              max: 300,
              divisions: 10,
              value: _settings.radiusMeters,
              label: '${_settings.radiusMeters.round()} m',
              onChanged: (v) =>
                  setState(() => _settings = _settings.copyWith(radiusMeters: v)),
              onChangeEnd: (v) =>
                  _updateSettings(_settings.copyWith(radiusMeters: v)),
            ),
            if (!isIOS)
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Restore sound when I leave'),
                value: _settings.restoreOnExit,
                onChanged: (v) =>
                    _updateSettings(_settings.copyWith(restoreOnExit: v)),
              ),
          ],
        ),
      ),
    );
  }

  Widget _mosquesCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Row(
                children: [
                  Expanded(
                    child: Text('Watched mosques (${_mosques.length})',
                        style: Theme.of(context).textTheme.titleMedium),
                  ),
                  if (_searching)
                    const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  else
                    IconButton(
                      tooltip: 'Find mosques near me',
                      icon: const Icon(Icons.my_location),
                      onPressed: _searchNearby,
                    ),
                  IconButton(
                    tooltip: 'Add current location',
                    icon: const Icon(Icons.add_location_alt),
                    onPressed: _addCurrentLocation,
                  ),
                ],
              ),
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Text(_error!,
                    style:
                        TextStyle(color: Theme.of(context).colorScheme.error)),
              ),
            if (_mosques.isEmpty)
              const Padding(
                padding: EdgeInsets.all(16),
                child: Text(
                    'No mosques yet. Tap the location button to find mosques '
                    'near you, or add your current location.'),
              ),
            for (final m in _mosques)
              ListTile(
                leading: Icon(m.custom ? Icons.push_pin : Icons.mosque),
                title: Text(m.name),
                subtitle: Text(_formatDistance(m)),
                trailing: IconButton(
                  icon: const Icon(Icons.close),
                  tooltip: 'Stop watching',
                  onPressed: () => _saveAndRegister(
                      _mosques.where((x) => x.id != m.id).toList()),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _PermissionsCard extends StatelessWidget {
  final PermissionState perms;
  final NativeBridge native;

  const _PermissionsCard({required this.perms, required this.native});

  @override
  Widget build(BuildContext context) {
    final items = <Widget>[
      if (!perms.location)
        _item(context, 'Location', 'Needed to find mosques near you',
            native.requestLocation),
      if (perms.location && !perms.backgroundLocation)
        _item(
            context,
            Platform.isIOS ? 'Location: Always' : 'Location: Allow all the time',
            'Needed to detect a mosque while the app is closed',
            native.requestBackgroundLocation),
      if (!perms.notifications)
        _item(context, 'Notifications', 'So the app can tell you what it did',
            native.requestNotifications),
      if (perms.canChangeRinger && !perms.dndAccess)
        _item(context, 'Do Not Disturb access',
            'Android needs this to switch your phone to silent',
            native.openDndSettings),
    ];
    if (items.isEmpty) return const SizedBox.shrink();
    return Card(
      color: Theme.of(context).colorScheme.errorContainer,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
            child: Text('Permissions needed',
                style: Theme.of(context).textTheme.titleMedium),
          ),
          ...items,
        ],
      ),
    );
  }

  Widget _item(BuildContext context, String title, String subtitle,
          Future<void> Function() onTap) =>
      ListTile(
        title: Text(title),
        subtitle: Text(subtitle),
        trailing: FilledButton(onPressed: onTap, child: const Text('Allow')),
      );
}

class _IOSInfoCard extends StatelessWidget {
  const _IOSInfoCard();

  @override
  Widget build(BuildContext context) {
    return Card(
      child: ExpansionTile(
        leading: const Icon(Icons.info_outline),
        title: const Text('About iPhone'),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        expandedCrossAxisAlignment: CrossAxisAlignment.start,
        children: const [
          Text(
            'Apple does not let any app switch the iPhone to silent or '
            'vibrate. When you arrive at a mosque, this app sends you a '
            'reminder notification instead.\n\n'
            'For fully automatic silencing, set up a Focus once:\n'
            '1. Settings > Focus > + > Custom, name it "Mosque".\n'
            '2. Silence all notifications and calls.\n'
            '3. Under "Set a Schedule", add Location and pick your mosque.\n\n'
            'iOS then silences calls and notifications by itself whenever '
            'you are at that mosque.',
          ),
        ],
      ),
    );
  }
}
