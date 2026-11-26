import 'dart:convert';
import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:traffic_core/traffic_core.dart';
import 'package:traffic_mobile/app/citizen_app.dart';
import 'package:traffic_mobile/app/police_app.dart';
import 'package:traffic_mobile/app/providers.dart';
import 'package:traffic_mobile/police/scan/qr_scanner.dart';

/// A 1×1 PNG used as the "photo" the fake picker returns.
final Uint8List samplePng = base64Decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');

class FakePicker implements FilePickerService {
  int count = 0;
  @override
  Future<PickedFile?> pick({bool camera = false}) async => PickedFile(name: 'doc_${++count}.png', bytes: samplePng, mimeType: 'image/png');
}

class FakeLocation implements LocationService {
  @override
  Future<GeoPoint?> current() async => const GeoPoint(32.8872, 13.1913);
}

class FakeBrightness implements BrightnessService {
  int raised = 0;
  @override
  Future<void> raise() async => raised++;
  @override
  Future<void> restore() async {}
}

class FakeDialer implements DialerService {
  final calls = <String>[];
  @override
  Future<void> call(String number) async => calls.add(number);
}

class FakeMaps implements MapsLauncherService {
  final opened = <GeoPoint>[];
  @override
  Future<void> open(GeoPoint point, {String? label}) async => opened.add(point);
}

/// Everything a test needs: a fresh mock backend and the fakes, wired into the app.
class TestApp {
  TestApp() : backend = MockBackend();

  final MockBackend backend;
  final store = KeyValueOfflineLicenseStore(InMemoryKeyValueStore());
  final picker = FakePicker();
  final brightness = FakeBrightness();
  final dialer = FakeDialer();
  final maps = FakeMaps();

  List<Override> get overrides => [
        mockBackendProvider.overrideWithValue(backend),
        offlineLicenseStoreProvider.overrideWithValue(store),
        filePickerProvider.overrideWithValue(picker),
        locationServiceProvider.overrideWithValue(FakeLocation()),
        brightnessServiceProvider.overrideWithValue(brightness),
        dialerServiceProvider.overrideWithValue(dialer),
        mapsLauncherProvider.overrideWithValue(maps),
        qrScannerProvider.overrideWithValue(FakeQrScannerFactory()),
        mapTilesEnabledProvider.overrideWithValue(false),
      ];

  Future<void> pump(WidgetTester tester, {bool police = false}) async {
    MockConfig.minDelayMs = 0;
    MockConfig.maxDelayMs = 0;
    MockConfig.mode = MockMode.normal;
    Clock.reset();
    tester.view.physicalSize = const Size(390, 844) * 3;
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(ProviderScope(
      retry: (_, _) => null,
      overrides: overrides,
      child: police ? const PoliceApp() : const CitizenApp(),
    ));
    await tester.pumpAndSettle();
  }
}

/// Scrolls the first scrollable until [finder] is visible, then taps it.
Future<void> tapVisible(WidgetTester tester, Finder finder) async {
  // Lazily built lists only create items near the viewport: scroll until it exists.
  if (finder.evaluate().isEmpty) {
    await tester.scrollUntilVisible(finder, 200, scrollable: find.byType(Scrollable).first);
  }
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
  await tester.pumpAndSettle();
}

Future<void> enterField(WidgetTester tester, String label, String text) async {
  final field = find.widgetWithText(TextFormField, label);
  await tester.ensureVisible(field);
  await tester.enterText(field, text);
  await tester.pump();
}
