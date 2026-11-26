import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:traffic_core/traffic_core.dart';

import 'app/device_services_impl.dart';
import 'app/police_app.dart';
import 'app/providers.dart';
import 'police/scan/qr_scanner.dart';

/// Entry point of the `police` flavour:
///   flutter run --flavor police -t lib/main_police.dart      (Android)
///   flutter run -d edge -t lib/main_police.dart              (web)
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final prefs = await SharedPreferences.getInstance();
  runApp(ProviderScope(
    retry: (_, _) => null,
    overrides: [
      offlineLicenseStoreProvider.overrideWithValue(KeyValueOfflineLicenseStore(SharedPrefsKeyValueStore(prefs))),
      tokenStoreProvider.overrideWithValue(SharedPrefsKeyValueStore(prefs)),
      scanSimulationProvider.overrideWithValue(dataSourceName == 'mock'),
      filePickerProvider.overrideWithValue(ImagePickerService()),
      locationServiceProvider.overrideWithValue(GeolocatorLocationService()),
      brightnessServiceProvider.overrideWithValue(ScreenBrightnessService()),
      dialerServiceProvider.overrideWithValue(UrlLauncherDialer()),
      mapsLauncherProvider.overrideWithValue(UrlMapsLauncher()),
    ],
    child: const PoliceApp(),
  ));
}
