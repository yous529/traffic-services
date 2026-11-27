import 'dart:typed_data';

import 'enums.dart';

class PersonName {
  const PersonName({required this.first, required this.father, required this.grandfather, required this.family});

  final String first;
  final String father;
  final String grandfather;
  final String family;

  String get full => '$first $father $grandfather $family';

  Map<String, Object?> toJson() => {'first': first, 'father': father, 'grandfather': grandfather, 'family': family};

  factory PersonName.fromJson(Map<String, Object?> j) => PersonName(
        first: j['first']! as String,
        father: j['father']! as String,
        grandfather: j['grandfather']! as String,
        family: j['family']! as String,
      );

  @override
  bool operator ==(Object other) => other is PersonName && other.full == full;

  @override
  int get hashCode => full.hashCode;
}

class CitizenProfile {
  const CitizenProfile({
    required this.id,
    required this.name,
    required this.nationalId,
    required this.gender,
    required this.phone,
    required this.birthDate,
    required this.city,
    required this.accountStatus,
  });

  final String id;
  final PersonName name;
  final String nationalId;
  final Gender gender;
  final String phone;
  final DateTime birthDate;
  final String city;
  final AccountStatus accountStatus;
}

class Session {
  const Session({required this.token, required this.profile});
  final String token;
  final CitizenProfile profile;
}

/// Result of a login attempt (spec §1.1 login behaviour).
sealed class LoginOutcome {
  const LoginOutcome();
}

class LoginSuccess extends LoginOutcome {
  const LoginSuccess(this.session);
  final Session session;
}

class LoginPending extends LoginOutcome {
  const LoginPending(this.requestNo);
  final String requestNo;
}

class LoginRejected extends LoginOutcome {
  const LoginRejected(this.reason);
  final String reason;
}

class LoginSuspended extends LoginOutcome {
  const LoginSuspended({this.reason});

  /// Why the administration suspended the account (e.g. overdue unpaid violations).
  final String? reason;
}

/// The four-part name matched more than one account: the phone number is needed.
class LoginNeedsPhone extends LoginOutcome {
  const LoginNeedsPhone();
}

class LoginInvalid extends LoginOutcome {
  const LoginInvalid(this.attemptsLeft);
  final int attemptsLeft;
}

class LoginLocked extends LoginOutcome {
  const LoginLocked(this.until);
  final DateTime until;
}

class RegistrationInput {
  const RegistrationInput({
    required this.name,
    required this.nationalId,
    required this.phone,
    required this.birthDate,
    required this.city,
    required this.password,
  });

  final PersonName name;
  final String nationalId;
  final String phone;
  final DateTime birthDate;
  final String city;
  final String password;
}

class StatusEntry {
  const StatusEntry(this.status, this.at);
  final RequestStatus status;
  final DateTime at;
}

class ExamBooking {
  const ExamBooking({required this.type, required this.dateTime, required this.center, this.result});
  final ExamType type;
  final DateTime dateTime;
  final String center;
  final ExamResult? result;
}

/// A file already uploaded to the server (reference kept in the request).
class UploadedFile {
  const UploadedFile({required this.id, required this.fileName, required this.bytes});
  final String id;
  final String fileName;
  final Uint8List bytes;
}

class RequestDocument {
  const RequestDocument({required this.type, required this.file, this.issueDate, this.certificateNumber});
  final FileType type;
  final UploadedFile file;
  final DateTime? issueDate;
  final String? certificateNumber;
}

class LicenseRequest {
  const LicenseRequest({
    required this.id,
    required this.requestNo,
    required this.type,
    required this.category,
    required this.status,
    required this.createdAt,
    required this.history,
    required this.passportName,
    required this.contactPhone,
    required this.documents,
    this.rejectionReason,
    this.scheduledIssueDate,
    this.eyeExam,
    this.drivingExam,
    this.retryAvailableFrom,
    this.paperLicenseNumber,
    this.renewedLicenseNo,
    this.awaitingExamType,
    this.canPostponeExam = false,
  });

  final String id;
  final String requestNo;
  final RequestType type;
  final LicenseCategory category;
  final RequestStatus status;
  final DateTime createdAt;
  final List<StatusEntry> history;
  final PersonName passportName;
  final String contactPhone;
  final List<RequestDocument> documents;
  final String? rejectionReason;
  final DateTime? scheduledIssueDate;
  final ExamBooking? eyeExam;
  final ExamBooking? drivingExam;
  final DateTime? retryAvailableFrom;
  final String? paperLicenseNumber;
  final String? renewedLicenseNo;

  /// Set after the citizen postponed an exam: the administration will pick a new date.
  final ExamType? awaitingExamType;

  /// Whether the current exam may still be postponed (>24 h before it, at most twice).
  final bool canPostponeExam;

  /// Copy with a different exam state (used by the mock backend).
  LicenseRequest withExamState({
    required RequestStatus status,
    required List<StatusEntry> history,
    ExamBooking? eyeExam,
    ExamBooking? drivingExam,
    ExamType? awaitingExamType,
    bool canPostponeExam = false,
  }) =>
      LicenseRequest(
        id: id,
        requestNo: requestNo,
        type: type,
        category: category,
        status: status,
        createdAt: createdAt,
        history: history,
        passportName: passportName,
        contactPhone: contactPhone,
        documents: documents,
        rejectionReason: rejectionReason,
        scheduledIssueDate: scheduledIssueDate,
        eyeExam: eyeExam,
        drivingExam: drivingExam,
        retryAvailableFrom: retryAvailableFrom,
        paperLicenseNumber: paperLicenseNumber,
        renewedLicenseNo: renewedLicenseNo,
        awaitingExamType: awaitingExamType,
        canPostponeExam: canPostponeExam,
      );

  /// Open = still moving through its path (not issued/activated).
  bool get isOpen => !status.isFinal;
}

/// What the wizards submit. Used for new/renewal/conversion and for resubmission.
class LicenseRequestDraft {
  const LicenseRequestDraft({
    required this.type,
    required this.category,
    required this.passportName,
    required this.contactPhone,
    required this.documents,
    this.renewedLicenseNo,
    this.paperLicenseNumber,
  });

  final RequestType type;
  final LicenseCategory category;
  final PersonName passportName;
  final String contactPhone;
  final List<RequestDocument> documents;
  final String? renewedLicenseNo;
  final String? paperLicenseNumber;
}

class LicenseDocument {
  const LicenseDocument({
    required this.id,
    required this.licenseNo,
    required this.category,
    required this.holderName,
    required this.nationalId,
    required this.issueDate,
    required this.expiryDate,
    required this.status,
    required this.qrPayload,
  });

  final String id;
  final String licenseNo;
  final LicenseCategory category;
  final PersonName holderName;
  final String nationalId;
  final DateTime issueDate;
  final DateTime expiryDate;
  final DocumentStatus status;
  final String qrPayload;

  Map<String, Object?> toJson() => {
        'id': id,
        'licenseNo': licenseNo,
        'category': category.wire,
        'holderName': holderName.toJson(),
        'nationalId': nationalId,
        'issueDate': issueDate.toIso8601String(),
        'expiryDate': expiryDate.toIso8601String(),
        'status': status.wire,
        'qrPayload': qrPayload,
      };

  factory LicenseDocument.fromJson(Map<String, Object?> j) => LicenseDocument(
        id: j['id']! as String,
        licenseNo: j['licenseNo']! as String,
        category: LicenseCategory.fromWire(j['category']! as String),
        holderName: PersonName.fromJson((j['holderName']! as Map).cast<String, Object?>()),
        nationalId: j['nationalId']! as String,
        issueDate: DateTime.parse(j['issueDate']! as String),
        expiryDate: DateTime.parse(j['expiryDate']! as String),
        status: DocumentStatus.fromWire(j['status']! as String),
        qrPayload: j['qrPayload']! as String,
      );
}

class Violation {
  const Violation({
    required this.id,
    required this.violationNo,
    required this.articleId,
    required this.articleNumber,
    required this.articleTitle,
    required this.at,
    required this.location,
    required this.amount,
    required this.status,
    this.receiptNo,
  });

  final String id;
  final String violationNo;
  final String articleId;
  final int articleNumber;
  final String articleTitle;
  final DateTime at;
  final String location;
  final double amount;
  final ViolationStatus status;
  final String? receiptNo;
}

class PaymentReceipt {
  const PaymentReceipt({required this.receiptNo, required this.violationNo, required this.amount, required this.paidAt});
  final String receiptNo;
  final String violationNo;
  final double amount;
  final DateTime paidAt;
}

class LawArticle {
  const LawArticle({required this.id, required this.number, required this.topic, required this.title, required this.text, required this.fine});
  final String id;
  final int number;

  /// Topic key (`speed`, `signals`, `documents`, `safety`, `parking`, `load`).
  final String topic;
  final String title;
  final String text;
  final double fine;
}

class AppNotification {
  const AppNotification({required this.id, required this.title, required this.body, required this.at, required this.read, required this.route});
  final String id;
  final String title;
  final String body;
  final DateTime at;
  final bool read;

  /// In-app route opened when the notification is tapped.
  final String route;
}

class GeoPoint {
  const GeoPoint(this.lat, this.lng);
  final double lat;
  final double lng;
}

class IncidentReport {
  const IncidentReport({required this.location, required this.description, required this.hasInjuries, required this.photos});
  final GeoPoint location;
  final String description;
  final bool hasInjuries;

  /// Up to five optional photos, uploaded together with the report.
  final List<PickedFile> photos;
}

class AppSettings {
  const AppSettings({
    required this.emergencyNumber,
    required this.contactNumber,
    required this.minAgeA,
    required this.minAgeB,
    required this.licenseValidityYears,
    required this.birthCertValidityDays,
    required this.criminalCertValidityDays,
    required this.retestWaitDays,
  });

  final String emergencyNumber;
  final String contactNumber;
  final int minAgeA;
  final int minAgeB;
  final int licenseValidityYears;
  final int birthCertValidityDays;
  final int criminalCertValidityDays;
  final int retestWaitDays;

  int minAge(LicenseCategory c) => c == LicenseCategory.a ? minAgeA : minAgeB;
}

class NotificationPrefs {
  const NotificationPrefs({required this.requests, required this.exams, required this.violations});
  final bool requests;
  final bool exams;
  final bool violations;

  NotificationPrefs copyWith({bool? requests, bool? exams, bool? violations}) =>
      NotificationPrefs(requests: requests ?? this.requests, exams: exams ?? this.exams, violations: violations ?? this.violations);
}

/// A file chosen on the device (camera / gallery), before upload.
class PickedFile {
  const PickedFile({required this.name, required this.bytes, required this.mimeType});
  final String name;
  final Uint8List bytes;
  final String mimeType;
}

/// Upload progress events.
sealed class UploadEvent {
  const UploadEvent();
}

class UploadProgress extends UploadEvent {
  const UploadProgress(this.fraction);
  final double fraction;
}

class UploadDone extends UploadEvent {
  const UploadDone(this.file);
  final UploadedFile file;
}

class UploadRejected extends UploadEvent {
  const UploadRejected(this.reason);

  /// Machine reason: `too_large` or `bad_type`.
  final String reason;
}

/// A request to correct identity data verified at account approval.
class ProfileCorrection {
  const ProfileCorrection({
    required this.id,
    required this.status,
    required this.reason,
    required this.createdAt,
    this.name,
    this.nationalId,
    this.birthDate,
    this.rejectionReason,
  });

  final String id;
  final CorrectionStatus status;
  final String reason;
  final DateTime createdAt;

  /// Requested values (null = unchanged).
  final PersonName? name;
  final String? nationalId;
  final DateTime? birthDate;
  final String? rejectionReason;
}

/// What the citizen asks to change; at least one field must differ from the profile.
class CorrectionInput {
  const CorrectionInput({required this.reason, this.name, this.nationalId, this.birthDate});
  final PersonName? name;
  final String? nationalId;
  final DateTime? birthDate;
  final String reason;
}
