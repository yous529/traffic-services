/// Errors every repository implementation (mock or HTTP) must throw.
class NetworkException implements Exception {
  const NetworkException();
  @override
  String toString() => 'NetworkException';
}

enum ApiErrorCode { server, notFound, conflict, validation, unauthorized, wrongPassword, wrongCode, outsideServiceArea }

class ApiException implements Exception {
  const ApiException(this.code);
  final ApiErrorCode code;
  @override
  String toString() => 'ApiException($code)';
}
