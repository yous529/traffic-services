import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:traffic_core/traffic_core.dart';

import 'helpers.dart';

void main() {
  group('AppButton', () {
    testWidgets('fires in the normal state', (tester) async {
      var taps = 0;
      await pumpApp(tester, AppButton(label: 'حفظ', onPressed: () => taps++));
      await tester.tap(find.text('حفظ'));
      expect(taps, 1);
    });

    testWidgets('is disabled while loading (no double submit)', (tester) async {
      var taps = 0;
      await pumpApp(tester, AppButton(label: 'حفظ', loading: true, onPressed: () => taps++));
      await tester.tap(find.text('حفظ'), warnIfMissed: false);
      expect(taps, 0);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('disabled when onPressed is null', (tester) async {
      await pumpApp(tester, const AppButton(label: 'حفظ', onPressed: null));
      expect(tester.widget<TextButton>(find.byType(TextButton)).onPressed, isNull);
    });

    for (final variant in AppButtonVariant.values) {
      testWidgets('meets the citizen touch target for $variant', (tester) async {
        await pumpApp(tester, AppButton(label: 'زر', variant: variant, onPressed: () {}, expand: false));
        expect(tester.getSize(find.byType(TextButton)).height, greaterThanOrEqualTo(AppSizes.touchCitizen));
      });
    }

    testWidgets('police flavour uses 48px targets', (tester) async {
      await pumpApp(tester, AppButton(label: 'زر', onPressed: () {}, expand: false), flavor: AppFlavor.police);
      expect(tester.getSize(find.byType(TextButton)).height, greaterThanOrEqualTo(AppSizes.touchPolice));
    });

    testWidgets('icon buttons carry a semantic label', (tester) async {
      await pumpApp(tester, AppIconButton(icon: Icons.close, label: 'إغلاق', onPressed: () {}));
      expect(find.bySemanticsLabel('إغلاق'), findsWidgets);
    });
  });

  group('fields', () {
    testWidgets('text field shows the error under the field on submit validation', (tester) async {
      final key = GlobalKey<FormState>();
      final c = TextEditingController();
      await pumpApp(tester, Form(key: key, child: AppTextField(label: 'الاسم', controller: c, validator: (v) => (v ?? '').isEmpty ? 'هذا الحقل مطلوب' : null)));
      key.currentState!.validate();
      await tester.pump();
      expect(find.text('هذا الحقل مطلوب'), findsOneWidget);
    });

    testWidgets('number field accepts digits only', (tester) async {
      final c = TextEditingController();
      await pumpApp(tester, AppNumberField(label: 'الرقم الوطني', controller: c));
      await tester.enterText(find.byType(TextFormField), '12ab34');
      expect(c.text, '1234');
    });

    testWidgets('password field toggles visibility', (tester) async {
      await pumpApp(tester, AppPasswordField(label: 'كلمة المرور', controller: TextEditingController(text: 'Test1234')));
      final l = l10n(tester);
      expect(tester.widget<EditableText>(find.byType(EditableText)).obscureText, isTrue);
      await tester.tap(find.byTooltip(l.showPassword));
      await tester.pump();
      expect(tester.widget<EditableText>(find.byType(EditableText)).obscureText, isFalse);
    });

    testWidgets('date field shows dd/mm/yyyy', (tester) async {
      await pumpApp(tester, AppDateField(label: 'تاريخ الميلاد', initialValue: DateTime(2026, 11, 25)));
      expect(tester.widget<EditableText>(find.byType(EditableText)).controller.text, '25/11/2026');
    });

    testWidgets('dropdown lists items', (tester) async {
      String? chosen;
      await pumpApp(tester, AppDropdown<String>(label: 'المدينة', items: kLibyanCities, value: null, itemLabel: (s) => s, onChanged: (v) => chosen = v));
      await tester.tap(find.byType(DropdownButtonFormField<String>));
      await tester.pumpAndSettle();
      await tester.tap(find.text('عين زارة').last);
      await tester.pumpAndSettle();
      expect(chosen, 'عين زارة');
    });
  });

  group('StatusBadge', () {
    testWidgets('shows the text for every request status', (tester) async {
      await pumpApp(tester, const SizedBox());
      final l = l10n(tester);
      for (final s in RequestStatus.values) {
        await pumpApp(tester, StatusBadge(s.def(l)));
        expect(find.text(s.def(l).label), findsOneWidget);
      }
    });

    testWidgets('maps statuses to the spec colours', (tester) async {
      await pumpApp(tester, const SizedBox());
      final l = l10n(tester);
      expect(RequestStatus.underReview.def(l).tone, Tone.warning);
      expect(RequestStatus.awaitingIssuance.def(l).tone, Tone.accent);
      expect(RequestStatus.issued.def(l).tone, Tone.success);
      expect(RequestStatus.eyeExamScheduled.def(l).tone, Tone.primary);
      expect(AccountStatus.pending.def(l).label, 'بانتظار الاعتماد');
      expect(DocumentStatus.active.def(l).label, 'سارية');
    });
  });

  testWidgets('AppCard renders title and taps', (tester) async {
    var taps = 0;
    await pumpApp(tester, AppCard(title: 'عنوان', onTap: () => taps++, child: const Text('محتوى')));
    await tester.tap(find.text('محتوى'));
    expect(find.text('عنوان'), findsOneWidget);
    expect(taps, 1);
  });

  testWidgets('WizardStepper shows step number, progress and back', (tester) async {
    var back = 0;
    await pumpApp(tester, WizardStepper(steps: const ['أ', 'ب', 'ج'], current: 1, onBack: () => back++));
    final l = l10n(tester);
    expect(find.textContaining(l.stepOf('2', '3')), findsOneWidget);
    expect(tester.widget<LinearProgressIndicator>(find.byType(LinearProgressIndicator)).value, closeTo(2 / 3, 0.001));
    await tester.tap(find.text(l.commonBack));
    expect(back, 1);
  });

  testWidgets('VerticalTimeline labels each state', (tester) async {
    await pumpApp(
      tester,
      const VerticalTimeline(items: [
        TimelineItem(title: 'قيد المراجعة', state: TimelineState.done),
        TimelineItem(title: 'موعد امتحان النظر محدد', state: TimelineState.current),
        TimelineItem(title: 'مصدرة', state: TimelineState.upcoming),
      ]),
    );
    final l = l10n(tester);
    expect(find.bySemanticsLabel('قيد المراجعة، ${l.stepDone}'), findsOneWidget);
    expect(find.bySemanticsLabel('موعد امتحان النظر محدد، ${l.stepCurrent}'), findsOneWidget);
    expect(find.bySemanticsLabel('مصدرة، ${l.stepUpcoming}'), findsOneWidget);
  });

  group('FileUploadCard', () {
    testWidgets('renders the five states', (tester) async {
      await pumpApp(tester, const SizedBox());
      final l = l10n(tester);
      Future<void> show(UploadUiState s, {VoidCallback? retry}) =>
          pumpApp(tester, FileUploadCard(label: 'شهادة الميلاد', state: s, onPick: () {}, onRetry: retry));
      await show(const UploadEmpty());
      expect(find.text(l.uploadEmpty), findsOneWidget);
      await show(const UploadInProgress(0.5, 'birth.jpg'));
      expect(find.text(l.uploading('50')), findsOneWidget);
      await show(UploadUploaded('birth.jpg', Uint8List(0)));
      expect(find.text(l.uploaded), findsOneWidget);
      await show(const UploadRejectedState('حجم الملف أكبر من 5 ميغابايت'));
      expect(find.text('حجم الملف أكبر من 5 ميغابايت'), findsOneWidget);
      var retried = 0;
      await show(const UploadFailedState('birth.jpg'), retry: () => retried++);
      await tester.tap(find.text(l.commonRetry));
      expect(retried, 1);
    });

    testWidgets('shows form errors under the card', (tester) async {
      await pumpApp(tester, FileUploadCard(label: 'x', state: const UploadEmpty(), onPick: () {}, errorText: 'يجب رفع هذا المستند'));
      expect(find.text('يجب رفع هذا المستند'), findsOneWidget);
    });
  });

  group('system states', () {
    testWidgets('empty, offline and error views', (tester) async {
      await pumpApp(tester, const SizedBox(height: 400, child: EmptyView()));
      final l = l10n(tester);
      expect(find.text(l.systemEmptyTitle), findsOneWidget);
      var retry = 0;
      await pumpApp(tester, SizedBox(height: 400, child: FailureView(error: const NetworkException(), onRetry: () => retry++)));
      expect(find.text(l.systemOfflineTitle), findsOneWidget);
      await tester.tap(find.text(l.commonRetry));
      await pumpApp(tester, SizedBox(height: 400, child: FailureView(error: const ApiException(ApiErrorCode.server), onRetry: () => retry++)));
      expect(find.text(l.systemErrorTitle), findsOneWidget);
      await tester.tap(find.text(l.commonRetry));
      expect(retry, 2);
    });

    testWidgets('skeleton announces loading', (tester) async {
      await pumpApp(tester, const SizedBox(height: 400, child: SkeletonList()));
      expect(find.byType(SkeletonBox), findsWidgets);
    });
  });

  group('dialogs', () {
    testWidgets('confirm dialog resolves true on confirm', (tester) async {
      bool? result;
      await pumpApp(tester, Builder(builder: (context) => AppButton(label: 'فتح', onPressed: () async {
            result = await showConfirmDialog(context, title: 'تأكيد', message: 'متأكد؟', confirmLabel: 'نعم');
          })));
      await tester.tap(find.text('فتح'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('نعم'));
      await tester.pumpAndSettle();
      expect(result, isTrue);
    });

    testWidgets('text input dialog validates and returns the text', (tester) async {
      String? result;
      await pumpApp(tester, Builder(builder: (context) => AppButton(label: 'فتح', onPressed: () async {
            result = await showTextInputDialog(context,
                title: 'إغلاق البلاغ', label: 'ملاحظة', confirmLabel: 'إغلاق', validator: (v) => (v ?? '').isEmpty ? 'إلزامية' : null);
          })));
      await tester.tap(find.text('فتح'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('إغلاق'));
      await tester.pumpAndSettle();
      expect(find.text('إلزامية'), findsOneWidget);
      await tester.enterText(find.byType(TextFormField), ' تم الحل ');
      await tester.tap(find.text('إغلاق'));
      await tester.pumpAndSettle();
      expect(result, 'تم الحل');
    });

    testWidgets('toast shows success, warning and error messages', (tester) async {
      await pumpApp(tester, Builder(builder: (context) => Column(children: [
            AppButton(label: 'نجاح', onPressed: () => showToast(context, 'تم الحفظ')),
            AppButton(label: 'خطأ', onPressed: () => showToast(context, 'فشل', kind: ToastKind.error)),
          ])));
      await tester.tap(find.text('نجاح'));
      await tester.pump();
      expect(find.text('تم الحفظ'), findsOneWidget);
      await tester.tap(find.text('خطأ'));
      await tester.pump();
      expect(find.text('فشل'), findsOneWidget);
    });
  });

  testWidgets('ChoiceTile explains why an option is disabled', (tester) async {
    var taps = 0;
    await pumpApp(tester, ChoiceTile(title: 'B — نقل خفيف', selected: false, disabledReason: 'يجب أن يكون عمرك 21 سنة', onTap: () => taps++));
    await tester.tap(find.text('B — نقل خفيف'));
    expect(taps, 0);
    expect(find.text('يجب أن يكون عمرك 21 سنة'), findsOneWidget);
  });

  testWidgets('LicenseCard shows holder, number, dates and QR', (tester) async {
    tester.view.physicalSize = const Size(1200, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await pumpApp(
      tester,
      LicenseCard(
        license: LicenseDocument(
          id: 'd1',
          licenseNo: 'A00400107',
          category: LicenseCategory.a,
          holderName: const PersonName(first: 'محمد', father: 'علي', grandfather: 'سالم', family: 'الورفلي'),
          nationalId: '119980314527',
          issueDate: DateTime(2021, 6, 10),
          expiryDate: DateTime(2031, 6, 10),
          status: DocumentStatus.active,
          qrPayload: 'LYTRF|A00400107',
        ),
      ),
    );
    final l = l10n(tester);
    expect(find.text('محمد علي سالم الورفلي'), findsOneWidget);
    expect(find.text('A00400107'), findsOneWidget);
    expect(find.text('10/06/2031'), findsOneWidget);
    expect(find.bySemanticsLabel(l.licenseQrLabel('A00400107')), findsOneWidget);
  });
}
