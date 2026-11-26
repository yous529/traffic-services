/// Single source of "now" for UI and mocks, so tests can move time forward.
class Clock {
  Clock._();

  static Duration _offset = Duration.zero;

  static DateTime now() => DateTime.now().add(_offset);

  static DateTime today() {
    final n = now();
    return DateTime(n.year, n.month, n.day);
  }

  static void advance(Duration by) => _offset += by;

  static void reset() => _offset = Duration.zero;
}
