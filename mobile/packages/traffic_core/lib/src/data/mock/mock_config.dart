import 'dart:math';

import '../errors.dart';

enum MockMode { normal, fail, offline }

/// Mutable mock settings: random latency 400–1200 ms and a development switch
/// that forces failures or offline behaviour (spec §0.6).
class MockConfig {
  MockConfig._();

  static int minDelayMs = 400;
  static int maxDelayMs = 1200;
  static MockMode mode = MockMode.normal;

  static final _random = Random();

  static Duration nextDelay() {
    if (maxDelayMs <= 0) return Duration.zero;
    return Duration(milliseconds: minDelayMs + _random.nextInt(max(1, maxDelayMs - minDelayMs)));
  }

  static void throwIfForced() {
    if (mode == MockMode.offline) throw const NetworkException();
    if (mode == MockMode.fail) throw const ApiException(ApiErrorCode.server);
  }
}

/// Wraps every mock call: latency, then the forced failure modes, then the operation.
Future<T> simulate<T>(T Function() operation) async {
  final delay = MockConfig.nextDelay();
  if (delay > Duration.zero) await Future<void>.delayed(delay);
  MockConfig.throwIfForced();
  return operation();
}
