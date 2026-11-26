import 'dart:typed_data';

import '../../domain/enums.dart';
import '../../domain/models.dart';
import '../../domain/police_models.dart';

/// Server-side state of a traffic officer in the mock.
class MockOfficer {
  MockOfficer({
    required this.id,
    required this.fullName,
    required this.employeeNo,
    required this.password,
    required this.unitName,
    required this.unitLocation,
  });

  final String id;
  final String fullName;
  final String employeeNo;
  final String password;
  final String unitName;
  final GeoPoint unitLocation;

  OfficerProfile toProfile() =>
      OfficerProfile(id: id, fullName: fullName, employeeNo: employeeNo, unitName: unitName, unitLocation: unitLocation);
}

/// Server-side state of an incident in the mock.
class MockIncident {
  MockIncident({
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
    this.assignedUnit,
    this.closeNote,
  });

  final String id;
  final String incidentNo;
  final String description;
  final bool hasInjuries;
  final GeoPoint location;
  final String locationLabel;
  IncidentStatus status;
  final DateTime reportedAt;
  final String reporterName;
  final String reporterPhone;
  final List<Uint8List> photos;
  String? assignedUnit;
  String? closeNote;
  DateTime? closedAt;
}

/// Mock signature of a QR body. A real backend signs with a private key; the
/// police app rejects codes whose signature does not verify («رمز مزوّر»).
String mockSign(String body) {
  var h = 7;
  for (final c in body.codeUnits) {
    h = (h * 31 + c) & 0x7fffffff;
  }
  return h.toRadixString(36).toUpperCase();
}

String mockQrFor(String licenseNo, String nationalId, DateTime issue) {
  final body = 'LYTRF|$licenseNo|$nationalId|${issue.toIso8601String().substring(0, 10)}';
  return '$body|${mockSign(body)}';
}

/// Parses and verifies a licence QR payload. Returns the licence number, or null
/// when the code is malformed or its signature is wrong.
String? verifyQr(String payload) {
  final parts = payload.trim().split('|');
  if (parts.length != 5 || parts[0] != 'LYTRF') return null;
  final body = parts.take(4).join('|');
  return mockSign(body) == parts[4] ? parts[1] : null;
}
