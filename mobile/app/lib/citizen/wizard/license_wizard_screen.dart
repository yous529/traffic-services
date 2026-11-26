import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/async_value_view.dart';
import '../../app/providers.dart';
import '../citizen_providers.dart';
import 'license_wizard_controller.dart';

/// New / renewal licence wizard: type & category → personal data → five documents →
/// review & submit (spec §1.3). With [resubmitId] it opens pre-filled from a rejected request.
class LicenseWizardScreen extends ConsumerWidget {
  const LicenseWizardScreen({super.key, required this.type, this.resubmitId});
  final RequestType type;
  final String? resubmitId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final ctx = ref.watch(wizardContextProvider);
    final resubmit = resubmitId == null ? null : ref.watch(requestProvider(resubmitId!));
    final state = ref.watch(licenseWizardProvider);

    final combined = switch ((ctx, resubmit)) {
      (AsyncError(:final error, :final stackTrace), _) => AsyncValue<(WizardContext, LicenseRequest?)>.error(error, stackTrace),
      (_, AsyncError(:final error, :final stackTrace)) => AsyncValue<(WizardContext, LicenseRequest?)>.error(error, stackTrace),
      (AsyncData(:final value), null) => AsyncValue.data((value, null)),
      (AsyncData(:final value), AsyncData(value: final r)) => AsyncValue.data((value, r)),
      _ => const AsyncValue<(WizardContext, LicenseRequest?)>.loading(),
    };

    return Scaffold(
      appBar: AppBar(title: Text(resubmitId == null ? l.wizardTitle : l.resubmitTitle)),
      body: SafeArea(
        child: AsyncValueView<(WizardContext, LicenseRequest?)>(
          value: combined,
          onRetry: () {
            ref.invalidate(wizardContextProvider);
            if (resubmitId != null) ref.invalidate(requestProvider(resubmitId!));
          },
          data: (data) {
            if (!state.initialized) {
              WidgetsBinding.instance.addPostFrameCallback((_) {
                ref.read(licenseWizardProvider.notifier).init(type: type, profile: data.$1.profile, resubmit: data.$2);
              });
              return const SkeletonList();
            }
            return _WizardBody(ctx: data.$1);
          },
        ),
      ),
    );
  }
}

class _WizardBody extends ConsumerStatefulWidget {
  const _WizardBody({required this.ctx});
  final WizardContext ctx;

  @override
  ConsumerState<_WizardBody> createState() => _WizardBodyState();
}

class _WizardBodyState extends ConsumerState<_WizardBody> {
  final _personalForm = GlobalKey<FormState>();

  LicenseWizardController get _c => ref.read(licenseWizardProvider.notifier);

  bool _stepValid(LicenseWizardState s, AppLocalizations l) {
    switch (s.step) {
      case 0:
        final block = s.category == null
            ? 'none'
            : (s.type == RequestType.newLicense
                ? newCategoryBlock(s.category!, widget.ctx, l, ignoreRequestId: s.resubmitId)
                : renewalCategoryBlock(s.category!, widget.ctx, l, ignoreRequestId: s.resubmitId));
        return block == null && (s.type == RequestType.newLicense || s.renewLicenseNo != null);
      case 1:
        return _personalForm.currentState?.validate() ?? false;
      case 2:
        for (final t in kLicenseDocTypes) {
          final slot = s.slot(t);
          if (slot.file == null) return false;
          if ((t == FileType.birthCert || t == FileType.criminalRecordCert) && slot.issueDate == null) return false;
          if (t == FileType.criminalRecordCert && slot.certNumber.trim().isEmpty) return false;
          if (expiryErrorFor(t, slot.issueDate, l) != null) return false;
        }
        return true;
      default:
        return true;
    }
  }

  String? expiryErrorFor(FileType t, DateTime? d, AppLocalizations l) {
    if (d == null) return null;
    final days = daysSince(d);
    if (t == FileType.birthCert && days > widget.ctx.settings.birthCertValidityDays) return l.birthCertExpired;
    if (t == FileType.criminalRecordCert && days > widget.ctx.settings.criminalCertValidityDays) return l.criminalCertExpired;
    return null;
  }

  Future<void> _next(LicenseWizardState s) async {
    final l = AppLocalizations.of(context);
    if (!_stepValid(s, l)) {
      _c.setShowErrors(true);
      return;
    }
    if (s.step < 3) {
      _c.goTo(s.step + 1);
      return;
    }
    await _submit();
  }

  Future<void> _submit() async {
    final l = AppLocalizations.of(context);
    final s = ref.read(licenseWizardProvider);
    if (s.submitting) return;
    _c.setSubmitting(true);
    try {
      final repo = ref.read(repositoriesProvider).licenseRequests;
      final draft = _c.toDraft();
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
    final s = ref.watch(licenseWizardProvider);
    final steps = [l.wizardStepType, l.wizardStepPersonal, l.wizardStepDocuments, l.wizardStepReview];
    final body = switch (s.step) {
      0 => _TypeStep(ctx: widget.ctx, state: s),
      1 => _PersonalStep(ctx: widget.ctx, state: s, formKey: _personalForm),
      2 => _DocumentsStep(state: s, expiryError: (t, d) => expiryErrorFor(t, d, l)),
      _ => _ReviewStep(ctx: widget.ctx, state: s),
    };
    return PopScope(
      canPop: s.step == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _c.goTo(s.step - 1);
      },
      child: Column(
        children: [
          WizardStepper(steps: steps, current: s.step, onBack: () => _c.goTo(s.step - 1)),
          Expanded(child: ListView(padding: const EdgeInsets.all(AppSpacing.lg), children: [body])),
          Padding(
            padding: const EdgeInsets.all(AppSpacing.lg),
            child: AppButton(
              label: s.step == 3 ? l.submitRequest : l.commonNext,
              icon: s.step == 3 ? Icons.send : null,
              loading: s.submitting,
              onPressed: () => _next(s),
            ),
          ),
        ],
      ),
    );
  }
}

class _TypeStep extends ConsumerWidget {
  const _TypeStep({required this.ctx, required this.state});
  final WizardContext ctx;
  final LicenseWizardState state;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final c = ref.read(licenseWizardProvider.notifier);
    const gap = SizedBox(height: AppSpacing.sm);
    final isNew = state.type == RequestType.newLicense;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (state.resubmitId == null) ...[
          Semantics(header: true, child: Text(l.requestTypeLabel, style: Theme.of(context).textTheme.titleMedium)),
          gap,
          ChoiceTile(title: l.typeNew, selected: isNew, onTap: () => c.setType(RequestType.newLicense)),
          gap,
          ChoiceTile(title: l.typeRenewal, selected: !isNew, onTap: () => c.setType(RequestType.renewal)),
          const SizedBox(height: AppSpacing.xl),
        ],
        Semantics(
          header: true,
          child: Text(isNew ? l.categoryLabel : l.renewLicenseLabel, style: Theme.of(context).textTheme.titleMedium),
        ),
        gap,
        for (final cat in LicenseCategory.values) ...[
          if (isNew)
            ChoiceTile(
              title: f.category(cat),
              selected: state.category == cat,
              disabledReason: newCategoryBlock(cat, ctx, l, ignoreRequestId: state.resubmitId),
              onTap: () => c.setCategory(cat),
            )
          else ...[
            for (final doc in ctx.licenses.where((d) => d.category == cat && d.status != DocumentStatus.replaced))
              Padding(
                padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                child: ChoiceTile(
                  title: f.category(cat),
                  subtitle: '${l.licenseNo}: ${doc.licenseNo} • ${l.licenseExpiryDate}: ${f.date(doc.expiryDate)}',
                  selected: state.renewLicenseNo == doc.licenseNo,
                  disabledReason: renewalCategoryBlock(cat, ctx, l, ignoreRequestId: state.resubmitId),
                  onTap: () => c.selectRenewal(doc),
                ),
              ),
            if (!ctx.licenses.any((d) => d.category == cat && d.status != DocumentStatus.replaced))
              ChoiceTile(title: f.category(cat), selected: false, disabledReason: l.categoryNoLicense, onTap: () {}),
          ],
          gap,
        ],
        if (state.showErrors && (state.category == null || (!isNew && state.renewLicenseNo == null)))
          Text(l.selectCategoryError, style: Theme.of(context).textTheme.bodySmall?.copyWith(color: AppColors.danger)),
      ],
    );
  }
}

class _PersonalStep extends ConsumerStatefulWidget {
  const _PersonalStep({required this.ctx, required this.state, required this.formKey});
  final WizardContext ctx;
  final LicenseWizardState state;
  final GlobalKey<FormState> formKey;

  @override
  ConsumerState<_PersonalStep> createState() => _PersonalStepState();
}

class _PersonalStepState extends ConsumerState<_PersonalStep> {
  late final _first = TextEditingController(text: widget.state.passportName?.first);
  late final _father = TextEditingController(text: widget.state.passportName?.father);
  late final _grand = TextEditingController(text: widget.state.passportName?.grandfather);
  late final _family = TextEditingController(text: widget.state.passportName?.family);
  late final _phone = TextEditingController(text: widget.state.contactPhone);

  @override
  void dispose() {
    for (final c in [_first, _father, _grand, _family, _phone]) {
      c.dispose();
    }
    super.dispose();
  }

  void _sync() {
    ref.read(licenseWizardProvider.notifier)
      ..setPassportName(PersonName(first: _first.text.trim(), father: _father.text.trim(), grandfather: _grand.text.trim(), family: _family.text.trim()))
      ..setContactPhone(_phone.text.trim());
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final v = Validators(l);
    final p = widget.ctx.profile;
    const gap = SizedBox(height: AppSpacing.lg);
    return Form(
      key: widget.formKey,
      autovalidateMode: AutovalidateMode.onUnfocus,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          AppCard(
            title: l.personalData,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(l.personalReadOnlyNote, style: Theme.of(context).textTheme.bodySmall),
                const SizedBox(height: AppSpacing.sm),
                InfoRow(label: l.registerSectionName, value: p.name.full),
                InfoRow(label: l.fieldNationalId, value: p.nationalId, ltrValue: true),
                InfoRow(label: l.genderLabel, value: f.gender(p.gender)),
                InfoRow(label: l.fieldBirthDate, value: f.date(p.birthDate)),
                InfoRow(label: l.fieldCity, value: p.city),
              ],
            ),
          ),
          SectionTitle(l.passportNameTitle),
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
          AppNumberField(label: l.contactPhone, controller: _phone, validator: v.phone, maxLength: 10, onChanged: (_) => _sync()),
        ],
      ),
    );
  }
}

class _DocumentsStep extends ConsumerWidget {
  const _DocumentsStep({required this.state, required this.expiryError});
  final LicenseWizardState state;
  final String? Function(FileType, DateTime?) expiryError;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final c = ref.read(licenseWizardProvider.notifier);
    final today = Clock.today();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AppBanner(tone: Tone.primary, message: l.docsHint),
        const SizedBox(height: AppSpacing.lg),
        for (final t in kLicenseDocTypes) ...[
          Builder(builder: (context) {
            final slot = state.slot(t);
            final needsDate = t == FileType.birthCert || t == FileType.criminalRecordCert;
            final expired = expiryError(t, slot.issueDate);
            String? error = expired;
            if (state.showErrors && error == null) {
              if (slot.file == null) {
                error = l.docMissing;
              } else if (needsDate && slot.issueDate == null) {
                error = '${l.docIssueDate}: ${l.vDate}';
              } else if (t == FileType.criminalRecordCert && slot.certNumber.trim().isEmpty) {
                error = '${l.docCertNumber}: ${l.vRequired}';
              }
            }
            return FileUploadCard(
              key: ValueKey('upload-${t.wire}'),
              label: f.fileType(t),
              state: slot.ui,
              onPick: () => c.pick(t, l),
              onRetry: () => c.retry(t, l),
              errorText: error,
              extra: !needsDate
                  ? null
                  : Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        if (t == FileType.criminalRecordCert) ...[
                          _CertNumberField(
                            initial: slot.certNumber,
                            onChanged: (v) => c.updateSlot(t, (s) => s.copyWith(certNumber: v)),
                          ),
                          const SizedBox(height: AppSpacing.md),
                        ],
                        AppDateField(
                          key: ValueKey('date-${t.wire}'),
                          label: l.docIssueDate,
                          initialValue: slot.issueDate,
                          lastDate: today,
                          firstDate: DateTime(today.year - 10),
                          onChanged: (d) => c.updateSlot(t, (s) => s.copyWith(issueDate: d)),
                        ),
                      ],
                    ),
            );
          }),
          const SizedBox(height: AppSpacing.md),
        ],
      ],
    );
  }
}

class _CertNumberField extends StatefulWidget {
  const _CertNumberField({required this.initial, required this.onChanged});
  final String initial;
  final ValueChanged<String> onChanged;

  @override
  State<_CertNumberField> createState() => _CertNumberFieldState();
}

class _CertNumberFieldState extends State<_CertNumberField> {
  late final _c = TextEditingController(text: widget.initial);

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AppNumberField(
        label: AppLocalizations.of(context).docCertNumber,
        controller: _c,
        allowSeparators: true,
        maxLength: 20,
        onChanged: widget.onChanged,
      );
}

class _ReviewStep extends ConsumerWidget {
  const _ReviewStep({required this.ctx, required this.state});
  final WizardContext ctx;
  final LicenseWizardState state;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final c = ref.read(licenseWizardProvider.notifier);
    Widget editButton(int step) => AppButton(label: l.commonEdit, onPressed: () => c.goTo(step), variant: AppButtonVariant.text, expand: false);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(l.reviewTitle, style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: AppSpacing.lg),
        AppCard(
          title: l.wizardStepType,
          trailing: editButton(0),
          child: Column(children: [
            InfoRow(label: l.requestTypeLabel, value: f.requestType(state.type)),
            InfoRow(label: l.categoryLabel, value: f.category(state.category!)),
            if (state.renewLicenseNo != null) InfoRow(label: l.renewLicenseLabel, value: state.renewLicenseNo!, ltrValue: true),
          ]),
        ),
        const SizedBox(height: AppSpacing.md),
        AppCard(
          title: l.wizardStepPersonal,
          trailing: editButton(1),
          child: Column(children: [
            InfoRow(label: l.fieldNationalId, value: ctx.profile.nationalId, ltrValue: true),
            InfoRow(label: l.passportNameTitle, value: state.passportName!.full),
            InfoRow(label: l.contactPhone, value: state.contactPhone, ltrValue: true),
          ]),
        ),
        const SizedBox(height: AppSpacing.md),
        AppCard(
          title: l.wizardStepDocuments,
          trailing: editButton(2),
          child: Column(children: [
            for (final t in kLicenseDocTypes)
              InfoRow(
                label: f.fileType(t),
                value: [
                  state.slot(t).file?.fileName ?? '',
                  if (state.slot(t).issueDate != null) f.date(state.slot(t).issueDate!),
                  if (state.slot(t).certNumber.isNotEmpty) state.slot(t).certNumber,
                ].join(' • '),
              ),
          ]),
        ),
      ],
    );
  }
}
