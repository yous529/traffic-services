import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:traffic_core/traffic_core.dart';

/// Composition root. Every provider here is overridden in `bootstrap` (real device
/// services) and in tests (in-memory fakes). Screens never construct repositories.

final mockBackendProvider = Provider<MockBackend>((ref) => MockBackend());

/// `mock` (default) or `http`: `--dart-define=DATA_SOURCE=http --dart-define=API_URL=http://10.0.2.2:4000`.
const dataSourceName = String.fromEnvironment('DATA_SOURCE', defaultValue: 'mock');
const apiUrl = String.fromEnvironment('API_URL', defaultValue: 'http://localhost:4000');

/// True when the app talks to the real API (mock-only dev tools are hidden).
final useHttpProvider = Provider<bool>((ref) => dataSourceName == 'http');

/// Where API tokens are kept (shared preferences on the device).
final tokenStoreProvider = Provider<KeyValueStore>((ref) => InMemoryKeyValueStore());

/// The data layer: the in-memory mock, or the REST API — no screen changes either way.
final repositoriesProvider = Provider<Repositories>((ref) => ref.watch(useHttpProvider)
    ? createHttpRepositories(baseUrl: apiUrl, store: ref.watch(tokenStoreProvider))
    : createMockRepositories(ref.watch(mockBackendProvider)));

final offlineLicenseStoreProvider = Provider<OfflineLicenseStore>((ref) => KeyValueOfflineLicenseStore(InMemoryKeyValueStore()));
final filePickerProvider = Provider<FilePickerService>((ref) => throw UnimplementedError('override in bootstrap'));
final locationServiceProvider = Provider<LocationService>((ref) => throw UnimplementedError('override in bootstrap'));
final brightnessServiceProvider = Provider<BrightnessService>((ref) => throw UnimplementedError('override in bootstrap'));
final dialerServiceProvider = Provider<DialerService>((ref) => throw UnimplementedError('override in bootstrap'));
final mapsLauncherProvider = Provider<MapsLauncherService>((ref) => throw UnimplementedError('override in bootstrap'));

/// Whether map tiles are fetched from OpenStreetMap (disabled in tests).
final mapTilesEnabledProvider = Provider<bool>((ref) => true);

/// Signed-in session (null when signed out).
class SessionController extends AsyncNotifier<Session?> {
  @override
  Future<Session?> build() => ref.read(repositoriesProvider).auth.currentSession();

  /// Called after a successful login: stores the session and saves the citizen's
  /// licences on the device so they can be displayed later without login/internet.
  Future<void> signedIn(Session session) async {
    state = AsyncData(session);
    try {
      final licenses = await ref.read(repositoriesProvider).documents.myLicenses();
      await ref.read(offlineLicenseStoreProvider).save(licenses);
    } catch (_) {
      // Offline copy is best-effort; the next login refreshes it.
    }
  }

  Future<void> logout() async {
    try {
      await ref.read(repositoriesProvider).auth.logout();
    } finally {
      state = const AsyncData(null);
    }
  }
}

final sessionProvider = AsyncNotifierProvider<SessionController, Session?>(SessionController.new);

final settingsProvider = FutureProvider<AppSettings>((ref) => ref.watch(repositoriesProvider).settings.get());
