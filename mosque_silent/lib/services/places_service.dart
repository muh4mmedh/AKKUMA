import 'dart:convert';

import 'package:http/http.dart' as http;

import '../models/mosque.dart';

/// Finds mosques near a point with the Google Places API (New) "Nearby Search".
///
/// The API key is passed at build time:
///   flutter run --dart-define=PLACES_API_KEY=your_key
class PlacesService {
  static const String apiKey = String.fromEnvironment('PLACES_API_KEY');

  static bool get hasApiKey => apiKey.isNotEmpty;

  final http.Client _client;

  PlacesService({http.Client? client}) : _client = client ?? http.Client();

  /// Returns up to 20 mosques within [radiusMeters] of the point, nearest first.
  Future<List<Mosque>> findNearbyMosques({
    required double latitude,
    required double longitude,
    double radiusMeters = 5000,
  }) async {
    if (!hasApiKey) {
      throw StateError(
        'No Google Places API key. Run the app with '
        '--dart-define=PLACES_API_KEY=your_key',
      );
    }

    final response = await _client.post(
      Uri.parse('https://places.googleapis.com/v1/places:searchNearby'),
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        // Only ask for the fields we use; this keeps the request in the
        // cheapest billing tier.
        'X-Goog-FieldMask': 'places.id,places.displayName,places.location',
      },
      body: jsonEncode({
        'includedTypes': ['mosque'],
        'maxResultCount': 20,
        'rankPreference': 'DISTANCE',
        'locationRestriction': {
          'circle': {
            'center': {'latitude': latitude, 'longitude': longitude},
            'radius': radiusMeters,
          },
        },
      }),
    );

    if (response.statusCode != 200) {
      throw Exception(
        'Places API error ${response.statusCode}: ${response.body}',
      );
    }

    final data = jsonDecode(response.body) as Map<String, dynamic>;
    final places = (data['places'] as List<dynamic>?) ?? const [];

    return places.map((p) {
      final place = p as Map<String, dynamic>;
      final location = place['location'] as Map<String, dynamic>;
      final displayName = place['displayName'] as Map<String, dynamic>?;
      return Mosque(
        id: place['id'] as String,
        name: (displayName?['text'] as String?) ?? 'Mosque',
        latitude: (location['latitude'] as num).toDouble(),
        longitude: (location['longitude'] as num).toDouble(),
      );
    }).toList();
  }
}
