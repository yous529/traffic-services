/// Renders every police screen at 390×844 with the real Arabic font (normal state
/// plus system states). Not part of `flutter test`:
///
///   flutter test test_screenshots --update-goldens
///
/// Output: test_screenshots/goldens/police/*.png
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:traffic_core/traffic_core.dart';
import 'package:traffic_mobile/app/police_router.dart';

import '../test/harness.dart';
import 'fonts.dart';

void main() {
  setUpAll(loadScreenshotFonts);

  late TestApp app;
  late AppLocalizations l;

  Future<void> start(WidgetTester tester) async {
    app = TestApp();
    await app.pump(tester, police: true);
    l = AppLocalizations.of(tester.element(find.byType(Scaffold).first));
  }

  Future<void> shot(WidgetTester tester, String name) async {
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('goldens/police/$name.png'));
  }

  Future<void> go(WidgetTester tester, String location, {bool push = true}) async {
    final router = GoRouter.of(policeRootNavigatorKey.currentContext!);
    push ? router.push(location) : router.go(location);
    await tester.pumpAndSettle();
  }

  Future<void> login(WidgetTester tester) async {
    await enterField(tester, l.fieldEmployeeNo, '20100');
    await enterField(tester, l.fieldPassword, 'Officer@2026');
    await tapVisible(tester, find.text(l.loginButton));
  }

  testWidgets('login, home, scan and lookup results', (tester) async {
    await start(tester);
    await shot(tester, 'P01_login');
    await enterField(tester, l.fieldEmployeeNo, '20100');
    await enterField(tester, l.fieldPassword, 'wrong-pass');
    await tapVisible(tester, find.text(l.loginButton));
    await shot(tester, 'P01_login_error');
    await enterField(tester, l.fieldPassword, 'Officer@2026');
    await tapVisible(tester, find.text(l.loginButton));
    await shot(tester, 'P02_home');
    await tapVisible(tester, find.text(l.lookupAction));
    await shot(tester, 'P02_home_lookup_validation');

    await go(tester, '/scan');
    await shot(tester, 'P03_scan');
    await tapVisible(tester, find.text(l.simulateValid));
    await shot(tester, 'P04_result_valid');

    final docs = app.backend.allLicenses.toList();
    String no(DocumentStatus s) => docs.firstWhere((d) => d.status == s).licenseNo;
    await go(tester, '/home', push: false);
    await go(tester, '/lookup?number=${no(DocumentStatus.expired)}');
    await shot(tester, 'P04_result_expired');
    await go(tester, '/home', push: false);
    await go(tester, '/lookup?number=${no(DocumentStatus.suspended)}');
    await shot(tester, 'P04_result_suspended');
    await go(tester, '/home', push: false);
    await go(tester, '/lookup?number=${no(DocumentStatus.replaced)}');
    await shot(tester, 'P04_result_replaced');
    await go(tester, '/home', push: false);
    await go(tester, '/lookup?number=A00000001');
    await shot(tester, 'P04_result_not_found');
    await go(tester, '/home', push: false);
    await go(tester, '/scan');
    await tapVisible(tester, find.text(l.simulateForged));
    await shot(tester, 'P04_result_invalid_code');

    MockConfig.mode = MockMode.offline;
    await go(tester, '/home', push: false);
    await go(tester, '/lookup?number=${no(DocumentStatus.active)}');
    await shot(tester, 'P04_result_offline');
    MockConfig.mode = MockMode.normal;
  });

  testWidgets('record violation', (tester) async {
    await start(tester);
    await login(tester);
    final valid = app.backend.allLicenses.firstWhere((d) => d.status == DocumentStatus.active);
    await go(tester, '/violation/new?number=${valid.licenseNo}');
    await shot(tester, 'P05_violation_prefilled');
    await tapVisible(tester, find.text(l.commonNext));
    await shot(tester, 'P05_violation_type_required');
    await tester.enterText(find.widgetWithText(TextField, l.searchViolationType), 'السرعة');
    await tester.pumpAndSettle();
    await tapVisible(tester, find.text('تجاوز السرعة المقررة بأكثر من 20 كم/س'));
    await shot(tester, 'P05_violation_type_selected');
    await tapVisible(tester, find.text(l.commonNext));
    await enterField(tester, '${l.officerNotes} (${l.commonOptional})', 'تم ضبط السرعة بجهاز الرادار: 112 كم/س في منطقة 80 كم/س.');
    await shot(tester, 'P05_violation_notes');
    await tapVisible(tester, find.text(l.commonNext));
    await shot(tester, 'P05_violation_review');
    await tapVisible(tester, find.text(l.recordSubmit));
    await shot(tester, 'P05_violation_confirm');
    await tester.tap(find.text(l.recordSubmit).last);
    await shot(tester, 'P05_violation_recorded');
    await go(tester, '/home', push: false);
    await go(tester, '/violation/new');
    await shot(tester, 'P05_violation_search_holder');
  });

  testWidgets('incidents, laws, account', (tester) async {
    await start(tester);
    await login(tester);
    await go(tester, '/incidents');
    await shot(tester, 'P06_incoming_new');
    await tapVisible(tester, find.widgetWithText(ChoiceChip, l.incidentInProgress));
    await shot(tester, 'P06_incoming_in_progress');
    await tapVisible(tester, find.widgetWithText(ChoiceChip, l.incidentClosed));
    await shot(tester, 'P06_incoming_closed');
    final first = app.backend.incidents.first;
    await go(tester, '/incidents/${first.id}');
    await shot(tester, 'P07_incident_details_new');
    final inProgress = app.backend.incidents.firstWhere((i) => i.status == IncidentStatus.inProgress);
    await go(tester, '/incidents/${inProgress.id}');
    await tapVisible(tester, find.text(l.closeIncident));
    await tester.tap(find.text(l.closeIncident).last);
    await shot(tester, 'P07_close_note_required');
    await tester.tap(find.text(l.commonCancel).last);
    await tester.pumpAndSettle();

    MockConfig.mode = MockMode.fail;
    await go(tester, '/home', push: false);
    await go(tester, '/incidents');
    await shot(tester, 'P06_incoming_error');
    MockConfig.mode = MockMode.normal;

    await go(tester, '/home', push: false);
    await go(tester, '/laws');
    await shot(tester, 'P08_laws');
    await go(tester, '/laws/law-24');
    await shot(tester, 'P08_law_details');
    await go(tester, '/home', push: false);
    await go(tester, '/account');
    await shot(tester, 'P09_account');
  });

  testWidgets('loading state', (tester) async {
    await start(tester);
    await login(tester);
    MockConfig.minDelayMs = 5000;
    MockConfig.maxDelayMs = 5001;
    GoRouter.of(policeRootNavigatorKey.currentContext!).push('/incidents');
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('goldens/police/P06_incoming_loading.png'));
    await tester.pump(const Duration(seconds: 6));
    MockConfig.minDelayMs = 0;
    MockConfig.maxDelayMs = 0;
    await tester.pumpAndSettle();
  });
}
