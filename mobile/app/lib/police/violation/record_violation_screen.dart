import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/async_value_view.dart';
import '../../app/providers.dart';
import '../../shared/law_providers.dart';
import '../police_providers.dart';

class ViolationDraft {
  const ViolationDraft({
    this.step = 0,
    this.holder,
    this.plate = '',
    this.article,
    this.location,
    this.locating = false,
    this.notes = '',
    this.showErrors = false,
    this.submitting = false,
    this.result,
  });

  final int step;
  final LicenseDocument? holder;
  final String plate;
  final LawArticle? article;
  final GeoPoint? location;
  final bool locating;
  final String notes;
  final bool showErrors;
  final bool submitting;
  final Violation? result;

  ViolationDraft copyWith({
    int? step,
    LicenseDocument? holder,
    bool clearHolder = false,
    String? plate,
    LawArticle? article,
    GeoPoint? location,
    bool? locating,
    String? notes,
    bool? showErrors,
    bool? submitting,
    Violation? result,
  }) =>
      ViolationDraft(
        step: step ?? this.step,
        holder: clearHolder ? null : (holder ?? this.holder),
        plate: plate ?? this.plate,
        article: article ?? this.article,
        location: location ?? this.location,
        locating: locating ?? this.locating,
        notes: notes ?? this.notes,
        showErrors: showErrors ?? this.showErrors,
        submitting: submitting ?? this.submitting,
        result: result ?? this.result,
      );
}

/// Draft of «تسجيل مخالفة», kept across steps.
class ViolationController extends Notifier<ViolationDraft> {
  @override
  ViolationDraft build() => const ViolationDraft();

  void setHolder(LicenseDocument? d) => state = d == null ? state.copyWith(clearHolder: true) : state.copyWith(holder: d);
  void setPlate(String p) => state = state.copyWith(plate: p);
  void setArticle(LawArticle a) => state = state.copyWith(article: a);
  void setNotes(String n) => state = state.copyWith(notes: n);
  void goTo(int s) => state = state.copyWith(step: s, showErrors: false);
  void showErrors() => state = state.copyWith(showErrors: true);

  /// The location is captured automatically (spec §2.2).
  Future<void> locate() async {
    state = state.copyWith(locating: true);
    final p = await ref.read(locationServiceProvider).current();
    state = ViolationDraft(
      step: state.step,
      holder: state.holder,
      plate: state.plate,
      article: state.article,
      location: p,
      notes: state.notes,
      showErrors: state.showErrors,
    );
  }

  Future<void> submit() async {
    final s = state;
    if (s.submitting) return;
    state = s.copyWith(submitting: true);
    try {
      final v = await ref.read(repositoriesProvider).violations.record(ViolationInput(
            holderName: s.holder!.holderName,
            nationalId: s.holder!.nationalId,
            licenseNo: s.holder!.licenseNo,
            plateNo: s.plate.trim().isEmpty ? null : s.plate.trim(),
            articleId: s.article!.id,
            location: s.location!,
            notes: s.notes.trim(),
          ));
      state = state.copyWith(submitting: false, result: v);
    } catch (_) {
      state = state.copyWith(submitting: false);
      rethrow;
    }
  }
}

final violationDraftProvider = NotifierProvider.autoDispose<ViolationController, ViolationDraft>(ViolationController.new);

/// «تسجيل مخالفة»: holder & violation type → officer notes → review & confirm → success (spec §2.2).
class RecordViolationScreen extends ConsumerStatefulWidget {
  const RecordViolationScreen({super.key, this.prefillNumber});

  /// Licence number from the lookup result («معبأ ببيانات صاحب الوثيقة»).
  final String? prefillNumber;

  @override
  ConsumerState<RecordViolationScreen> createState() => _RecordViolationScreenState();
}

class _RecordViolationScreenState extends ConsumerState<RecordViolationScreen> {
  ViolationController get _c => ref.read(violationDraftProvider.notifier);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted) return;
      _c.locate();
      final n = widget.prefillNumber;
      if (n != null) {
        final r = await ref.read(repositoriesProvider).documents.lookupByNumber(n).catchError((_) => const LookupNotFound());
        if (r is LookupFound && mounted) _c.setHolder(r.license);
      }
    });
  }

  Future<void> _next(ViolationDraft d) async {
    final l = AppLocalizations.of(context);
    if (d.step == 0 && (d.holder == null || d.article == null || d.location == null)) {
      _c.showErrors();
      return;
    }
    if (d.step < 2) {
      _c.goTo(d.step + 1);
      return;
    }
    final f = Fmt(l);
    final ok = await showConfirmDialog(
      context,
      title: l.confirmRecordTitle,
      message: l.confirmRecordBody(d.article!.title, f.money(d.article!.fine), d.holder!.holderName.full),
      confirmLabel: l.recordSubmit,
    );
    if (!ok) return;
    try {
      await _c.submit();
      invalidatePoliceData(ref);
    } catch (e) {
      if (mounted) showToast(context, errorMessage(l, e), kind: ToastKind.error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final d = ref.watch(violationDraftProvider);
    if (d.result != null) return _Recorded(violation: d.result!);
    final body = switch (d.step) {
      0 => _HolderStep(draft: d),
      1 => _NotesStep(draft: d),
      _ => _ReviewStep(draft: d),
    };
    return PopScope(
      canPop: d.step == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _c.goTo(d.step - 1);
      },
      child: Scaffold(
        appBar: AppBar(title: Text(l.cardRecordViolation)),
        body: SafeArea(
          child: Column(children: [
            WizardStepper(steps: [l.vStepHolder, l.vStepNotes, l.vStepReview], current: d.step, onBack: () => _c.goTo(d.step - 1)),
            Expanded(child: body),
            Padding(
              padding: const EdgeInsets.all(AppSpacing.lg),
              child: AppButton(
                label: d.step == 2 ? l.recordSubmit : l.commonNext,
                icon: d.step == 2 ? Icons.check : null,
                loading: d.submitting,
                onPressed: () => _next(d),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}

class _HolderStep extends ConsumerStatefulWidget {
  const _HolderStep({required this.draft});
  final ViolationDraft draft;

  @override
  ConsumerState<_HolderStep> createState() => _HolderStepState();
}

class _HolderStepState extends ConsumerState<_HolderStep> {
  final _search = TextEditingController();
  late final _plate = TextEditingController(text: widget.draft.plate);
  final _typeQuery = TextEditingController();
  String _typeFilter = '';
  bool _searching = false;
  String? _searchError;

  @override
  void dispose() {
    _search.dispose();
    _plate.dispose();
    _typeQuery.dispose();
    super.dispose();
  }

  Future<void> _findHolder() async {
    final l = AppLocalizations.of(context);
    final q = _search.text.trim();
    if (q.isEmpty) {
      setState(() => _searchError = l.lookupEmptyQuery);
      return;
    }
    setState(() {
      _searching = true;
      _searchError = null;
    });
    try {
      final r = await ref.read(repositoriesProvider).documents.lookupByNumber(q.toUpperCase());
      if (!mounted) return;
      if (r is LookupFound) {
        ref.read(violationDraftProvider.notifier).setHolder(r.license);
      } else {
        setState(() => _searchError = l.resultNotFoundHint);
      }
    } catch (e) {
      if (mounted) setState(() => _searchError = errorMessage(l, e));
    } finally {
      if (mounted) setState(() => _searching = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    final d = widget.draft;
    final c = ref.read(violationDraftProvider.notifier);
    final laws = ref.watch(lawsProvider((query: '', topic: null)));

    return ListView(
      padding: const EdgeInsets.all(AppSpacing.lg),
      children: [
        // Holder.
        AppCard(
          title: l.holderSection,
          trailing: d.holder == null
              ? null
              : AppButton(label: l.changeHolder, variant: AppButtonVariant.text, expand: false, onPressed: () => c.setHolder(null)),
          child: d.holder == null
              ? Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Text(l.holderNotSelected, style: t.bodyMedium),
                  const SizedBox(height: AppSpacing.md),
                  AppTextField(label: l.lookupField, controller: _search, ltr: true),
                  const SizedBox(height: AppSpacing.sm),
                  AppButton(label: l.lookupAction, icon: Icons.search, variant: AppButtonVariant.secondary, loading: _searching, onPressed: _findHolder),
                  if (_searchError != null || (d.showErrors && d.holder == null)) ...[
                    const SizedBox(height: AppSpacing.sm),
                    Text(_searchError ?? l.selectHolderError, style: t.bodyMedium?.copyWith(color: AppColors.danger)),
                  ],
                ])
              : Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  TitleRow(title: Text(d.holder!.holderName.full, style: t.titleLarge), trailing: StatusBadge(d.holder!.status.def(l))),
                  InfoRow(label: l.fieldNationalId, value: d.holder!.nationalId, ltrValue: true),
                  InfoRow(label: l.licenseNo, value: d.holder!.licenseNo, ltrValue: true),
                  InfoRow(label: l.licenseCategory, value: f.category(d.holder!.category)),
                ]),
        ),
        const SizedBox(height: AppSpacing.lg),
        AppTextField(label: '${l.plateNo} (${l.commonOptional})', controller: _plate, ltr: true, onChanged: c.setPlate),
        const SizedBox(height: AppSpacing.lg),

        // Violation type: searchable list bound to the law articles.
        AppCard(
          title: l.violationTypeLabel,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            TextField(
              controller: _typeQuery,
              decoration: InputDecoration(hintText: l.searchViolationType, prefixIcon: const Icon(Icons.search)),
              onChanged: (v) => setState(() => _typeFilter = v.trim()),
            ),
            const SizedBox(height: AppSpacing.md),
            SizedBox(
              height: AppSizes.mapHeight,
              child: AsyncValueView<List<LawArticle>>(
                value: laws,
                onRetry: () => ref.invalidate(lawsProvider((query: '', topic: null))),
                data: (all) {
                  final list = all.where((a) => _typeFilter.isEmpty || '${a.number} ${a.title}'.contains(_typeFilter)).toList();
                  if (list.isEmpty) return EmptyView(icon: Icons.search_off, message: l.lawsEmpty);
                  return ListView.separated(
                    itemCount: list.length,
                    separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.sm),
                    itemBuilder: (_, i) => ChoiceTile(
                      title: list[i].title,
                      subtitle: '${l.articleLabel('${list[i].number}')} • ${f.money(list[i].fine)}',
                      selected: d.article?.id == list[i].id,
                      onTap: () => c.setArticle(list[i]),
                    ),
                  );
                },
              ),
            ),
            if (d.showErrors && d.article == null) ...[
              const SizedBox(height: AppSpacing.sm),
              Text(l.selectTypeError, style: t.bodyMedium?.copyWith(color: AppColors.danger)),
            ],
          ]),
        ),
        const SizedBox(height: AppSpacing.lg),
        AppCard(
          child: Column(children: [
            // The fine is never typed in: it comes from the selected article (spec §0.8).
            InfoRow(label: l.fineReadOnly, value: d.article == null ? l.commonNone : f.money(d.article!.fine)),
            InfoRow(
              label: l.locationAuto,
              value: d.locating
                  ? l.locating
                  : d.location == null
                      ? l.locationUnavailable
                      : '${d.location!.lat.toStringAsFixed(5)}, ${d.location!.lng.toStringAsFixed(5)}',
              ltrValue: d.location != null && !d.locating,
            ),
            if (!d.locating && d.location == null)
              AppButton(label: l.commonRetry, icon: Icons.my_location, variant: AppButtonVariant.text, onPressed: c.locate),
          ]),
        ),
      ],
    );
  }
}

class _NotesStep extends ConsumerStatefulWidget {
  const _NotesStep({required this.draft});
  final ViolationDraft draft;

  @override
  ConsumerState<_NotesStep> createState() => _NotesStepState();
}

class _NotesStepState extends ConsumerState<_NotesStep> {
  late final _notes = TextEditingController(text: widget.draft.notes);

  @override
  void dispose() {
    _notes.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return ListView(padding: const EdgeInsets.all(AppSpacing.lg), children: [
      AppTextField(
        label: '${l.officerNotes} (${l.commonOptional})',
        controller: _notes,
        maxLines: 6,
        onChanged: ref.read(violationDraftProvider.notifier).setNotes,
      ),
    ]);
  }
}

class _ReviewStep extends StatelessWidget {
  const _ReviewStep({required this.draft});
  final ViolationDraft draft;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final d = draft;
    return ListView(padding: const EdgeInsets.all(AppSpacing.lg), children: [
      AppCard(
        title: l.reviewTitle,
        child: Column(children: [
          InfoRow(label: l.holderSection, value: d.holder!.holderName.full),
          InfoRow(label: l.fieldNationalId, value: d.holder!.nationalId, ltrValue: true),
          InfoRow(label: l.licenseNo, value: d.holder!.licenseNo, ltrValue: true),
          if (d.plate.trim().isNotEmpty) InfoRow(label: l.plateNo, value: d.plate.trim(), ltrValue: true),
          InfoRow(label: l.violationTypeLabel, value: d.article!.title),
          InfoRow(label: l.lawArticle, value: l.articleLabel('${d.article!.number}')),
          InfoRow(label: l.fineReadOnly, value: f.money(d.article!.fine)),
          InfoRow(label: l.locationAuto, value: '${d.location!.lat.toStringAsFixed(5)}, ${d.location!.lng.toStringAsFixed(5)}', ltrValue: true),
          if (d.notes.trim().isNotEmpty) InfoRow(label: l.officerNotes, value: d.notes.trim()),
        ]),
      ),
    ]);
  }
}

class _Recorded extends StatelessWidget {
  const _Recorded({required this.violation});
  final Violation violation;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: Text(l.cardRecordViolation), automaticallyImplyLeading: false),
      body: ListView(padding: const EdgeInsets.all(AppSpacing.xl), children: [
        const SizedBox(height: AppSpacing.xl),
        const Icon(Icons.check_circle, color: AppColors.success, size: AppSizes.iconXl),
        const SizedBox(height: AppSpacing.lg),
        Semantics(header: true, child: Text(l.violationRecordedTitle, style: t.headlineSmall, textAlign: TextAlign.center)),
        const SizedBox(height: AppSpacing.xl),
        AppCard(
          child: Column(children: [
            Text(l.violationNo, style: t.bodyMedium),
            SelectableText(violation.violationNo, style: t.displaySmall, textDirection: TextDirection.ltr),
            const SizedBox(height: AppSpacing.md),
            Text(l.amount, style: t.bodyMedium),
            Text(f.money(violation.amount), style: t.headlineSmall),
          ]),
        ),
        const SizedBox(height: AppSpacing.xl),
        AppButton(label: l.backHome, onPressed: () => context.go('/home')),
      ]),
    );
  }
}
