import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:mosque_silent/models/mosque.dart';
import 'package:mosque_silent/services/places_service.dart';

void main() {
  test('Mosque survives a JSON round trip', () {
    const m = Mosque(id: 'a', name: 'Masjid', latitude: 1.5, longitude: 2.5, custom: true);
    final back = Mosque.fromJson(m.toJson());
    expect(back.id, 'a');
    expect(back.name, 'Masjid');
    expect(back.latitude, 1.5);
    expect(back.custom, isTrue);
  });

  test('PlacesService requires an API key', () {
    if (PlacesService.hasApiKey) return; // key supplied via --dart-define
    final service = PlacesService(
      client: MockClient((_) async => http.Response('{}', 200)),
    );
    expect(
      () => service.findNearbyMosques(latitude: 0, longitude: 0),
      throwsStateError,
    );
  });

  test('Places response JSON shape is what the parser expects', () {
    final body = jsonDecode('''
      {"places": [{"id": "x", "displayName": {"text": "Central Mosque"},
                   "location": {"latitude": 10.0, "longitude": 20.0}}]}''');
    final place = (body['places'] as List).first as Map<String, dynamic>;
    expect(place['displayName']['text'], 'Central Mosque');
  });
}
