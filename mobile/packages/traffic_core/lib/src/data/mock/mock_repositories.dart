import 'dart:async';

import '../../domain/enums.dart';
import '../../domain/models.dart';
import '../../domain/police_models.dart';
import '../../util/geo.dart';
import 'mock_police.dart';
import '../../util/clock.dart';
import '../../util/format.dart';
import '../../util/validation.dart';
import '../errors.dart';
import '../repositories.dart';
import 'mock_backend.dart';
import 'mock_config.dart';

MockAccount _requireSession(MockBackend db) {
  final acc = db.sessionAccount;
  if (acc == null) throw const ApiException(ApiErrorCode.unauthorized);
  return acc;
}

String _normalize(String s) => s.trim().replaceAll(RegExp(r'\s+'), ' ');

class MockAuthRepository implements AuthRepository {
  MockAuthRepository(this.db);
  final MockBackend db;

  @override
  Future<LoginOutcome> login(String identifier, String password, {String? phone}) => simulate(() {
        final now = Clock.now();
        final locked = db.lockedUntil;
        if (locked != null && locked.isAfter(now)) return LoginLocked(locked);

        final id = _normalize(identifier);
        var matches = isLibyanPhone(id)
            ? db.accounts.where((a) => a.phone == id).toList()
            : db.accounts.where((a) => a.name.full == id).toList();
        if (matches.length > 1) {
          if (phone == null || phone.trim().isEmpty) return const LoginNeedsPhone();
          matches = matches.where((a) => a.phone == phone.trim()).toList();
        }
        final acc = matches.length == 1 ? matches.first : null;
        if (acc == null || acc.password != password) {
          db.failedAttempts++;
          if (db.failedAttempts >= MockBackend.maxLoginAttempts) {
            db.failedAttempts = 0;
            db.lockedUntil = now.add(MockBackend.lockDuration);
            return LoginLocked(db.lockedUntil!);
          }
          return LoginInvalid(MockBackend.maxLoginAttempts - db.failedAttempts);
        }
        db.failedAttempts = 0;
        switch (acc.status) {
          case AccountStatus.pending:
            return LoginPending(acc.requestNo);
          case AccountStatus.rejected:
            return LoginRejected(acc.rejectionReason ?? '');
          case AccountStatus.suspended:
            return const LoginSuspended();
          case AccountStatus.active:
            db.sessionAccountId = acc.id;
            return LoginSuccess(Session(token: 'mock-${acc.id}', profile: acc.toProfile()));
        }
      });

  @override
  Future<String> register(RegistrationInput input) => simulate(() {
        final taken = db.accounts.any(
            (a) => a.status != AccountStatus.rejected && (a.nationalId == input.nationalId || a.phone == input.phone));
        if (taken) throw const ApiException(ApiErrorCode.conflict);
        final acc = MockAccount(
          id: 'acc-${db.accounts.length + 1}',
          name: input.name,
          nationalId: input.nationalId,
          phone: input.phone,
          birthDate: input.birthDate,
          city: input.city,
          password: input.password,
          status: AccountStatus.pending,
          requestNo: db.nextNumber(),
        );
        db.accounts.add(acc);
        return acc.requestNo;
      });

  @override
  Future<void> requestPasswordOtp(String phone) => simulate(() {
        if (!db.accounts.any((a) => a.phone == phone.trim())) throw const ApiException(ApiErrorCode.notFound);
      });

  @override
  Future<String> verifyOtp(String phone, String code) => simulate(() {
        if (code.trim() != MockBackend.mockOtp) throw const ApiException(ApiErrorCode.wrongCode);
        final token = 'reset-${phone.trim()}';
        db.otpTokens[token] = phone.trim();
        return token;
      });

  @override
  Future<void> resetPassword(String resetToken, String newPassword) => simulate(() {
        final phone = db.otpTokens.remove(resetToken);
        if (phone == null) throw const ApiException(ApiErrorCode.unauthorized);
        for (final a in db.accounts.where((a) => a.phone == phone)) {
          a.password = newPassword;
        }
      });

  @override
  Future<Session?> currentSession() => simulate(() {
        final acc = db.sessionAccount;
        return acc == null ? null : Session(token: 'mock-${acc.id}', profile: acc.toProfile());
      });

  @override
  Future<void> logout() => simulate(() => db.sessionAccountId = null);

  @override
  Future<void> changePassword(String current, String next) => simulate(() {
        final acc = _requireSession(db);
        if (acc.password != current) throw const ApiException(ApiErrorCode.wrongPassword);
        acc.password = next;
      });
}

MockOfficer _requireOfficer(MockBackend db) {
  final o = db.sessionOfficer;
  if (o == null) throw const ApiException(ApiErrorCode.unauthorized);
  return o;
}

class MockOfficerAuthRepository implements OfficerAuthRepository {
  MockOfficerAuthRepository(this.db);
  final MockBackend db;

  @override
  Future<OfficerSession> login(String employeeNo, String password) => simulate(() {
        final o = db.officers.where((o) => o.employeeNo == employeeNo.trim()).firstOrNull;
        if (o == null || o.password != password) throw const ApiException(ApiErrorCode.wrongPassword);
        db.officerSessionId = o.id;
        return OfficerSession(token: 'mock-${o.id}', officer: o.toProfile());
      });

  @override
  Future<OfficerSession?> currentSession() => simulate(() {
        final o = db.sessionOfficer;
        return o == null ? null : OfficerSession(token: 'mock-${o.id}', officer: o.toProfile());
      });

  @override
  Future<void> logout() => simulate(() => db.officerSessionId = null);
}

class MockUserRepository implements UserRepository {
  MockUserRepository(this.db);
  final MockBackend db;

  @override
  Future<CitizenProfile> profile() => simulate(() => _requireSession(db).toProfile());

  @override
  Future<NotificationPrefs> notificationPrefs() => simulate(() => _requireSession(db).prefs);

  @override
  Future<NotificationPrefs> updateNotificationPrefs(NotificationPrefs prefs) => simulate(() => _requireSession(db).prefs = prefs);

  @override
  Future<void> requestPhoneChange(String newPhone, String password) => simulate(() {
        final acc = _requireSession(db);
        if (acc.password != password) throw const ApiException(ApiErrorCode.wrongPassword);
        if (!isLibyanPhone(newPhone) || newPhone.trim() == acc.phone) throw const ApiException(ApiErrorCode.validation);
        if (db.accounts.any((a) => a.id != acc.id && a.status != AccountStatus.rejected && a.phone == newPhone.trim())) {
          throw const ApiException(ApiErrorCode.conflict);
        }
      });

  @override
  Future<CitizenProfile> confirmPhoneChange(String newPhone, String code) => simulate(() {
        final acc = _requireSession(db);
        if (code.trim() != MockBackend.mockOtp) throw const ApiException(ApiErrorCode.wrongCode);
        acc.phone = newPhone.trim();
        return acc.toProfile();
      });

  @override
  Future<List<ProfileCorrection>> myCorrections() =>
      simulate(() => [...db.corrections[_requireSession(db).id] ?? const <ProfileCorrection>[]]..sort((a, b) => b.createdAt.compareTo(a.createdAt)));

  @override
  Future<ProfileCorrection> requestCorrection(CorrectionInput input) => simulate(() {
        final acc = _requireSession(db);
        final list = db.corrections.putIfAbsent(acc.id, () => []);
        if (list.any((c) => c.status == CorrectionStatus.pending)) throw const ApiException(ApiErrorCode.conflict);
        final nameChanged = input.name != null && input.name!.full != acc.name.full;
        final idChanged = input.nationalId != null && input.nationalId != acc.nationalId;
        final birthChanged = input.birthDate != null && dateOnly(input.birthDate!) != dateOnly(acc.birthDate);
        if (!nameChanged && !idChanged && !birthChanged) throw const ApiException(ApiErrorCode.validation);
        final c = ProfileCorrection(
          id: 'corr-${list.length + 1}',
          status: CorrectionStatus.pending,
          reason: input.reason.trim(),
          createdAt: Clock.now(),
          name: nameChanged ? input.name : null,
          nationalId: idChanged ? input.nationalId : null,
          birthDate: birthChanged ? input.birthDate : null,
        );
        list.add(c);
        return c;
      });
}

class MockLicenseRequestRepository implements LicenseRequestRepository {
  MockLicenseRequestRepository(this.db);
  final MockBackend db;

  List<LicenseRequest> _mine() => db.requests.putIfAbsent(_requireSession(db).id, () => []);

  static const _maxPostponements = 2;

  /// Same rule as the API: a scheduled exam, more than 24 h away, postponed fewer than twice.
  ExamBooking? _postponable(LicenseRequest r) {
    if (r.awaitingExamType != null) return null;
    final booking = switch (r.status) {
      RequestStatus.eyeExamScheduled => r.eyeExam,
      RequestStatus.drivingExamScheduled => r.drivingExam,
      _ => null,
    };
    if (booking == null || booking.result != null) return null;
    if (booking.dateTime.difference(Clock.now()) < const Duration(hours: 24)) return null;
    return (db.postponements['${r.id}:${booking.type.wire}'] ?? 0) < _maxPostponements ? booking : null;
  }

  LicenseRequest _withFlag(LicenseRequest r) => r.withExamState(
        status: r.status,
        history: r.history,
        eyeExam: r.eyeExam,
        drivingExam: r.drivingExam,
        awaitingExamType: r.awaitingExamType,
        canPostponeExam: _postponable(r) != null,
      );

  @override
  Future<List<LicenseRequest>> myRequests() =>
      simulate(() => _mine().map(_withFlag).toList()..sort((a, b) => b.createdAt.compareTo(a.createdAt)));

  @override
  Future<LicenseRequest> get(String id) => simulate(() {
        final r = _mine().where((r) => r.id == id).firstOrNull;
        if (r == null) throw const ApiException(ApiErrorCode.notFound);
        return _withFlag(r);
      });

  @override
  Future<LicenseRequest> postponeExam(String id) => simulate(() {
        final list = _mine();
        final i = list.indexWhere((r) => r.id == id);
        if (i < 0) throw const ApiException(ApiErrorCode.notFound);
        final r = list[i];
        final booking = _postponable(r);
        if (booking == null) throw const ApiException(ApiErrorCode.conflict);
        final key = '${r.id}:${booking.type.wire}';
        db.postponements[key] = (db.postponements[key] ?? 0) + 1;
        final eye = booking.type == ExamType.eye;
        list[i] = r.withExamState(
          status: r.status,
          history: [...r.history, StatusEntry(r.status, Clock.now())],
          eyeExam: eye ? null : r.eyeExam,
          drivingExam: eye ? r.drivingExam : null,
          awaitingExamType: booking.type,
        );
        return list[i];
      });

  void _validate(LicenseRequestDraft d) {
    final required = d.type == RequestType.conversion
        ? const [FileType.paperLicense]
        : const [FileType.idOrPassport, FileType.birthCert, FileType.residenceCert, FileType.personalPhoto, FileType.criminalRecordCert];
    if (!required.every((t) => d.documents.any((doc) => doc.type == t))) throw const ApiException(ApiErrorCode.validation);
  }

  @override
  Future<LicenseRequest> submit(LicenseRequestDraft d) => simulate(() {
        _validate(d);
        final now = Clock.now();
        final r = LicenseRequest(
          id: 'req-${db.nextNumber()}',
          requestNo: db.nextNumber(),
          type: d.type,
          category: d.category,
          status: RequestStatus.underReview,
          createdAt: now,
          history: [StatusEntry(RequestStatus.underReview, now)],
          passportName: d.passportName,
          contactPhone: d.contactPhone,
          documents: d.documents,
          paperLicenseNumber: d.paperLicenseNumber,
          renewedLicenseNo: d.renewedLicenseNo,
        );
        _mine().add(r);
        return r;
      });

  @override
  Future<LicenseRequest> resubmit(String id, LicenseRequestDraft d) => simulate(() {
        _validate(d);
        final list = _mine();
        final i = list.indexWhere((r) => r.id == id);
        if (i < 0) throw const ApiException(ApiErrorCode.notFound);
        final old = list[i];
        if (old.status != RequestStatus.rejected) throw const ApiException(ApiErrorCode.conflict);
        final r = LicenseRequest(
          id: old.id,
          requestNo: old.requestNo,
          type: old.type,
          category: d.category,
          status: RequestStatus.underReview,
          createdAt: old.createdAt,
          history: [...old.history, StatusEntry(RequestStatus.underReview, Clock.now())],
          passportName: d.passportName,
          contactPhone: d.contactPhone,
          documents: d.documents,
          paperLicenseNumber: d.paperLicenseNumber,
          renewedLicenseNo: d.renewedLicenseNo,
        );
        list[i] = r;
        return r;
      });
}

class MockExamRepository implements ExamRepository {
  MockExamRepository(this.db);
  final MockBackend db;

  @override
  Future<List<ExamBooking>> myResults() => simulate(() {
        final acc = _requireSession(db);
        final all = [
          for (final r in db.requests[acc.id] ?? const <LicenseRequest>[]) ...[
            if (r.eyeExam?.result != null) r.eyeExam!,
            if (r.drivingExam?.result != null) r.drivingExam!,
          ],
          ...db.extraResults(acc.id),
        ]..sort((a, b) => b.dateTime.compareTo(a.dateTime));
        return all;
      });
}

class MockDocumentRepository implements DocumentRepository {
  MockDocumentRepository(this.db);
  final MockBackend db;

  static const maxBytes = 5 * 1024 * 1024;

  @override
  Stream<UploadEvent> upload(FileType type, PickedFile file) async* {
    final step = MockConfig.nextDelay() ~/ 4;
    for (final f in const [0.0, 0.25, 0.5, 0.75]) {
      yield UploadProgress(f);
      if (step > Duration.zero) await Future<void>.delayed(step);
      MockConfig.throwIfForced();
    }
    if (file.bytes.length > maxBytes) {
      yield const UploadRejected('too_large');
      return;
    }
    final okType = file.mimeType.startsWith('image/') || file.mimeType == 'application/pdf';
    if (!okType) {
      yield const UploadRejected('bad_type');
      return;
    }
    yield const UploadProgress(1);
    final uploaded = UploadedFile(id: 'up-${db.uploads.length + 1}', fileName: file.name, bytes: file.bytes);
    db.uploads[uploaded.id] = uploaded;
    yield UploadDone(uploaded);
  }

  LookupResult _found(LicenseDocument d) {
    final owner = db.accounts.where((a) => a.nationalId == d.nationalId).firstOrNull;
    final unpaid = owner == null
        ? 0
        : (db.violations[owner.id] ?? const <Violation>[]).where((v) => v.status == ViolationStatus.unpaid).length;
    return LookupFound(license: d, unpaidViolations: unpaid);
  }

  @override
  Future<LookupResult> lookupByQr(String payload) => simulate(() {
        _requireOfficer(db);
        final no = verifyQr(payload);
        if (no == null) return const LookupInvalidCode();
        final d = db.allLicenses.where((l) => l.licenseNo == no).firstOrNull;
        return d == null ? const LookupNotFound() : _found(d);
      });

  @override
  Future<LookupResult> lookupByNumber(String query) => simulate(() {
        _requireOfficer(db);
        final q = query.trim().toUpperCase();
        final matches = db.allLicenses.where((l) => l.licenseNo == q || l.nationalId == q).toList();
        if (matches.isEmpty) return const LookupNotFound();
        // A national number may hold several licences: prefer a valid one, then the newest.
        matches.sort((a, b) {
          final av = a.status == DocumentStatus.active ? 0 : 1;
          final bv = b.status == DocumentStatus.active ? 0 : 1;
          return av != bv ? av - bv : b.issueDate.compareTo(a.issueDate);
        });
        return _found(matches.first);
      });

  @override
  Future<List<LicenseDocument>> myLicenses() => simulate(() => [...db.licenses[_requireSession(db).id] ?? const <LicenseDocument>[]]);
}

class MockViolationRepository implements ViolationRepository {
  MockViolationRepository(this.db);
  final MockBackend db;

  List<Violation> _mine() => db.violations.putIfAbsent(_requireSession(db).id, () => []);

  @override
  Future<List<Violation>> myViolations() => simulate(() => [..._mine()]..sort((a, b) => b.at.compareTo(a.at)));

  @override
  Future<Violation> get(String id) => simulate(() {
        final v = _mine().where((v) => v.id == id).firstOrNull;
        if (v == null) throw const ApiException(ApiErrorCode.notFound);
        return v;
      });

  @override
  Future<PaymentReceipt> pay(String id) => simulate(() {
        final list = _mine();
        final i = list.indexWhere((v) => v.id == id);
        if (i < 0) throw const ApiException(ApiErrorCode.notFound);
        final v = list[i];
        if (v.status == ViolationStatus.paid) throw const ApiException(ApiErrorCode.conflict);
        final receipt = PaymentReceipt(receiptNo: db.nextNumber(), violationNo: v.violationNo, amount: v.amount, paidAt: Clock.now());
        list[i] = Violation(
          id: v.id,
          violationNo: v.violationNo,
          articleId: v.articleId,
          articleNumber: v.articleNumber,
          articleTitle: v.articleTitle,
          at: v.at,
          location: v.location,
          amount: v.amount,
          status: ViolationStatus.paid,
          receiptNo: receipt.receiptNo,
        );
        db.receipts.putIfAbsent(_requireSession(db).id, () => []).insert(0, receipt);
        return receipt;
      });

  @override
  Future<Violation> record(ViolationInput input) => simulate(() {
        final officer = _requireOfficer(db);
        final law = db.laws.where((l) => l.id == input.articleId).firstOrNull;
        if (law == null) throw const ApiException(ApiErrorCode.validation);
        final now = Clock.now();
        final v = Violation(
          id: 'vio-${db.nextNumber()}',
          violationNo: db.nextNumber(),
          articleId: law.id,
          articleNumber: law.number,
          articleTitle: law.title,
          at: now,
          location: '${input.location.lat.toStringAsFixed(5)}, ${input.location.lng.toStringAsFixed(5)}',
          amount: law.fine,
          status: ViolationStatus.unpaid,
        );
        final owner = db.accounts.where((a) => a.nationalId == input.nationalId).firstOrNull;
        db.violations.putIfAbsent(owner?.id ?? 'unregistered-${input.nationalId}', () => []).add(v);
        db.recordedBy[v.id] = (officer.id, now);
        return v;
      });

  @override
  Future<DailySummary> officerSummary() => simulate(() {
        final officer = _requireOfficer(db);
        final today = Clock.today();
        bool isToday(DateTime d) => !d.isBefore(today) && d.isBefore(today.add(const Duration(days: 1)));
        return DailySummary(
          violationsRecorded: db.recordedBy.values.where((e) => e.$1 == officer.id && isToday(e.$2)).length,
          incidentsHandled: db.incidents
              .where((i) => i.assignedUnit == officer.unitName && i.status == IncidentStatus.closed && i.closedAt != null && isToday(i.closedAt!))
              .length,
        );
      });

  @override
  Future<List<PaymentReceipt>> receipts() =>
      simulate(() => [...db.receipts[_requireSession(db).id] ?? const <PaymentReceipt>[]]..sort((a, b) => b.paidAt.compareTo(a.paidAt)));
}

class MockIncidentRepository implements IncidentRepository {
  MockIncidentRepository(this.db);
  final MockBackend db;

  @override
  Future<String> report(IncidentReport report) => simulate(() {
        if (report.description.trim().length < 10 || report.photos.length > 5) throw const ApiException(ApiErrorCode.validation);
        if (!insideTripoli(report.location)) throw const ApiException(ApiErrorCode.outsideServiceArea);
        final nearest = ([...db.officers]..sort((a, b) => distanceKm(a.unitLocation, report.location).compareTo(distanceKm(b.unitLocation, report.location)))).firstOrNull;
        final reporter = db.sessionAccount;
        final no = db.nextNumber();
        // Citizen reports reach the police app's incoming list.
        db.incidents.add(MockIncident(
          id: 'inc-${db.incidents.length + 1}',
          incidentNo: no,
          description: report.description.trim(),
          hasInjuries: report.hasInjuries,
          location: report.location,
          locationLabel: '${report.location.lat.toStringAsFixed(4)}, ${report.location.lng.toStringAsFixed(4)}',
          status: IncidentStatus.newReport,
          reportedAt: Clock.now(),
          reporterName: reporter?.name.full ?? '',
          reporterPhone: reporter?.phone ?? '',
          photos: [for (final p in report.photos) p.bytes],
          assignedUnit: nearest?.unitName,
        ));
        return no;
      });

  MockIncident _incident(String id) {
    final i = db.incidents.where((i) => i.id == id).firstOrNull;
    if (i == null) throw const ApiException(ApiErrorCode.notFound);
    return i;
  }

  @override
  Future<List<IncomingIncident>> incoming() => simulate(() {
        final o = _requireOfficer(db);
        final list = db.incidents
            .where((i) => i.assignedUnit == o.unitName)
            .map((i) => db.incomingView(i, o.unitLocation))
            .toList()
          ..sort((a, b) => b.reportedAt.compareTo(a.reportedAt));
        return list;
      });

  @override
  Future<IncomingIncident> getIncoming(String id) => simulate(() => db.incomingView(_incident(id), _requireOfficer(db).unitLocation));

  @override
  Future<IncomingIncident> startProcessing(String id) => simulate(() {
        final o = _requireOfficer(db);
        final i = _incident(id);
        if (i.status != IncidentStatus.newReport || i.assignedUnit != o.unitName) throw const ApiException(ApiErrorCode.conflict);
        i
          ..status = IncidentStatus.inProgress
          ..assignedUnit = o.unitName;
        return db.incomingView(i, o.unitLocation);
      });

  @override
  Future<IncomingIncident> close(String id, String note) => simulate(() {
        final o = _requireOfficer(db);
        final i = _incident(id);
        if (i.status != IncidentStatus.inProgress || note.trim().isEmpty) throw const ApiException(ApiErrorCode.conflict);
        i
          ..status = IncidentStatus.closed
          ..closeNote = note.trim()
          ..closedAt = Clock.now();
        return db.incomingView(i, o.unitLocation);
      });
}

class MockLawRepository implements LawRepository {
  MockLawRepository(this.db);
  final MockBackend db;

  @override
  Future<List<LawArticle>> articles({String query = '', String? topic}) => simulate(() {
        final q = query.trim();
        return db.laws
            .where((l) => topic == null || l.topic == topic)
            .where((l) => q.isEmpty || '${l.number} ${l.title} ${l.text}'.contains(q))
            .toList()
          ..sort((a, b) => a.number.compareTo(b.number));
      });

  @override
  Future<LawArticle> get(String id) => simulate(() {
        final l = db.laws.where((l) => l.id == id).firstOrNull;
        if (l == null) throw const ApiException(ApiErrorCode.notFound);
        return l;
      });

  @override
  Future<List<String>> topics() => simulate(() => db.laws.map((l) => l.topic).toSet().toList());
}

class MockNotificationRepository implements NotificationRepository {
  MockNotificationRepository(this.db);
  final MockBackend db;

  @override
  Future<List<AppNotification>> list() => simulate(
      () => [...db.notifications[_requireSession(db).id] ?? const <AppNotification>[]]..sort((a, b) => b.at.compareTo(a.at)));

  @override
  Future<void> markRead(String id) => simulate(() {
        final list = db.notifications[_requireSession(db).id] ?? [];
        final i = list.indexWhere((n) => n.id == id);
        if (i >= 0) {
          final n = list[i];
          list[i] = AppNotification(id: n.id, title: n.title, body: n.body, at: n.at, read: true, route: n.route);
        }
      });
}

class MockSettingsRepository implements SettingsRepository {
  MockSettingsRepository(this.db);
  final MockBackend db;

  @override
  Future<AppSettings> get() => simulate(() => db.settings);
}

/// All repositories over one shared in-memory backend.
Repositories createMockRepositories(MockBackend db) => Repositories(
      auth: MockAuthRepository(db),
      officerAuth: MockOfficerAuthRepository(db),
      users: MockUserRepository(db),
      licenseRequests: MockLicenseRequestRepository(db),
      exams: MockExamRepository(db),
      documents: MockDocumentRepository(db),
      violations: MockViolationRepository(db),
      incidents: MockIncidentRepository(db),
      laws: MockLawRepository(db),
      notifications: MockNotificationRepository(db),
      settings: MockSettingsRepository(db),
    );
