/// Integration test of the citizen main path (spec §1.4):
/// register → pending → (mock approval) → login → new licence A with the five documents →
/// track the request → see the eye-exam appointment → show a licence without login.
library;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:traffic_core/traffic_core.dart';

import 'harness.dart';

void main() {
  testWidgets('citizen main path', (tester) async {
    final app = TestApp();
    await app.pump(tester);
    final l = AppLocalizations.of(tester.element(find.byType(Scaffold).first));

    // 1. Register.
    await tapVisible(tester, find.text(l.createAccount));
    await enterField(tester, l.fieldFirstName, 'يوسف');
    await enterField(tester, l.fieldFatherName, 'مصطفى');
    await enterField(tester, l.fieldGrandfatherName, 'خليفة');
    await enterField(tester, l.fieldFamilyName, 'السويحلي');
    await enterField(tester, l.fieldNationalId, '120030915478');
    expect(find.text(l.fieldGenderDerived(l.genderMale)), findsOneWidget, reason: 'gender derived from the national number');
    await enterField(tester, l.fieldPhone, '0947778899');
    await enterField(tester, l.fieldBirthDate, '15/09/2003');
    await tapVisible(tester, find.text(l.fieldCity));
    await tester.tap(find.text('سوق الجمعة').last);
    await tester.pumpAndSettle();
    await enterField(tester, l.fieldPassword, 'Yousef2026');
    await enterField(tester, l.fieldPasswordConfirm, 'Yousef2026');
    await tapVisible(tester, find.text(l.registerSubmit));

    // 2. Pending screen with a request number.
    expect(find.text(l.pendingTitle), findsOneWidget);
    expect(find.text(l.pendingBody), findsOneWidget);
    expect(app.backend.accounts.last.status, AccountStatus.pending);

    // A pending account cannot sign in yet.
    await tapVisible(tester, find.text(l.backToLogin));
    await enterField(tester, l.fieldNameOrPhone, '0947778899');
    await enterField(tester, l.fieldPassword, 'Yousef2026');
    await tapVisible(tester, find.text(l.loginButton));
    expect(find.text(l.pendingTitle), findsOneWidget);

    // 3. Mock approval by the administration, then login.
    expect(app.backend.approvePendingAccounts(), greaterThan(0));
    await tapVisible(tester, find.text(l.backToLogin));
    await enterField(tester, l.fieldNameOrPhone, '0947778899');
    await enterField(tester, l.fieldPassword, 'Yousef2026');
    await tapVisible(tester, find.text(l.loginButton));
    expect(find.text(l.greeting('يوسف')), findsOneWidget);
    expect(find.text(l.noActiveRequest), findsOneWidget);

    // 4. New licence, category A.
    await tapVisible(tester, find.text(l.serviceNew));
    await tapVisible(tester, find.text(l.categoryA));
    await tapVisible(tester, find.text(l.commonNext));
    // Step 2 is pre-filled from the account.
    expect(find.text('0947778899'), findsWidgets);
    await tapVisible(tester, find.text(l.commonNext));

    // Step 3: trying to continue without documents shows the per-document error.
    await tapVisible(tester, find.text(l.commonNext));
    expect(find.text(l.docMissing), findsWidgets);
    for (final type in [FileType.idOrPassport, FileType.birthCert, FileType.residenceCert, FileType.personalPhoto, FileType.criminalRecordCert]) {
      final card = find.byKey(ValueKey('upload-${type.wire}'));
      await tester.ensureVisible(card);
      await tester.pumpAndSettle();
      await tester.tap(find.descendant(of: card, matching: find.text(l.uploadEmpty)));
      await tester.pumpAndSettle();
      expect(find.descendant(of: card, matching: find.text(l.uploaded)), findsOneWidget);
    }
    // Issue dates (today = valid) and the criminal certificate number.
    final today = Clock.today();
    final todayText = '${today.day.toString().padLeft(2, '0')}/${today.month.toString().padLeft(2, '0')}/${today.year}';
    for (final type in [FileType.birthCert, FileType.criminalRecordCert]) {
      final date = find.descendant(of: find.byKey(ValueKey('date-${type.wire}')), matching: find.byType(TextFormField));
      await tester.ensureVisible(date);
      await tester.pumpAndSettle();
      await tester.enterText(date, todayText);
      await tester.pump();
    }
    await enterField(tester, l.docCertNumber, '734512/2026');
    await tapVisible(tester, find.text(l.commonNext));

    // Step 4: review, back and forth keeps the data, then submit.
    expect(find.text(l.reviewTitle), findsOneWidget);
    await tapVisible(tester, find.text(l.commonEdit).first);
    expect(find.text(l.categoryA), findsOneWidget);
    for (var i = 0; i < 3; i++) {
      await tapVisible(tester, find.text(l.commonNext));
    }
    expect(find.text(l.reviewTitle), findsOneWidget);
    await tapVisible(tester, find.text(l.submitRequest));
    expect(find.text(l.requestSubmittedTitle), findsOneWidget);
    final submitted = app.backend.requests.values.expand((r) => r).last;
    expect(find.text(submitted.requestNo), findsOneWidget);
    expect(submitted.documents, hasLength(5));

    // 5. Track the request.
    await tapVisible(tester, find.text(l.trackRequest));
    expect(find.text(l.trackingTitle), findsWidgets);
    expect(find.textContaining(l.statusUnderReview), findsWidgets);

    // 6. The administration approves and books the eye exam; the exams screen shows it.
    expect(app.backend.advanceActiveRequest(), isTrue);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    await tapVisible(tester, find.text(l.serviceExams));
    final eye = app.backend.requests.values.expand((r) => r).last.eyeExam!;
    expect(find.text(l.examCenter(eye.center)), findsOneWidget);
    expect(find.text(l.examScheduled), findsOneWidget);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();

    // 7. Licence display without login (and without internet).
    await tapVisible(tester, find.text(l.tabAccount));
    await tapVisible(tester, find.text(l.logout));
    await tester.tap(find.text(l.logout).last);
    await tester.pumpAndSettle();
    MockConfig.mode = MockMode.offline;
    await tapVisible(tester, find.text(l.showLicense));
    expect(find.text(l.displayEmpty), findsOneWidget, reason: 'the new citizen has no licence yet');
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();

    // A citizen who has a licence signs in once, then shows it offline.
    MockConfig.mode = MockMode.normal;
    await enterField(tester, l.fieldNameOrPhone, '0912345678');
    await enterField(tester, l.fieldPassword, 'Test1234');
    await tapVisible(tester, find.text(l.loginButton));
    await tapVisible(tester, find.text(l.tabAccount));
    await tapVisible(tester, find.text(l.logout));
    await tester.tap(find.text(l.logout).last);
    await tester.pumpAndSettle();
    MockConfig.mode = MockMode.offline;
    await tapVisible(tester, find.text(l.showLicense));
    final licence = app.backend.licenses['acc-1']!.first;
    expect(find.text(licence.licenseNo), findsOneWidget);
    expect(find.bySemanticsLabel(l.licenseQrLabel(licence.licenseNo)), findsOneWidget);
    expect(app.brightness.raised, greaterThan(0));
    MockConfig.mode = MockMode.normal;
  });
}
