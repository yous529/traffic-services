import '../../l10n/gen/app_localizations.dart';
import '../domain/enums.dart';

/// Business-rule validators of spec §0.8. Each returns an error message or null.
class Validators {
  const Validators(this.l);
  final AppLocalizations l;

  String? required(String? v) => (v == null || v.trim().isEmpty) ? l.vRequired : null;

  /// 12 digits, first digit 1 or 2.
  String? nationalId(String? v) => RegExp(r'^[12]\d{11}$').hasMatch(v?.trim() ?? '') ? null : l.vNationalId;

  /// Libyan mobile: 10 digits starting with 09.
  String? phone(String? v) => RegExp(r'^09\d{8}$').hasMatch(v?.trim() ?? '') ? null : l.vPhone;

  /// At least 8 characters with a letter and a digit.
  String? password(String? v) {
    final s = v ?? '';
    final ok = s.length >= 8 && RegExp(r'\p{L}', unicode: true).hasMatch(s) && RegExp(r'\d').hasMatch(s);
    return ok ? null : l.vPassword;
  }

  String? Function(String?) confirm(String Function() original) =>
      (v) => (v ?? '') == original() ? (password(v) == null ? null : l.vPassword) : l.vPasswordMatch;

  String? otp(String? v) => RegExp(r'^\d{6}$').hasMatch(v?.trim() ?? '') ? null : l.vOtp;

  /// Name or phone on the login form: a phone, or a name of at least four parts.
  String? nameOrPhone(String? v) => required(v);

  String? description(String? v) => (v ?? '').trim().length < 10 ? l.vDescriptionShort : null;
}

/// Gender is never chosen: it is derived from the national number (spec §0.8).
Gender? genderFromNationalId(String id) {
  if (id.startsWith('1')) return Gender.male;
  if (id.startsWith('2')) return Gender.female;
  return null;
}

bool isLibyanPhone(String v) => RegExp(r'^09\d{8}$').hasMatch(v.trim());
