/// Integration test of the traffic-officer main path (spec §2.3):
/// login → scan QR (valid) → record a violation from the result → confirmation with the
/// violation number → open a new incident → start processing → close.
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:traffic_core/traffic_core.dart';

import 'harness.dart';

void main() {
  testWidgets('police main path', (tester) async {
    final app = TestApp();
    await app.pump(tester, police: true);
    final l = AppLocalizations.of(tester.element(find.byType(Scaffold).first));

    // 1. Login with the employee number (wrong password first).
    await enterField(tester, l.fieldEmployeeNo, '20100');
    await enterField(tester, l.fieldPassword, 'wrong-pass');
    await tapVisible(tester, find.text(l.loginButton));
    expect(find.text(l.policeLoginInvalid), findsOneWidget);
    await enterField(tester, l.fieldPassword, 'Officer@2026');
    await tapVisible(tester, find.text(l.loginButton));
    expect(find.text(l.quickLookup), findsOneWidget);
    expect(find.text(l.newCountLabel('3')), findsOneWidget, reason: 'three new incidents for the unit');

    // 2. Scan a forged code first: the result says so in red.
    await tapVisible(tester, find.text(l.scanLicense));
    await tapVisible(tester, find.text(l.simulateForged));
    expect(find.text(l.resultInvalid), findsOneWidget);
    expect(find.text(l.cardRecordViolation), findsNothing);

    // 3. Scan a valid licence.
    await tapVisible(tester, find.text(l.newLookup));
    await tapVisible(tester, find.text(l.simulateValid));
    expect(find.text(l.resultValid), findsOneWidget);
    final licence = app.backend.allLicenses.firstWhere((d) => d.status == DocumentStatus.active);
    expect(find.text(licence.holderName.full), findsOneWidget);
    expect(find.text(licence.licenseNo), findsOneWidget);

    // 4. Record a violation pre-filled from the result.
    await tapVisible(tester, find.text(l.cardRecordViolation));
    expect(find.text(licence.holderName.full), findsOneWidget, reason: 'holder pre-filled');
    // No type chosen yet → error; then choose article 41 (seat belt, 50 LYD).
    await tapVisible(tester, find.text(l.commonNext));
    expect(find.text(l.selectTypeError), findsOneWidget);
    await tester.enterText(find.widgetWithText(TextField, l.searchViolationType), 'حزام');
    await tester.pumpAndSettle();
    await tapVisible(tester, find.text('عدم ربط حزام الأمان'));
    expect(find.text(Fmt(l).money(50)), findsWidgets, reason: 'fine shown read-only from the article');
    await tapVisible(tester, find.text(l.commonNext));
    await enterField(tester, '${l.officerNotes} (${l.commonOptional})', 'السائق تعاون مع رجل المرور.');
    await tapVisible(tester, find.text(l.commonNext));
    expect(find.text(l.reviewTitle), findsOneWidget);
    await tapVisible(tester, find.text(l.recordSubmit));
    await tester.tap(find.text(l.recordSubmit).last); // confirmation dialog
    await tester.pumpAndSettle();
    expect(find.text(l.violationRecordedTitle), findsOneWidget);
    final recorded = app.backend.violations.values.expand((v) => v).firstWhere((v) => app.backend.recordedBy.containsKey(v.id));
    expect(find.text(recorded.violationNo), findsOneWidget);
    expect(recorded.amount, 50);

    // 5. Back home: today's summary counts the violation.
    await tapVisible(tester, find.text(l.backHome));
    expect(find.text(l.summaryViolations), findsOneWidget);

    // 6. Open a new incident, start processing, then close it with a mandatory note.
    await tapVisible(tester, find.text(l.cardIncoming));
    final first = app.backend.incidents.firstWhere((i) => i.status == IncidentStatus.newReport);
    await tapVisible(tester, find.text(first.locationLabel));
    await tapVisible(tester, find.text(l.openInMaps));
    expect(app.maps.opened, hasLength(1));
    await tapVisible(tester, find.text(l.startProcessing));
    expect(first.status, IncidentStatus.inProgress);
    expect(find.text(l.incidentStarted), findsOneWidget);
    await tester.pump(const Duration(seconds: 5)); // let the toast go away
    await tester.pumpAndSettle();
    await tapVisible(tester, find.text(l.closeIncident));
    await tester.tap(find.text(l.closeIncident).last); // dialog without a note
    await tester.pumpAndSettle();
    expect(find.text(l.closeNoteRequired), findsOneWidget);
    await tester.enterText(find.widgetWithText(TextFormField, l.closeNote), 'تم فتح الطريق ونقل المصابين.');
    await tester.tap(find.text(l.closeIncident).last);
    await tester.pumpAndSettle();
    expect(first.status, IncidentStatus.closed);
    expect(first.closeNote, 'تم فتح الطريق ونقل المصابين.');
  });
}
