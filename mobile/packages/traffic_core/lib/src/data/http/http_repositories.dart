import 'dart:async';
import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import '../../domain/enums.dart';
import '../../domain/models.dart';
import '../../domain/police_models.dart';
import '../device_services.dart';
import '../errors.dart';
import '../repositories.dart';

/// REST implementation of [Repositories] against the traffic API (backend/,
/// routes `/api/v1/citizen`, `/api/v1/officer` and the public `/api/v1`).
/// Selected with `--dart-define=DATA_SOURCE=http --dart-define=API_URL=...`.
Repositories createHttpRepositories({required String baseUrl, required KeyValueStore store, http.Client? client}) {
  final api = HttpApi(baseUrl: baseUrl, store: store, client: client ?? http.Client());
  return Repositories(
    auth: HttpAuthRepository(api),
    officerAuth: HttpOfficerAuthRepository(api),
    users: HttpUserRepository(api),
    licenseRequests: HttpLicenseRequestRepository(api),
    exams: HttpExamRepository(api),
    documents: HttpDocumentRepository(api),
    violations: HttpViolationRepository(api),
    incidents: HttpIncidentRepository(api),
    laws: HttpLawRepository(api),
    notifications: HttpNotificationRepository(api),
    settings: HttpSettingsRepository(api),
  );
}

/// Error body of the API: `{code, message, details?, fields?}`.
class ApiFailure implements Exception {
  const ApiFailure(this.status, this.code, this.details);
  final int status;
  final String code;
  final Map<String, Object?> details;

  ApiException toException() => ApiException(details['reason'] == 'OUTSIDE_SERVICE_AREA'
      ? ApiErrorCode.outsideServiceArea
      : switch (code) {
        'VALIDATION' => ApiErrorCode.validation,
        'UNAUTHORIZED' => ApiErrorCode.unauthorized,
        'NOT_FOUND' => ApiErrorCode.notFound,
        'CONFLICT' || 'PHONE_REQUIRED' => ApiErrorCode.conflict,
        'WRONG_PASSWORD' || 'INVALID_CREDENTIALS' => ApiErrorCode.wrongPassword,
        'WRONG_CODE' => ApiErrorCode.wrongCode,
        _ => ApiErrorCode.server,
      });
}

/// Which token a call carries: the citizen and the officer app sign in separately.
enum Principal { none, citizen, officer }

class HttpApi {
  /// An empty [baseUrl] means "same origin as the page" (web build served by the API itself).
  HttpApi({required String baseUrl, required this.store, required this.client})
      : base = (baseUrl.isEmpty ? Uri.base.origin : baseUrl).replaceAll(RegExp(r'/$'), '');

  final String base;
  final KeyValueStore store;
  final http.Client client;
  static const timeout = Duration(seconds: 20);
  static const _keys = {Principal.citizen: 'api_token_citizen', Principal.officer: 'api_token_officer'};

  Future<String?> token(Principal p) async => p == Principal.none ? null : store.getString(_keys[p]!);
  Future<void> setToken(Principal p, String? value) => store.setString(_keys[p]!, value ?? '');

  Uri uri(String path, [Map<String, String>? query]) => Uri.parse('$base/api/v1$path').replace(queryParameters: query);

  Future<Map<String, String>> _headers(Principal p, {bool json = false, Map<String, String>? extra}) async {
    final t = await token(p);
    return {
      if (json) 'content-type': 'application/json',
      if (t != null && t.isNotEmpty) 'authorization': 'Bearer $t',
      ...?extra,
    };
  }

  Future<http.Response> _guard(Future<http.Response> Function() send) async {
    try {
      return await send().timeout(timeout);
    } on TimeoutException {
      throw const NetworkException();
    } on http.ClientException {
      throw const NetworkException();
    } catch (e) {
      // SocketException / HandshakeException (dart:io) without importing dart:io (web build).
      final name = e.runtimeType.toString();
      if (name.contains('Socket') || name.contains('Handshake')) throw const NetworkException();
      rethrow;
    }
  }

  Object? _decode(http.Response res) {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      return res.body.isEmpty ? null : jsonDecode(utf8.decode(res.bodyBytes));
    }
    Map<String, Object?> body = const {};
    try {
      body = (jsonDecode(utf8.decode(res.bodyBytes)) as Map).cast<String, Object?>();
    } catch (_) {}
    final details = (body['details'] as Map?)?.cast<String, Object?>() ?? const <String, Object?>{};
    throw ApiFailure(res.statusCode, body['code'] as String? ?? 'SERVER', details);
  }

  /// Calls the API; failures surface as [ApiFailure] (use [call] for the app's [ApiException]).
  Future<Object?> raw(String method, String path, Principal p, {Object? body, Map<String, String>? query, Map<String, String>? headers}) async {
    final h = await _headers(p, json: body != null, extra: headers);
    final res = await _guard(() => switch (method) {
          'GET' => client.get(uri(path, query), headers: h),
          'PUT' => client.put(uri(path, query), headers: h, body: jsonEncode(body)),
          _ => client.post(uri(path, query), headers: h, body: body == null ? null : jsonEncode(body)),
        });
    return _decode(res);
  }

  Future<Object?> call(String method, String path, Principal p, {Object? body, Map<String, String>? query, Map<String, String>? headers}) async {
    try {
      return await raw(method, path, p, body: body, query: query, headers: headers);
    } on ApiFailure catch (f) {
      throw f.toException();
    }
  }

  Future<Map<String, Object?>> getMap(String path, Principal p, {Map<String, String>? query}) async =>
      ((await call('GET', path, p, query: query)) as Map).cast<String, Object?>();

  Future<List<Map<String, Object?>>> getList(String path, Principal p, {Map<String, String>? query}) async =>
      ((await call('GET', path, p, query: query)) as List).map((e) => (e as Map).cast<String, Object?>()).toList();

  /// Multipart upload; returns the decoded JSON or throws [ApiFailure].
  Future<Map<String, Object?>> upload(String path, Principal p, PickedFile file, Map<String, String> query) async {
    final req = http.MultipartRequest('POST', uri(path, query))
      ..headers.addAll(await _headers(p))
      ..files.add(http.MultipartFile.fromBytes('file', file.bytes, filename: file.name));
    final res = await _guard(() async => http.Response.fromStream(await client.send(req)));
    return (_decode(res) as Map).cast<String, Object?>();
  }

  /// Downloads a signed file URL (no token needed).
  Future<Uint8List> bytes(String url) async {
    try {
      final res = await _guard(() => client.get(Uri.parse(url)));
      return res.statusCode == 200 ? res.bodyBytes : Uint8List(0);
    } on NetworkException {
      return Uint8List(0);
    }
  }
}

/* ------------------------------------------------------------------ parsing */

Map<String, Object?> _m(Object? v) => (v as Map).cast<String, Object?>();
DateTime _dt(Object? v) => DateTime.parse(v! as String).toLocal();
DateTime? _dtOpt(Object? v) => v == null ? null : DateTime.parse(v as String).toLocal();

/// `YYYY-MM-DD` → local midnight (matches the mock's date-only values).
DateTime _date(Object? v) => DateTime.parse(v! as String);
DateTime? _dateOpt(Object? v) => v == null ? null : DateTime.parse(v as String);
String _isoDate(DateTime d) => '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
double _num(Object? v) => (v! as num).toDouble();

PersonName _name(Object? v) => PersonName.fromJson(_m(v));

CitizenProfile _profile(Map<String, Object?> j) => CitizenProfile(
      id: j['id']! as String,
      name: _name(j['name']),
      nationalId: j['nationalId']! as String,
      gender: j['gender'] == 'FEMALE' ? Gender.female : Gender.male,
      phone: j['phone']! as String,
      birthDate: _date(j['birthDate']),
      city: j['city']! as String,
      accountStatus: AccountStatus.fromWire(j['accountStatus']! as String),
    );

ExamBooking _booking(Object? v) {
  final j = _m(v);
  return ExamBooking(
    type: ExamType.fromWire(j['type']! as String),
    dateTime: _dt(j['dateTime']),
    center: j['center']! as String,
    result: j['result'] == null ? null : ExamResult.fromWire(j['result']! as String),
  );
}

LicenseRequest _request(Map<String, Object?> j) => LicenseRequest(
      id: j['id']! as String,
      requestNo: j['requestNo']! as String,
      type: RequestType.fromWire(j['type']! as String),
      category: LicenseCategory.fromWire(j['category']! as String),
      status: RequestStatus.fromWire(j['status']! as String),
      createdAt: _dt(j['createdAt']),
      history: [
        for (final h in (j['history']! as List).map(_m)) StatusEntry(RequestStatus.fromWire(h['status']! as String), _dt(h['at'])),
      ],
      passportName: _name(j['passportName']),
      contactPhone: j['contactPhone']! as String,
      documents: [
        for (final d in (j['documents']! as List).map(_m))
          RequestDocument(
            type: FileType.fromWire(d['type']! as String),
            // Bytes are not downloaded for the request view; the file name is shown.
            file: UploadedFile(id: _m(d['file'])['id']! as String, fileName: _m(d['file'])['fileName']! as String, bytes: Uint8List(0)),
            issueDate: _dateOpt(d['issueDate']),
            certificateNumber: d['certificateNumber'] as String?,
          ),
      ],
      rejectionReason: j['rejectionReason'] as String?,
      scheduledIssueDate: _dateOpt(j['scheduledIssueDate']),
      eyeExam: j['eyeExam'] == null ? null : _booking(j['eyeExam']),
      drivingExam: j['drivingExam'] == null ? null : _booking(j['drivingExam']),
      retryAvailableFrom: _dateOpt(j['retryAvailableFrom']),
      paperLicenseNumber: j['paperLicenseNumber'] as String?,
      renewedLicenseNo: j['renewedLicenseNo'] as String?,
      awaitingExamType: j['awaitingExamType'] == null ? null : ExamType.fromWire(j['awaitingExamType']! as String),
      canPostponeExam: j['canPostponeExam'] as bool? ?? false,
    );

ProfileCorrection _correction(Map<String, Object?> j) {
  final requested = _m(j['requested']);
  return ProfileCorrection(
    id: j['id']! as String,
    status: CorrectionStatus.fromWire(j['status']! as String),
    reason: j['reason']! as String,
    createdAt: _dt(j['createdAt']),
    name: requested['name'] == null ? null : _name(requested['name']),
    nationalId: requested['nationalId'] as String?,
    birthDate: _dateOpt(requested['birthDate']),
    rejectionReason: j['rejectionReason'] as String?,
  );
}

LicenseDocument _license(Map<String, Object?> j) => LicenseDocument(
      id: j['id']! as String,
      licenseNo: j['licenseNo']! as String,
      category: LicenseCategory.fromWire(j['category']! as String),
      holderName: _name(j['holderName']),
      nationalId: j['nationalId']! as String,
      issueDate: _date(j['issueDate']),
      expiryDate: _date(j['expiryDate']),
      status: DocumentStatus.fromWire(j['status']! as String),
      qrPayload: j['qrPayload']! as String,
    );

Violation _violation(Map<String, Object?> j) => Violation(
      id: j['id']! as String,
      violationNo: j['violationNo']! as String,
      articleId: j['articleId']! as String,
      articleNumber: j['articleNumber']! as int,
      articleTitle: j['articleTitle']! as String,
      at: _dt(j['at']),
      location: j['location']! as String,
      amount: _num(j['amount']),
      status: ViolationStatus.fromWire(j['status']! as String),
      receiptNo: j['receiptNo'] as String?,
    );

PaymentReceipt _receipt(Map<String, Object?> j) =>
    PaymentReceipt(receiptNo: j['receiptNo']! as String, violationNo: j['violationNo']! as String, amount: _num(j['amount']), paidAt: _dt(j['paidAt']));

LawArticle _law(Map<String, Object?> j) => LawArticle(
      id: j['id']! as String,
      number: j['number']! as int,
      topic: j['topic']! as String,
      title: j['title']! as String,
      text: j['text']! as String,
      fine: _num(j['fine']),
    );

AppNotification _notification(Map<String, Object?> j) => AppNotification(
      id: j['id']! as String,
      title: j['title']! as String,
      body: j['body']! as String,
      at: _dt(j['at']),
      read: j['read']! as bool,
      route: j['route']! as String,
    );

GeoPoint _point(Object? v) => GeoPoint(_num(_m(v)['lat']), _num(_m(v)['lng']));

OfficerProfile _officer(Map<String, Object?> j) => OfficerProfile(
      id: j['id']! as String,
      fullName: j['fullName']! as String,
      employeeNo: j['employeeNo']! as String,
      unitName: j['unitName']! as String,
      unitLocation: _point(j['unitLocation']),
    );

IncomingIncident _incident(Map<String, Object?> j, List<Uint8List> photos) => IncomingIncident(
      id: j['id']! as String,
      incidentNo: j['incidentNo']! as String,
      description: j['description']! as String,
      hasInjuries: j['hasInjuries']! as bool,
      location: _point(j['location']),
      locationLabel: j['locationLabel']! as String,
      status: IncidentStatus.fromWire(j['status']! as String),
      reportedAt: _dt(j['reportedAt']),
      reporterName: j['reporterName']! as String,
      reporterPhone: j['reporterPhone']! as String,
      photos: photos,
      distanceKm: _num(j['distanceKm']),
      assignedUnit: j['assignedUnit'] as String?,
      closeNote: j['closeNote'] as String?,
    );

/* -------------------------------------------------------------- citizen auth */

class HttpAuthRepository implements AuthRepository {
  HttpAuthRepository(this.api);
  final HttpApi api;

  @override
  Future<LoginOutcome> login(String identifier, String password, {String? phone}) async {
    try {
      final j = _m(await api.raw('POST', '/citizen/auth/login', Principal.none, body: {
        'identifier': identifier,
        'password': password,
        if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
      }));
      final token = j['token']! as String;
      await api.setToken(Principal.citizen, token);
      return LoginSuccess(Session(token: token, profile: _profile(_m(j['profile']))));
    } on ApiFailure catch (f) {
      return switch (f.code) {
        'ACCOUNT_PENDING' => LoginPending(f.details['requestNo'] as String? ?? ''),
        'ACCOUNT_REJECTED' => LoginRejected(f.details['reason'] as String? ?? ''),
        'ACCOUNT_SUSPENDED' => LoginSuspended(reason: f.details['reason'] as String?),
        'PHONE_REQUIRED' => const LoginNeedsPhone(),
        'INVALID_CREDENTIALS' => LoginInvalid((f.details['attemptsLeft'] as num?)?.toInt() ?? 0),
        'LOCKED' => LoginLocked(_dtOpt(f.details['until']) ?? DateTime.now().add(const Duration(minutes: 5))),
        'RATE_LIMITED' => LoginLocked(DateTime.now().add(const Duration(minutes: 1))),
        _ => throw f.toException(),
      };
    }
  }

  @override
  Future<String> register(RegistrationInput input) async {
    final j = _m(await api.call('POST', '/citizen/auth/register', Principal.none, body: {
      'name': input.name.toJson(),
      'nationalId': input.nationalId,
      'phone': input.phone,
      'birthDate': _isoDate(input.birthDate),
      'city': input.city,
      'password': input.password,
    }));
    return j['requestNo']! as String;
  }

  @override
  Future<void> requestPasswordOtp(String phone) => api.call('POST', '/citizen/auth/password/otp', Principal.none, body: {'phone': phone.trim()});

  @override
  Future<String> verifyOtp(String phone, String code) async =>
      _m(await api.call('POST', '/citizen/auth/password/verify', Principal.none, body: {'phone': phone.trim(), 'code': code.trim()}))['resetToken']!
          as String;

  @override
  Future<void> resetPassword(String resetToken, String newPassword) =>
      api.call('POST', '/citizen/auth/password/reset', Principal.none, body: {'resetToken': resetToken, 'newPassword': newPassword});

  @override
  Future<Session?> currentSession() async {
    final token = await api.token(Principal.citizen);
    if (token == null || token.isEmpty) return null;
    try {
      return Session(token: token, profile: _profile(await api.getMap('/citizen/me', Principal.citizen)));
    } on ApiException catch (e) {
      if (e.code == ApiErrorCode.unauthorized) {
        await api.setToken(Principal.citizen, null);
        return null;
      }
      rethrow;
    } on NetworkException {
      // Offline at start-up: keep the token for next time; licences stay viewable offline.
      return null;
    }
  }

  @override
  Future<void> logout() async {
    try {
      await api.call('POST', '/citizen/auth/logout', Principal.citizen);
    } catch (_) {
      // Signing out locally must work offline too.
    } finally {
      await api.setToken(Principal.citizen, null);
    }
  }

  @override
  Future<void> changePassword(String current, String next) async {
    final j = _m(await api.call('POST', '/citizen/me/password', Principal.citizen, body: {'current': current, 'next': next}));
    await api.setToken(Principal.citizen, j['token']! as String);
  }
}

/* -------------------------------------------------------------- officer auth */

class HttpOfficerAuthRepository implements OfficerAuthRepository {
  HttpOfficerAuthRepository(this.api);
  final HttpApi api;

  @override
  Future<OfficerSession> login(String employeeNo, String password) async {
    final j = _m(await api.call('POST', '/officer/auth/login', Principal.none, body: {'employeeNo': employeeNo.trim(), 'password': password}));
    final token = j['token']! as String;
    await api.setToken(Principal.officer, token);
    return OfficerSession(token: token, officer: _officer(_m(j['officer'])));
  }

  @override
  Future<OfficerSession?> currentSession() async {
    final token = await api.token(Principal.officer);
    if (token == null || token.isEmpty) return null;
    try {
      return OfficerSession(token: token, officer: _officer(await api.getMap('/officer/me', Principal.officer)));
    } on ApiException catch (e) {
      if (e.code == ApiErrorCode.unauthorized) {
        await api.setToken(Principal.officer, null);
        return null;
      }
      rethrow;
    }
  }

  @override
  Future<void> logout() async {
    try {
      await api.call('POST', '/officer/auth/logout', Principal.officer);
    } catch (_) {
    } finally {
      await api.setToken(Principal.officer, null);
    }
  }
}

/* ------------------------------------------------------------------ citizen */

class HttpUserRepository implements UserRepository {
  HttpUserRepository(this.api);
  final HttpApi api;

  NotificationPrefs _prefs(Map<String, Object?> j) =>
      NotificationPrefs(requests: j['requests']! as bool, exams: j['exams']! as bool, violations: j['violations']! as bool);

  @override
  Future<CitizenProfile> profile() async => _profile(await api.getMap('/citizen/me', Principal.citizen));

  @override
  Future<NotificationPrefs> notificationPrefs() async => _prefs(await api.getMap('/citizen/me/notification-prefs', Principal.citizen));

  @override
  Future<NotificationPrefs> updateNotificationPrefs(NotificationPrefs prefs) async => _prefs(_m(await api.call(
        'PUT',
        '/citizen/me/notification-prefs',
        Principal.citizen,
        body: {'requests': prefs.requests, 'exams': prefs.exams, 'violations': prefs.violations},
      )));

  @override
  Future<void> requestPhoneChange(String newPhone, String password) =>
      api.call('POST', '/citizen/me/phone/request', Principal.citizen, body: {'newPhone': newPhone.trim(), 'password': password});

  @override
  Future<CitizenProfile> confirmPhoneChange(String newPhone, String code) async =>
      _profile(_m(await api.call('POST', '/citizen/me/phone/confirm', Principal.citizen, body: {'newPhone': newPhone.trim(), 'code': code.trim()})));

  @override
  Future<List<ProfileCorrection>> myCorrections() async => (await api.getList('/citizen/me/corrections', Principal.citizen)).map(_correction).toList();

  @override
  Future<ProfileCorrection> requestCorrection(CorrectionInput input) async => _correction(_m(await api.call('POST', '/citizen/me/corrections', Principal.citizen, body: {
        if (input.name != null) 'name': input.name!.toJson(),
        if (input.nationalId != null) 'nationalId': input.nationalId,
        if (input.birthDate != null) 'birthDate': _isoDate(input.birthDate!),
        'reason': input.reason.trim(),
      })));
}

Map<String, Object?> _draft(LicenseRequestDraft d) => {
      'type': d.type.wire,
      'category': d.category.wire,
      'passportName': d.passportName.toJson(),
      'contactPhone': d.contactPhone,
      'documents': [
        for (final doc in d.documents)
          {
            'type': doc.type.wire,
            'uploadId': doc.file.id,
            if (doc.issueDate != null) 'issueDate': _isoDate(doc.issueDate!),
            if (doc.certificateNumber != null && doc.certificateNumber!.trim().isNotEmpty) 'certificateNumber': doc.certificateNumber!.trim(),
          },
      ],
      if (d.renewedLicenseNo != null) 'renewedLicenseNo': d.renewedLicenseNo,
      if (d.paperLicenseNumber != null) 'paperLicenseNumber': d.paperLicenseNumber,
    };

class HttpLicenseRequestRepository implements LicenseRequestRepository {
  HttpLicenseRequestRepository(this.api);
  final HttpApi api;

  @override
  Future<List<LicenseRequest>> myRequests() async => (await api.getList('/citizen/requests', Principal.citizen)).map(_request).toList();

  @override
  Future<LicenseRequest> get(String id) async => _request(await api.getMap('/citizen/requests/${Uri.encodeComponent(id)}', Principal.citizen));

  @override
  Future<LicenseRequest> submit(LicenseRequestDraft draft) async =>
      _request(_m(await api.call('POST', '/citizen/requests', Principal.citizen, body: _draft(draft))));

  @override
  Future<LicenseRequest> resubmit(String id, LicenseRequestDraft draft) async =>
      _request(_m(await api.call('PUT', '/citizen/requests/${Uri.encodeComponent(id)}', Principal.citizen, body: _draft(draft))));

  @override
  Future<LicenseRequest> postponeExam(String id) async =>
      _request(_m(await api.call('POST', '/citizen/requests/${Uri.encodeComponent(id)}/postpone-exam', Principal.citizen)));
}

class HttpExamRepository implements ExamRepository {
  HttpExamRepository(this.api);
  final HttpApi api;

  @override
  Future<List<ExamBooking>> myResults() async => (await api.getList('/citizen/exams/results', Principal.citizen)).map(_booking).toList();
}

class HttpDocumentRepository implements DocumentRepository {
  HttpDocumentRepository(this.api);
  final HttpApi api;
  static const maxBytes = 5 * 1024 * 1024;

  @override
  Stream<UploadEvent> upload(FileType type, PickedFile file) async* {
    // Same checks as the server, before spending the user's data on a doomed upload.
    if (file.bytes.length > maxBytes) {
      yield const UploadRejected('too_large');
      return;
    }
    if (!(file.mimeType.startsWith('image/') || file.mimeType == 'application/pdf')) {
      yield const UploadRejected('bad_type');
      return;
    }
    yield const UploadProgress(0.1);
    try {
      final j = await api.upload('/citizen/uploads', Principal.citizen, file, {'purpose': 'REQUEST_DOCUMENT'});
      yield const UploadProgress(1);
      yield UploadDone(UploadedFile(id: j['id']! as String, fileName: j['fileName']! as String, bytes: file.bytes));
    } on ApiFailure catch (f) {
      if (f.code == 'FILE_TOO_LARGE') {
        yield const UploadRejected('too_large');
      } else if (f.code == 'BAD_FILE_TYPE') {
        yield const UploadRejected('bad_type');
      } else {
        throw f.toException();
      }
    }
  }

  @override
  Future<List<LicenseDocument>> myLicenses() async => (await api.getList('/citizen/licenses', Principal.citizen)).map(_license).toList();

  LookupResult _lookup(Map<String, Object?> j) => switch (j['result']) {
        'FOUND' => LookupFound(license: _license(_m(j['license'])), unpaidViolations: (j['unpaidViolations']! as num).toInt()),
        'INVALID_CODE' => const LookupInvalidCode(),
        _ => const LookupNotFound(),
      };

  @override
  Future<LookupResult> lookupByQr(String payload) async =>
      _lookup(_m(await api.call('POST', '/officer/lookup/qr', Principal.officer, body: {'payload': payload})));

  @override
  Future<LookupResult> lookupByNumber(String query) async => _lookup(await api.getMap('/officer/lookup', Principal.officer, query: {'query': query.trim()}));
}

class HttpViolationRepository implements ViolationRepository {
  HttpViolationRepository(this.api);
  final HttpApi api;
  final _random = Random.secure();

  /// One key per payment attempt; a retry after a lost response reuses it (no double charge).
  final Map<String, String> _payKeys = {};

  @override
  Future<List<Violation>> myViolations() async => (await api.getList('/citizen/violations', Principal.citizen)).map(_violation).toList();

  @override
  Future<Violation> get(String id) async => _violation(await api.getMap('/citizen/violations/${Uri.encodeComponent(id)}', Principal.citizen));

  @override
  Future<PaymentReceipt> pay(String id) async {
    final key = _payKeys.putIfAbsent(id, () => List.generate(24, (_) => _random.nextInt(16).toRadixString(16)).join());
    final receipt = _receipt(_m(await api.call('POST', '/citizen/violations/${Uri.encodeComponent(id)}/pay', Principal.citizen, headers: {'idempotency-key': key})));
    _payKeys.remove(id);
    return receipt;
  }

  @override
  Future<List<PaymentReceipt>> receipts() async => (await api.getList('/citizen/receipts', Principal.citizen)).map(_receipt).toList();

  @override
  Future<Violation> record(ViolationInput input) async => _violation(_m(await api.call('POST', '/officer/violations', Principal.officer, body: {
        'holderName': input.holderName.toJson(),
        'nationalId': input.nationalId,
        if (input.licenseNo != null && input.licenseNo!.isNotEmpty) 'licenseNo': input.licenseNo,
        if (input.plateNo != null && input.plateNo!.isNotEmpty) 'plateNo': input.plateNo,
        'articleId': input.articleId,
        'lat': input.location.lat,
        'lng': input.location.lng,
        'notes': input.notes,
      })));

  @override
  Future<DailySummary> officerSummary() async {
    final j = await api.getMap('/officer/summary/today', Principal.officer);
    return DailySummary(violationsRecorded: (j['violationsRecorded']! as num).toInt(), incidentsHandled: (j['incidentsHandled']! as num).toInt());
  }
}

class HttpIncidentRepository implements IncidentRepository {
  HttpIncidentRepository(this.api);
  final HttpApi api;

  @override
  Future<String> report(IncidentReport report) async {
    final ids = <String>[];
    for (final photo in report.photos) {
      try {
        ids.add((await api.upload('/citizen/uploads', Principal.citizen, photo, {'purpose': 'INCIDENT_PHOTO'}))['id']! as String);
      } on ApiFailure catch (f) {
        throw f.toException();
      }
    }
    final j = _m(await api.call('POST', '/citizen/incidents', Principal.citizen, body: {
      'lat': report.location.lat,
      'lng': report.location.lng,
      'description': report.description.trim(),
      'hasInjuries': report.hasInjuries,
      'photoIds': ids,
    }));
    return j['incidentNo']! as String;
  }

  /// List view: photo placeholders only (count kept); details download the bytes.
  List<Uint8List> _placeholders(Map<String, Object?> j) => [for (final _ in (j['photoUrls']! as List)) Uint8List(0)];

  Future<IncomingIncident> _withPhotos(Map<String, Object?> j) async {
    final urls = (j['photoUrls']! as List).cast<String>();
    return _incident(j, await Future.wait(urls.map(api.bytes)));
  }

  @override
  Future<List<IncomingIncident>> incoming() async =>
      (await api.getList('/officer/incidents', Principal.officer)).map((j) => _incident(j, _placeholders(j))).toList();

  @override
  Future<IncomingIncident> getIncoming(String id) async => _withPhotos(await api.getMap('/officer/incidents/${Uri.encodeComponent(id)}', Principal.officer));

  @override
  Future<IncomingIncident> startProcessing(String id) async =>
      _withPhotos(_m(await api.call('POST', '/officer/incidents/${Uri.encodeComponent(id)}/start', Principal.officer)));

  @override
  Future<IncomingIncident> close(String id, String note) async =>
      _withPhotos(_m(await api.call('POST', '/officer/incidents/${Uri.encodeComponent(id)}/close', Principal.officer, body: {'note': note.trim()})));
}

class HttpLawRepository implements LawRepository {
  HttpLawRepository(this.api);
  final HttpApi api;

  @override
  Future<List<LawArticle>> articles({String query = '', String? topic}) async => (await api.getList('/laws', Principal.none, query: {
        if (query.trim().isNotEmpty) 'query': query.trim(),
        'topic': ?topic,
      }))
          .map(_law)
          .toList();

  @override
  Future<LawArticle> get(String id) async => _law(await api.getMap('/laws/${Uri.encodeComponent(id)}', Principal.none));

  @override
  Future<List<String>> topics() async => ((await api.call('GET', '/laws/topics', Principal.none)) as List).cast<String>();
}

class HttpNotificationRepository implements NotificationRepository {
  HttpNotificationRepository(this.api);
  final HttpApi api;

  @override
  Future<List<AppNotification>> list() async => (await api.getList('/citizen/notifications', Principal.citizen)).map(_notification).toList();

  @override
  Future<void> markRead(String id) => api.call('POST', '/citizen/notifications/${Uri.encodeComponent(id)}/read', Principal.citizen);
}

class HttpSettingsRepository implements SettingsRepository {
  HttpSettingsRepository(this.api);
  final HttpApi api;

  @override
  Future<AppSettings> get() async {
    final j = await api.getMap('/settings', Principal.none);
    int i(String k) => (j[k]! as num).toInt();
    return AppSettings(
      emergencyNumber: j['emergencyNumber']! as String,
      contactNumber: j['contactNumber']! as String,
      minAgeA: i('minAgeA'),
      minAgeB: i('minAgeB'),
      licenseValidityYears: i('licenseValidityYears'),
      birthCertValidityDays: i('birthCertValidityDays'),
      criminalCertValidityDays: i('criminalCertValidityDays'),
      retestWaitDays: i('retestWaitDays'),
    );
  }
}
