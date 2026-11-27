/// ENUM values of spec §0.7. Dart names are lowerCamelCase; `wire` is the exact
/// API value from the spec and is what gets serialised.
library;

T _fromWire<T extends Enum>(List<T> values, String wire, String Function(T) toWire) =>
    values.firstWhere((v) => toWire(v) == wire, orElse: () => throw ArgumentError('Unknown value: $wire'));

enum AccountStatus {
  pending('PENDING'),
  active('ACTIVE'),
  rejected('REJECTED'),
  suspended('SUSPENDED');

  const AccountStatus(this.wire);
  final String wire;
  static AccountStatus fromWire(String w) => _fromWire(values, w, (v) => v.wire);
}

enum RequestType {
  newLicense('NEW'),
  renewal('RENEWAL'),
  conversion('CONVERSION');

  const RequestType(this.wire);
  final String wire;
  static RequestType fromWire(String w) => _fromWire(values, w, (v) => v.wire);
}

enum LicenseCategory {
  a('A'),
  b('B');

  const LicenseCategory(this.wire);
  final String wire;
  static LicenseCategory fromWire(String w) => _fromWire(values, w, (v) => v.wire);
}

enum RequestStatus {
  underReview('UNDER_REVIEW'),
  rejected('REJECTED'),
  eyeExamScheduled('EYE_EXAM_SCHEDULED'),
  eyeExamFailed('EYE_EXAM_FAILED'),
  drivingExamScheduled('DRIVING_EXAM_SCHEDULED'),
  drivingExamFailed('DRIVING_EXAM_FAILED'),
  awaitingIssuance('AWAITING_ISSUANCE'),
  issued('ISSUED'),
  activated('ACTIVATED');

  const RequestStatus(this.wire);
  final String wire;
  static RequestStatus fromWire(String w) => _fromWire(values, w, (v) => v.wire);

  bool get isFinal => this == issued || this == activated;
}

enum FileType {
  idOrPassport('ID_OR_PASSPORT'),
  birthCert('BIRTH_CERT'),
  residenceCert('RESIDENCE_CERT'),
  personalPhoto('PERSONAL_PHOTO'),
  criminalRecordCert('CRIMINAL_RECORD_CERT'),
  paperLicense('PAPER_LICENSE');

  const FileType(this.wire);
  final String wire;
  static FileType fromWire(String w) => _fromWire(values, w, (v) => v.wire);
}

enum ExamResult {
  pass('PASS'),
  fail('FAIL'),
  absent('ABSENT');

  const ExamResult(this.wire);
  final String wire;
  static ExamResult fromWire(String w) => _fromWire(values, w, (v) => v.wire);
}

enum ExamType {
  eye('EYE'),
  driving('DRIVING');

  const ExamType(this.wire);
  final String wire;
  static ExamType fromWire(String w) => _fromWire(values, w, (v) => v.wire);
}

enum DocumentStatus {
  active('ACTIVE'),
  expired('EXPIRED'),
  replaced('REPLACED'),
  suspended('SUSPENDED');

  const DocumentStatus(this.wire);
  final String wire;
  static DocumentStatus fromWire(String w) => _fromWire(values, w, (v) => v.wire);
}

enum IncidentStatus {
  newReport('NEW'),
  inProgress('IN_PROGRESS'),
  closed('CLOSED');

  const IncidentStatus(this.wire);
  final String wire;
  static IncidentStatus fromWire(String w) => _fromWire(values, w, (v) => v.wire);
}

enum ViolationStatus {
  unpaid('UNPAID'),
  paid('PAID');

  const ViolationStatus(this.wire);
  final String wire;
  static ViolationStatus fromWire(String w) => _fromWire(values, w, (v) => v.wire);
}

/// Derived from the national number's first digit (1 male, 2 female) — never chosen.
enum Gender { male, female }

/// Tripoli areas used in forms and data (the system covers Tripoli only).
const List<String> kLibyanCities = [
  'سوق الجمعة',
  'أبو سليم',
  'حي الأندلس',
  'عين زارة',
  'قصر بن غشير',
  'خلة الفرجان',
];

/// Review state of a citizen's identity-correction request.
enum CorrectionStatus {
  pending('PENDING'),
  approved('APPROVED'),
  rejected('REJECTED');

  const CorrectionStatus(this.wire);
  final String wire;
  static CorrectionStatus fromWire(String w) => _fromWire(values, w, (v) => v.wire);
}
