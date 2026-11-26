import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart' show ImagePicker, ImageSource;
import 'package:screen_brightness/screen_brightness.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:traffic_core/traffic_core.dart';
import 'package:url_launcher/url_launcher.dart';

/// Real device-service implementations used by `bootstrap`.

class SharedPrefsKeyValueStore implements KeyValueStore {
  SharedPrefsKeyValueStore(this._prefs);
  final SharedPreferences _prefs;

  @override
  Future<String?> getString(String key) async => _prefs.getString(key);

  @override
  Future<void> setString(String key, String value) => _prefs.setString(key, value);
}

class ImagePickerService implements FilePickerService {
  final _picker = ImagePicker();

  @override
  Future<PickedFile?> pick({bool camera = false}) async {
    // The browser has no camera source: fall back to the file chooser.
    final source = camera && !kIsWeb ? ImageSource.camera : ImageSource.gallery;
    final file = await _picker.pickImage(source: source, maxWidth: 2000, imageQuality: 85);
    if (file == null) return null;
    final bytes = await file.readAsBytes();
    final name = file.name;
    final lower = name.toLowerCase();
    final mime = file.mimeType ??
        (lower.endsWith('.png') ? 'image/png' : lower.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
    return PickedFile(name: name, bytes: bytes, mimeType: mime);
  }
}

class GeolocatorLocationService implements LocationService {
  @override
  Future<GeoPoint?> current() async {
    try {
      if (!await Geolocator.isLocationServiceEnabled()) return null;
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) permission = await Geolocator.requestPermission();
      if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) return null;
      final p = await Geolocator.getCurrentPosition();
      return GeoPoint(p.latitude, p.longitude);
    } catch (_) {
      return null;
    }
  }
}

class ScreenBrightnessService implements BrightnessService {
  @override
  Future<void> raise() async {
    if (kIsWeb) return;
    try {
      await ScreenBrightness.instance.setApplicationScreenBrightness(1);
    } catch (_) {/* unsupported device */}
  }

  @override
  Future<void> restore() async {
    if (kIsWeb) return;
    try {
      await ScreenBrightness.instance.resetApplicationScreenBrightness();
    } catch (_) {/* unsupported device */}
  }
}

class UrlLauncherDialer implements DialerService {
  @override
  Future<void> call(String number) async {
    await launchUrl(Uri(scheme: 'tel', path: number));
  }
}

class UrlMapsLauncher implements MapsLauncherService {
  @override
  Future<void> open(GeoPoint point, {String? label}) async {
    // geo: opens the installed maps app on Android; the web falls back to OpenStreetMap.
    final uri = kIsWeb
        ? Uri.parse('https://www.openstreetmap.org/?mlat=${point.lat}&mlon=${point.lng}#map=17/${point.lat}/${point.lng}')
        : Uri.parse('geo:${point.lat},${point.lng}?q=${point.lat},${point.lng}');
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }
}
