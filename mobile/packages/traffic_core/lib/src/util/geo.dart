import 'dart:math';

import '../domain/models.dart';

/// Great-circle distance in kilometres (haversine).
double distanceKm(GeoPoint a, GeoPoint b) {
  double rad(double d) => d * pi / 180;
  final dLat = rad(b.lat - a.lat);
  final dLng = rad(b.lng - a.lng);
  final h = pow(sin(dLat / 2), 2) + cos(rad(a.lat)) * cos(rad(b.lat)) * pow(sin(dLng / 2), 2);
  return 6371 * 2 * atan2(sqrt(h), sqrt(1 - h));
}

/// The system covers the city of Tripoli only (same box as the API).
bool insideTripoli(GeoPoint p) => p.lat >= 32.62 && p.lat <= 32.98 && p.lng >= 12.95 && p.lng <= 13.45;
