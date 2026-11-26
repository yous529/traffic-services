import '../../l10n/gen/app_localizations.dart';
import '../domain/enums.dart';
import 'clock.dart';

String _two(int n) => n.toString().padLeft(2, '0');

/// Formatting rules of spec §0.3 — western digits, LYD with three decimals,
/// `25/11/2026` dates and 12-hour `10:30 ص` times.
class Fmt {
  const Fmt(this.l);
  final AppLocalizations l;

  String money(double amount) => l.currency(amount.toStringAsFixed(3));

  String date(DateTime d) => '${_two(d.day)}/${_two(d.month)}/${d.year}';

  String time(DateTime d) {
    final h12 = d.hour % 12 == 0 ? 12 : d.hour % 12;
    return '$h12:${_two(d.minute)} ${d.hour < 12 ? l.am : l.pm}';
  }

  String dateTime(DateTime d) => '${date(d)} ${time(d)}';

  String gender(Gender g) => g == Gender.male ? l.genderMale : l.genderFemale;

  String category(LicenseCategory c) => c == LicenseCategory.a ? l.categoryA : l.categoryB;

  String requestType(RequestType t) => switch (t) {
        RequestType.newLicense => l.typeNew,
        RequestType.renewal => l.typeRenewal,
        RequestType.conversion => l.typeConversion,
      };

  String fileType(FileType t) => switch (t) {
        FileType.idOrPassport => l.fileIdOrPassport,
        FileType.birthCert => l.fileBirthCert,
        FileType.residenceCert => l.fileResidenceCert,
        FileType.personalPhoto => l.filePersonalPhoto,
        FileType.criminalRecordCert => l.fileCriminalCert,
        FileType.paperLicense => l.filePaperLicense,
      };

  String examType(ExamType t) => t == ExamType.eye ? l.examEye : l.examDriving;

  String topic(String key) => switch (key) {
        'speed' => l.topicSpeed,
        'signals' => l.topicSignals,
        'documents' => l.topicDocuments,
        'safety' => l.topicSafety,
        'parking' => l.topicParking,
        'load' => l.topicLoad,
        _ => key,
      };
}

/// Whole years between [birth] and [on].
int ageOn(DateTime birth, DateTime on) {
  var age = on.year - birth.year;
  if (on.month < birth.month || (on.month == birth.month && on.day < birth.day)) age--;
  return age;
}

/// Days elapsed since [issue] (date only).
int daysSince(DateTime issue, [DateTime? now]) {
  final today = now ?? Clock.today();
  final d = DateTime(issue.year, issue.month, issue.day);
  return today.difference(d).inDays;
}

DateTime dateOnly(DateTime d) => DateTime(d.year, d.month, d.day);
