import 'dart:convert';

import '../domain/models.dart';

/// Device capabilities behind interfaces, so tests and the mock mode can replace them.

/// Licences saved on the device for offline display without login (spec §1.1).
abstract interface class OfflineLicenseStore {
  Future<List<LicenseDocument>> read();
  Future<void> save(List<LicenseDocument> licenses);
}

/// Key-value persistence used by [KeyValueOfflineLicenseStore].
abstract interface class KeyValueStore {
  Future<String?> getString(String key);
  Future<void> setString(String key, String value);
}

class KeyValueOfflineLicenseStore implements OfflineLicenseStore {
  KeyValueOfflineLicenseStore(this._store);
  final KeyValueStore _store;
  static const _key = 'offline_licenses_v1';

  @override
  Future<List<LicenseDocument>> read() async {
    final raw = await _store.getString(_key);
    if (raw == null || raw.isEmpty) return const [];
    final list = (jsonDecode(raw) as List).cast<Map<String, Object?>>();
    return list.map(LicenseDocument.fromJson).toList();
  }

  @override
  Future<void> save(List<LicenseDocument> licenses) =>
      _store.setString(_key, jsonEncode(licenses.map((l) => l.toJson()).toList()));
}

class InMemoryKeyValueStore implements KeyValueStore {
  final Map<String, String> _data = {};
  @override
  Future<String?> getString(String key) async => _data[key];
  @override
  Future<void> setString(String key, String value) async => _data[key] = value;
}

/// Picks an image/document from the camera or gallery. Returns null when cancelled.
abstract interface class FilePickerService {
  Future<PickedFile?> pick({bool camera = false});
}

/// Current GPS position (null when unavailable / denied).
abstract interface class LocationService {
  Future<GeoPoint?> current();
}

/// Raises screen brightness while a licence is displayed.
abstract interface class BrightnessService {
  Future<void> raise();
  Future<void> restore();
}

/// Opens the phone dialer.
abstract interface class DialerService {
  Future<void> call(String number);
}

/// Opens a location in the device's maps application.
abstract interface class MapsLauncherService {
  Future<void> open(GeoPoint point, {String? label});
}
