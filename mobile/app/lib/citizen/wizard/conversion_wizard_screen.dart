import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/async_value_view.dart';
import '../../app/providers.dart';
import '../citizen_providers.dart';
import 'document_slot.dart';
import 'license_wizard_controller.dart';

class ConversionState {
  const ConversionState({
    this.initialized = false,
    this.step = 0,
    this.name,
    this.paperNumber = '',
    this.category,
    this.photo = const DocSlot(),
    this.resubmitId,
    this.showErrors = false,
    this.submitting = false,
  });

  final bool initialized;
  final int step;
  final PersonName? name;
  final String paperNumber;
  final LicenseCategory? category;
  final DocSlot photo;
  final String? resubmitId;
  final bool showErrors;
  final bool submitting;

  ConversionState copyWith({
    bool? initialized,
    int? step,
    PersonName? name,
    String? paperNumber,
    LicenseCategory? category,
    DocSlot? photo,
    String? resubmitId,
    bool? showErrors,
    bool? submitting,
  }) =>
      ConversionState(
        initialized: initialized ?? this.initialized,
        step: step ?? this.step,
        name: name ?? this.name,
        paperNumber: paperNumber ?? this.paperNumber,
        category: category ?? this.category,
        photo: photo ?? this.photo,
        resubmitId: resubmitId ?? this.resubmitId,
        showErrors: showErrors ?? this.showErrors,
        submitting: submitting ?? this.submitting,
      );
}

/// Draft of the paper → digital conversion wizard (kept across steps).
class ConversionController extends Notifier<ConversionState> {
  @override
  ConversionState build() => const ConversionState();

  void init(CitizenProfile profile, LicenseRequest? resubmit) {
    if (state.initialized) return;
    final paper = resubmit?.documents.where((d) => d.type == FileType.paperLicense).firstOrNull;
    state = ConversionState(
      initialized: true,
      name: resubmit?.passportName ?? profile.name,
      paperNumber: resubmit?.paperLicenseNumber ?? '',
      category: resubmit?.category,
      photo: paper == null ? const DocSlot() : DocSlot.fromDocument(paper),
      resubmitId: resubmit?.id,
    );
  }

  void set({PersonName? name, String? paperNumber, LicenseCategory? category}) =>
      state = state.copyWith(name: name, paperNumber: paperNumber, category: category);
  void goTo(int step) => state = state.copyWith(step: step, showErrors: false);
  void showErrors() => state = state.copyWith(showErrors: true);
  void setSubmitting(bool v) => state = state.copyWith(submitting: v);

  Future<void> pick(AppLocalizations l, {bool camera = false}) async {
    final picked = await ref.read(filePickerProvider).pick(camera: camera);
    if (picked != null) await _upload(picked, l);
  }

  Future<void> retry(AppLocalizations l) async {
    final p = state.photo.lastPicked;
    if (p != null) await _upload(p, l);
  }

  Future<void> _upload(PickedFile p, AppLocalizations l) => runUpload(
        repo: ref.read(repositoriesProvider).documents,
        type: FileType.paperLicense,
        picked: p,
        l: l,
        emit: (f) => state = state.copyWith(photo: f(state.photo)),
      );
}

final conversionProvider = NotifierProvider.autoDispose<ConversionController, ConversionState>(ConversionController.new);

/// Conversion of a paper licence: data → photo → review (spec §1.3).
class ConversionWizardScreen extends ConsumerWidget {
  const ConversionWizardScreen({super.key, this.resubmitId});
  final String? resubmitId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final ctx = ref.watch(wizardContextProvider);
    final resubmit = resubmitId == null ? null : ref.watch(requestProvider(resubmitId!));
    final state = ref.watch(conversionProvider);
    final combined = switch ((ctx, resubmit)) {
      (AsyncError(:final error, :final stackTrace), _) => AsyncValue<(WizardContext, LicenseRequest?)>.error(error, stackTrace),
      (_, AsyncError(:final error, :final stackTrace)) => AsyncValue<(WizardContext, LicenseRequest?)>.error(error, stackTrace),
      (AsyncData(:final value), null) => AsyncValue.data((value, null)),
      (AsyncData(:final value), AsyncData(value: final r)) => AsyncValue.data((value, r)),
      _ => const AsyncValue<(WizardContext, LicenseRequest?)>.loading(),
    };
    return Scaffold(
      appBar: AppBar(title: Text(resubmitId == null ? l.conversionTitle : l.resubmitTitle)),
      body: SafeArea(
        child: AsyncValueView<(WizardContext, LicenseRequest?)>(
          value: combined,
          onRetry: () => ref.invalidate(wizardContextProvider),
          data: (data) {
            if (!state.initialized) {
              WidgetsBinding.instance.addPostFrameCallback((_) => ref.read(conversionProvider.notifier).init(data.$1.profile, data.$2));
              return const SkeletonList();
            }
            return _ConversionBody(ctx: data.$1);
          },
        ),
      ),
    );
  }
}

class _ConversionBody extends ConsumerStatefulWidget {
  const _ConversionBody({required this.ctx});
  final WizardContext ctx;

  @override
  ConsumerState<_ConversionBody> createState() => _ConversionBodyState();
}

class _ConversionBodyState extends ConsumerState<_ConversionBody> {
  final _form = GlobalKey<FormState>();
  late final ConversionState _initial = ref.read(conversionProvider);
  late final _first = TextEditingController(text: _initial.name?.first);
  late final _father = TextEditingController(text: _initial.name?.father);
  late final _grand = TextEditingController(text: _initial.name?.grandfather);
  late final _family = TextEditingController(text: _initial.name?.family);
  late final _number = TextEditingController(text: _initial.paperNumber);

  ConversionController get _c => ref.read(conversionProvider.notifier);

  @override
  void dispose() {
    for (final c in [_first, _father, _grand, _family, _number]) {
      c.dispose();
    }
    super.dispose();
  }

  void _sync() => _c.set(
        name: PersonName(first: _first.text.trim(), father: _father.text.trim(), grandfather: _grand.text.trim(), family: _family.text.trim()),
        paperNumber: _number.text.trim(),
      );

  String? _categoryBlock(LicenseCategory cat, AppLocalizations l, String? ignore) {
    if (widget.ctx.licenses.any((d) => d.category == cat && d.status == DocumentStatus.active)) return l.categoryHasLicense;
    if (widget.ctx.requests.any((r) => r.category == cat && r.isOpen && r.id != ignore && r.status != RequestStatus.rejected)) {
      return l.categoryHasOpenRequest;
    }
    return null;
  }

  Future<void> _next(ConversionState s) async {
    final l = AppLocalizations.of(context);
    final ok = switch (s.step) {
      0 => (_form.currentState?.validate() ?? false) && s.category != null && _categoryBlock(s.category!, l, s.resubmitId) == null,
      1 => s.photo.file != null,
      _ => true,
    };
    if (!ok) {
      _c.showErrors();
      return;
    }
    if (s.step < 2) {
      _c.goTo(s.step + 1);
      return;
    }
    if (s.submitting) return;
    _c.setSubmitting(true);
    try {
      final draft = LicenseRequestDraft(
        type: RequestType.conversion,
        category: s.category!,
        passportName: s.name!,
        contactPhone: widget.ctx.profile.phone,
        paperLicenseNumber: s.paperNumber,
        documents: [s.photo.toDocument(FileType.paperLicense)!],
      );
      final repo = ref.read(repositoriesProvider).licenseRequests;
      final r = s.resubmitId == null ? await repo.submit(draft) : await repo.resubmit(s.resubmitId!, draft);
      invalidateCitizenData(ref);
      if (mounted) context.go('/submitted?no=${r.requestNo}&id=${r.id}');
    } catch (e) {
      if (mounted) showToast(context, errorMessage(l, e), kind: ToastKind.error);
    } finally {
      if (mounted) _c.setSubmitting(false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final v = Validators(l);
    final s = ref.watch(conversionProvider);
    final t = Theme.of(context).textTheme;
    const gap = SizedBox(height: AppSpacing.lg);

    final body = switch (s.step) {
      0 => Form(
          key: _form,
          autovalidateMode: AutovalidateMode.onUnfocus,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(l.registerSectionName, style: t.titleMedium),
            const SizedBox(height: AppSpacing.sm),
            Row(children: [
              Expanded(child: AppTextField(label: l.fieldFirstName, controller: _first, validator: v.required, onChanged: (_) => _sync())),
              const SizedBox(width: AppSpacing.md),
              Expanded(child: AppTextField(label: l.fieldFatherName, controller: _father, validator: v.required, onChanged: (_) => _sync())),
            ]),
            gap,
            Row(children: [
              Expanded(child: AppTextField(label: l.fieldGrandfatherName, controller: _grand, validator: v.required, onChanged: (_) => _sync())),
              const SizedBox(width: AppSpacing.md),
              Expanded(child: AppTextField(label: l.fieldFamilyName, controller: _family, validator: v.required, onChanged: (_) => _sync())),
            ]),
            gap,
            AppNumberField(label: l.paperLicenseNumber, controller: _number, validator: v.required, allowSeparators: true, maxLength: 20, onChanged: (_) => _sync()),
            gap,
            Text(l.categoryLabel, style: t.titleMedium),
            const SizedBox(height: AppSpacing.sm),
            for (final cat in LicenseCategory.values) ...[
              ChoiceTile(
                title: f.category(cat),
                selected: s.category == cat,
                disabledReason: _categoryBlock(cat, l, s.resubmitId),
                onTap: () => _c.set(category: cat),
              ),
              const SizedBox(height: AppSpacing.sm),
            ],
            if (s.showErrors && s.category == null)
              Text(l.selectCategoryError, style: t.bodySmall?.copyWith(color: AppColors.danger)),
          ]),
        ),
      1 => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          AppCard(
            title: l.photoGuideTitle,
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              for (final (icon, text) in [
                (Icons.wb_sunny_outlined, l.photoGuide1),
                (Icons.flare_outlined, l.photoGuide2),
                (Icons.crop_free, l.photoGuide3),
              ])
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: AppSpacing.xs),
                  child: Row(children: [
                    Icon(icon, color: AppColors.primary, size: AppSizes.icon),
                    const SizedBox(width: AppSpacing.sm),
                    Expanded(child: Text(text, style: t.bodyMedium)),
                  ]),
                ),
            ]),
          ),
          gap,
          FileUploadCard(
            label: l.filePaperLicense,
            state: s.photo.ui,
            onPick: () => _c.pick(l, camera: true),
            onRetry: () => _c.retry(l),
            errorText: s.showErrors && s.photo.file == null ? l.paperPhotoRequired : null,
          ),
        ]),
      _ => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(l.reviewTitle, style: t.titleLarge),
          gap,
          AppCard(
            title: l.convStepData,
            trailing: AppButton(label: l.commonEdit, onPressed: () => _c.goTo(0), variant: AppButtonVariant.text, expand: false),
            child: Column(children: [
              InfoRow(label: l.registerSectionName, value: s.name!.full),
              InfoRow(label: l.paperLicenseNumber, value: s.paperNumber, ltrValue: true),
              InfoRow(label: l.categoryLabel, value: f.category(s.category!)),
            ]),
          ),
          const SizedBox(height: AppSpacing.md),
          AppCard(
            title: l.convStepPhoto,
            trailing: AppButton(label: l.commonEdit, onPressed: () => _c.goTo(1), variant: AppButtonVariant.text, expand: false),
            child: InfoRow(label: l.filePaperLicense, value: s.photo.file?.fileName ?? ''),
          ),
        ]),
    };

    return PopScope(
      canPop: s.step == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _c.goTo(s.step - 1);
      },
      child: Column(children: [
        WizardStepper(steps: [l.convStepData, l.convStepPhoto, l.convStepReview], current: s.step, onBack: () => _c.goTo(s.step - 1)),
        Expanded(child: ListView(padding: const EdgeInsets.all(AppSpacing.lg), children: [body])),
        Padding(
          padding: const EdgeInsets.all(AppSpacing.lg),
          child: AppButton(
            label: s.step == 2 ? l.submitRequest : l.commonNext,
            icon: s.step == 2 ? Icons.send : null,
            loading: s.submitting,
            onPressed: () => _next(s),
          ),
        ),
      ]),
    );
  }
}

/// Confirmation with the request number (spec §0.8: every operation ends with a reference number).
class RequestSubmittedScreen extends StatelessWidget {
  const RequestSubmittedScreen({super.key, required this.requestNo, required this.requestId});
  final String requestNo;
  final String requestId;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.xl),
          children: [
            const SizedBox(height: AppSpacing.xxxl),
            const Icon(Icons.check_circle, color: AppColors.success, size: AppSizes.iconXl),
            const SizedBox(height: AppSpacing.lg),
            Semantics(header: true, child: Text(l.requestSubmittedTitle, style: t.headlineSmall, textAlign: TextAlign.center)),
            const SizedBox(height: AppSpacing.sm),
            Text(l.requestSubmittedBody, style: t.bodyLarge, textAlign: TextAlign.center),
            const SizedBox(height: AppSpacing.xl),
            AppCard(
              child: Column(children: [
                Text(l.requestNumberLabel, style: t.bodySmall),
                SelectableText(requestNo, style: t.headlineSmall, textDirection: TextDirection.ltr),
              ]),
            ),
            const SizedBox(height: AppSpacing.xl),
            AppButton(label: l.trackRequest, icon: Icons.timeline, onPressed: () {
              context.go('/home');
              context.push('/requests/$requestId');
            }),
            const SizedBox(height: AppSpacing.sm),
            AppButton(label: l.backHome, onPressed: () => context.go('/home'), variant: AppButtonVariant.secondary),
          ],
        ),
      ),
    );
  }
}
