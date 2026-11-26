/// Renders every citizen screen at 390×844 with the real Arabic font and writes PNGs
/// (normal state + at least one system state). Not part of `flutter test`:
///
///   flutter test test_screenshots --update-goldens
///
/// Output: test_screenshots/goldens/*.png
library;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';
import 'package:traffic_mobile/app/citizen_router.dart';

import '../test/harness.dart';
import 'fonts.dart';

void main() {
  setUpAll(loadScreenshotFonts);

  late TestApp app;
  late AppLocalizations l;

  Future<void> start(WidgetTester tester) async {
    app = TestApp();
    await app.pump(tester);
    l = AppLocalizations.of(tester.element(find.byType(Scaffold).first));
  }

  Future<void> shot(WidgetTester tester, String name) async {
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('goldens/$name.png'));
  }

  Future<void> go(WidgetTester tester, String location, {bool push = false}) async {
    final router = GoRouter.of(tester.element(find.byType(Navigator).first));
    push ? router.push(location) : router.go(location);
    await tester.pumpAndSettle();
  }

  Future<void> login(WidgetTester tester) async {
    await enterField(tester, l.fieldNameOrPhone, '0912345678');
    await enterField(tester, l.fieldPassword, 'Test1234');
    await tapVisible(tester, find.text(l.loginButton));
  }

  testWidgets('auth screens', (tester) async {
    await start(tester);
    await shot(tester, '01_login');
    await tapVisible(tester, find.text(l.loginButton));
    await shot(tester, '01_login_validation');
    await enterField(tester, l.fieldNameOrPhone, 'أحمد محمد علي الترهوني');
    await enterField(tester, l.fieldPassword, 'Test1234');
    await tapVisible(tester, find.text(l.loginButton));
    await shot(tester, '01_login_needs_phone');
    for (var i = 0; i < 5; i++) {
      await enterField(tester, l.fieldPhone, '0921111111');
      await enterField(tester, l.fieldPassword, 'wrong-pass1');
      await tapVisible(tester, find.text(l.loginButton));
    }
    await shot(tester, '01_login_locked');

    await go(tester, '/register', push: true);
    await shot(tester, '02_register');
    await enterField(tester, l.fieldNationalId, '220');
    await tapVisible(tester, find.text(l.registerSubmit));
    await shot(tester, '02_register_validation');

    await go(tester, '/pending?no=2026004321');
    await shot(tester, '03_pending');
    await go(tester, '/rejected?reason=${Uri.encodeComponent('البيانات المدخلة لا تطابق السجل المدني')}');
    await shot(tester, '04_rejected');

    await go(tester, '/forgot');
    await shot(tester, '05_forgot_phone');
    await enterField(tester, l.fieldPhone, '0912345678');
    await tapVisible(tester, find.text(l.forgotSendCode));
    await shot(tester, '05_forgot_code');
    await enterField(tester, l.fieldOtp, '123456');
    await tapVisible(tester, find.text(l.forgotVerify));
    await shot(tester, '05_forgot_new_password');

    await go(tester, '/display');
    await shot(tester, '06_display_empty');
    await app.store.save(app.backend.licenses['acc-1']!);
    await go(tester, '/login');
    await go(tester, '/display');
    await shot(tester, '06_display_licence');
  });

  testWidgets('tabs and services', (tester) async {
    await start(tester);
    await login(tester);
    await shot(tester, '07_home');
    await go(tester, '/requests');
    await shot(tester, '08_my_requests');
    await tapVisible(tester, find.widgetWithText(ChoiceChip, l.filterIssued));
    await shot(tester, '08_my_requests_filter_issued');
    await go(tester, '/requests/req-3', push: true);
    await shot(tester, '09_tracking_rejected');
    await go(tester, '/requests/req-2');
    await go(tester, '/requests/req-2', push: true);
    await shot(tester, '09_tracking_eye_exam');
    await go(tester, '/home');
    await go(tester, '/exams', push: true);
    await shot(tester, '10_exams');
    await go(tester, '/violations');
    await shot(tester, '11_violations');
    await go(tester, '/violations/vio-1', push: true);
    await shot(tester, '11_violation_details');
    await go(tester, '/violations/vio-1/pay', push: true);
    await shot(tester, '12_payment_summary');
    MockConfig.mode = MockMode.fail;
    await tapVisible(tester, find.text(l.goToPayment));
    await tester.tap(find.text(l.payNow).last);
    await tester.pumpAndSettle();
    await shot(tester, '12_payment_failed');
    MockConfig.mode = MockMode.normal;
    await tapVisible(tester, find.text(l.commonRetry));
    await tester.tap(find.text(l.payNow).last);
    await tester.pumpAndSettle();
    await shot(tester, '12_payment_success');
    await go(tester, '/records');
    await shot(tester, '13_records_licences');
    await tapVisible(tester, find.text(l.recordsExams));
    await shot(tester, '13_records_exams');
    await tapVisible(tester, find.text(l.recordsReceipts));
    await shot(tester, '13_records_receipts');
    await go(tester, '/account');
    await shot(tester, '14_account');
    await go(tester, '/account/password', push: true);
    await shot(tester, '14_change_password');
    await go(tester, '/account');
    await go(tester, '/account/notifications', push: true);
    await shot(tester, '14_notification_settings');
    await go(tester, '/home');
    await go(tester, '/notifications', push: true);
    await shot(tester, '15_notifications');
    await go(tester, '/home');
    await go(tester, '/laws', push: true);
    await shot(tester, '16_laws');
    await go(tester, '/laws/law-13', push: true);
    await shot(tester, '16_law_details');
    await go(tester, '/home');
    MockConfig.mode = MockMode.offline;
    await go(tester, '/laws', push: true);
    await tapVisible(tester, find.text(l.topicSafety));
    await shot(tester, '16_laws_offline');
    MockConfig.mode = MockMode.fail;
    await go(tester, '/home');
    await go(tester, '/notifications', push: true);
    await shot(tester, '15_notifications_error');
    MockConfig.mode = MockMode.normal;
  });

  testWidgets('wizards and incident', (tester) async {
    await start(tester);
    await login(tester);
    await go(tester, '/wizard?type=NEW', push: true);
    await shot(tester, '17_wizard_step1_new');
    await go(tester, '/home');
    await go(tester, '/wizard?type=RENEWAL', push: true);
    await tapVisible(tester, find.textContaining(l.licenseNo));
    await shot(tester, '17_wizard_step1_renewal');
    await tapVisible(tester, find.text(l.commonNext));
    await shot(tester, '18_wizard_step2_personal');
    await tapVisible(tester, find.text(l.commonNext));
    await tapVisible(tester, find.text(l.commonNext));
    await shot(tester, '19_wizard_step3_documents_errors');
    final birth = find.byKey(const ValueKey('upload-BIRTH_CERT'));
    await tester.ensureVisible(birth);
    await tester.tap(find.descendant(of: birth, matching: find.text(l.uploadEmpty)));
    await tester.pumpAndSettle();
    await shot(tester, '19_wizard_step3_uploaded');
    await go(tester, '/home');
    await go(tester, '/wizard?type=RENEWAL&resubmit=req-3', push: true);
    await tapVisible(tester, find.text(l.commonNext));
    await tapVisible(tester, find.text(l.commonNext));
    await tester.ensureVisible(find.byKey(const ValueKey('upload-CRIMINAL_RECORD_CERT')));
    await shot(tester, '19_wizard_resubmit_expired_doc');
    for (var i = 0; i < 1; i++) {
      await tapVisible(tester, find.text(l.commonBack));
    }
    await go(tester, '/home');
    await go(tester, '/conversion', push: true);
    await shot(tester, '20_conversion_step1');
    await go(tester, '/home');
    await go(tester, '/incident', push: true);
    await shot(tester, '21_incident_location');
    await tapVisible(tester, find.text(l.commonNext));
    await enterField(tester, l.incidentDescription, 'تصادم بين سيارتين عند إشارة طريق المطار');
    await tester.tap(find.text(l.hasInjuries));
    await tapVisible(tester, find.text(l.addPhoto));
    await shot(tester, '21_incident_details');
    await tapVisible(tester, find.text(l.commonNext));
    await shot(tester, '21_incident_review');
    await tapVisible(tester, find.text(l.sendReport));
    await shot(tester, '21_incident_sent');
  });

  testWidgets('loading state', (tester) async {
    await start(tester);
    await login(tester);
    MockConfig.minDelayMs = 5000;
    MockConfig.maxDelayMs = 5001;
    final router = GoRouter.of(citizenRootNavigatorKey.currentContext!);
    router.go('/records');
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('goldens/13_records_loading.png'));
    await tester.pump(const Duration(seconds: 6));
    MockConfig.minDelayMs = 0;
    MockConfig.maxDelayMs = 0;
    await tester.pumpAndSettle();
  });
}
