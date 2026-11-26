import 'dart:typed_data';

import 'enums.dart';
import 'models.dart';

/// Models used by the police flavour (spec §2).

class OfficerProfile {
  const OfficerProfile({
    required this.id,
    required this.fullName,
    required this.employeeNo,
    required this.unitName,
    required this.unitLocation,
  });

  final String id;
  final String fullName;
  final String employeeNo;
  final String unitName;
  final GeoPoint unitLocation;
}

class OfficerSession {
  const OfficerSession({required this.token, required this.officer});
  final String token;
  final OfficerProfile officer;
}

/// Result of checking a licence by QR or by number (spec §2.2 «نتيجة الاستعلام»).
sealed class LookupResult {
  const LookupResult();
}

/// The licence exists; its status says whether it is valid, expired, suspended or replaced.
class LookupFound extends LookupResult {
  const LookupFound({required this.license, required this.unpaidViolations});
  final LicenseDocument license;
  final int unpaidViolations;
}

/// No licence matches the number / code.
class LookupNotFound extends LookupResult {
  const LookupNotFound();
}

/// The QR code is malformed or its signature does not verify (possible forgery).
class LookupInvalidCode extends LookupResult {
  const LookupInvalidCode();
}

/// An incident as seen by a traffic unit.
class IncomingIncident {
  const IncomingIncident({
    required this.id,
    required this.incidentNo,
    required this.description,
    required this.hasInjuries,
    required this.location,
    required this.locationLabel,
    required this.status,
    required this.reportedAt,
    required this.reporterName,
    required this.reporterPhone,
    required this.photos,
    required this.distanceKm,
    this.assignedUnit,
    this.closeNote,
  });

  final String id;
  final String incidentNo;
  final String description;
  final bool hasInjuries;
  final GeoPoint location;
  final String locationLabel;
  final IncidentStatus status;
  final DateTime reportedAt;
  final String reporterName;
  final String reporterPhone;

  /// Photo bytes (empty bytes = photo not downloaded, shown as a placeholder).
  final List<Uint8List> photos;

  /// Distance from the officer's unit.
  final double distanceKm;
  final String? assignedUnit;
  final String? closeNote;
}

/// What the officer submits when recording a violation (amount is never entered: it comes from the article).
class ViolationInput {
  const ViolationInput({
    required this.holderName,
    required this.nationalId,
    required this.articleId,
    required this.location,
    this.licenseNo,
    this.plateNo,
    this.notes = '',
  });

  final PersonName holderName;
  final String nationalId;
  final String? licenseNo;
  final String? plateNo;
  final String articleId;
  final GeoPoint location;
  final String notes;
}

/// «ملخص اليوم» on the officer home screen.
class DailySummary {
  const DailySummary({required this.violationsRecorded, required this.incidentsHandled});
  final int violationsRecorded;
  final int incidentsHandled;
}
