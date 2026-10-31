/// A mosque that the app watches with a geofence.
class Mosque {
  final String id;
  final String name;
  final double latitude;
  final double longitude;

  /// True when the user added this place by hand ("this is my mosque")
  /// instead of it coming from the Google Places search.
  final bool custom;

  const Mosque({
    required this.id,
    required this.name,
    required this.latitude,
    required this.longitude,
    this.custom = false,
  });

  factory Mosque.fromJson(Map<String, dynamic> json) => Mosque(
        id: json['id'] as String,
        name: json['name'] as String,
        latitude: (json['latitude'] as num).toDouble(),
        longitude: (json['longitude'] as num).toDouble(),
        custom: json['custom'] as bool? ?? false,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'latitude': latitude,
        'longitude': longitude,
        'custom': custom,
      };
}
