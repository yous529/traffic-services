/// Repository contracts (spec §0.6). Screens depend only on these; the mock
/// implementation in `mock/` can be replaced by an HTTP one without touching UI.
library;

import '../domain/enums.dart';
import '../domain/models.dart';
import '../domain/police_models.dart';

abstract interface class AuthRepository {
  /// [identifier] is the four-part name or the phone number. [phone] is sent
  /// when the name matched several accounts.
  Future<LoginOutcome> login(String identifier, String password, {String? phone});
  Future<String> register(RegistrationInput input);
  Future<void> requestPasswordOtp(String phone);
  Future<String> verifyOtp(String phone, String code);
  Future<void> resetPassword(String resetToken, String newPassword);
  Future<Session?> currentSession();
  Future<void> logout();
  Future<void> changePassword(String current, String next);
}

/// Traffic-officer sign-in with the employee number (police flavour).
abstract interface class OfficerAuthRepository {
  /// Throws [ApiException] with `wrongPassword` for bad credentials.
  Future<OfficerSession> login(String employeeNo, String password);
  Future<OfficerSession?> currentSession();
  Future<void> logout();
}

abstract interface class UserRepository {
  Future<CitizenProfile> profile();
  Future<NotificationPrefs> notificationPrefs();
  Future<NotificationPrefs> updateNotificationPrefs(NotificationPrefs prefs);

  /// Change phone, step 1: checks the password and sends a code to [newPhone].
  /// Throws `wrongPassword`, or `conflict` when the number belongs to another account.
  Future<void> requestPhoneChange(String newPhone, String password);

  /// Change phone, step 2: the code sent to [newPhone]. Throws `wrongCode`.
  Future<CitizenProfile> confirmPhoneChange(String newPhone, String code);

  /// Identity corrections (name, national number, birth date) reviewed by the administration.
  Future<List<ProfileCorrection>> myCorrections();

  /// Throws `conflict` when a request is already pending, `validation` when nothing changes.
  Future<ProfileCorrection> requestCorrection(CorrectionInput input);
}

abstract interface class LicenseRequestRepository {
  Future<List<LicenseRequest>> myRequests();
  Future<LicenseRequest> get(String id);
  Future<LicenseRequest> submit(LicenseRequestDraft draft);
  Future<LicenseRequest> resubmit(String id, LicenseRequestDraft draft);

  /// Cancels the current exam appointment; the administration sets a new one.
  /// Throws `conflict` within 24 h of the exam or after two postponements.
  Future<LicenseRequest> postponeExam(String id);
}

abstract interface class ExamRepository {
  /// Exam results across all the citizen's requests, newest first.
  Future<List<ExamBooking>> myResults();
}

abstract interface class DocumentRepository {
  /// Uploads one file; emits progress, then done or rejected.
  Stream<UploadEvent> upload(FileType type, PickedFile file);
  Future<List<LicenseDocument>> myLicenses();

  /// Police: verify a licence from its QR payload (detects malformed / forged codes).
  Future<LookupResult> lookupByQr(String payload);

  /// Police: find a licence by licence number or national number.
  Future<LookupResult> lookupByNumber(String query);
}

abstract interface class ViolationRepository {
  Future<List<Violation>> myViolations();
  Future<Violation> get(String id);
  Future<PaymentReceipt> pay(String id);
  Future<List<PaymentReceipt>> receipts();

  /// Police: record a violation; the amount is taken from the article.
  Future<Violation> record(ViolationInput input);

  /// Police: today's counters for the signed-in officer.
  Future<DailySummary> officerSummary();
}

abstract interface class IncidentRepository {
  /// Returns the incident (reference) number.
  Future<String> report(IncidentReport report);

  /// Police: incidents for the officer's unit, nearest / newest first.
  Future<List<IncomingIncident>> incoming();
  Future<IncomingIncident> getIncoming(String id);
  Future<IncomingIncident> startProcessing(String id);
  Future<IncomingIncident> close(String id, String note);
}

abstract interface class LawRepository {
  Future<List<LawArticle>> articles({String query = '', String? topic});
  Future<LawArticle> get(String id);
  Future<List<String>> topics();
}

abstract interface class NotificationRepository {
  Future<List<AppNotification>> list();
  Future<void> markRead(String id);
}

abstract interface class SettingsRepository {
  Future<AppSettings> get();
}

/// Reports are used by the admin platform only; declared for completeness of §0.6.
abstract interface class ReportRepository {}

class Repositories {
  const Repositories({
    required this.auth,
    required this.officerAuth,
    required this.users,
    required this.licenseRequests,
    required this.exams,
    required this.documents,
    required this.violations,
    required this.incidents,
    required this.laws,
    required this.notifications,
    required this.settings,
  });

  final AuthRepository auth;
  final OfficerAuthRepository officerAuth;
  final UserRepository users;
  final LicenseRequestRepository licenseRequests;
  final ExamRepository exams;
  final DocumentRepository documents;
  final ViolationRepository violations;
  final IncidentRepository incidents;
  final LawRepository laws;
  final NotificationRepository notifications;
  final SettingsRepository settings;
}
