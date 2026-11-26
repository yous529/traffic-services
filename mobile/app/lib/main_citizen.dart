import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:traffic_core/traffic_core.dart';

import 'app/citizen_app.dart';
import 'app/device_services_impl.dart';
import 'app/providers.dart';

/// Entry point of the `citizen` flavour:
///   flutter run --flavor citizen -t lib/main_citizen.dart      (Android)
///   flutter run -d edge -t lib/main_citizen.dart               (web)
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final prefs = await SharedPreferences.getInstance();
  runApp(ProviderScope(
    retry: (_, _) => null,
    overrides: [
      offlineLicenseStoreProvider.overrideWithValue(KeyValueOfflineLicenseStore(SharedPrefsKeyValueStore(prefs))),
      tokenStoreProvider.overrideWithValue(SharedPrefsKeyValueStore(prefs)),
      devToolsEnabledProvider.overrideWithValue(kDebugMode && dataSourceName == 'mock'),
      filePickerProvider.overrideWithValue(ImagePickerService()),
      locationServiceProvider.overrideWithValue(GeolocatorLocationService()),
      brightnessServiceProvider.overrideWithValue(ScreenBrightnessService()),
      dialerServiceProvider.overrideWithValue(UrlLauncherDialer()),
    ],
    child: const CitizenApp(),
  ));
}
