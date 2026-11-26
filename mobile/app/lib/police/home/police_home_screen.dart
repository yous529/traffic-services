import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:traffic_core/traffic_core.dart';

import '../police_providers.dart';

/// Officer home: quick lookup on top, three action cards, then «ملخص اليوم» (spec §2.2).
class PoliceHomeScreen extends ConsumerStatefulWidget {
  const PoliceHomeScreen({super.key});

  @override
  ConsumerState<PoliceHomeScreen> createState() => _PoliceHomeScreenState();
}

class _PoliceHomeScreenState extends ConsumerState<PoliceHomeScreen> {
  final _form = GlobalKey<FormState>();
  final _query = TextEditingController();

  @override
  void dispose() {
    _query.dispose();
    super.dispose();
  }

  void _lookup() {
    if (!(_form.currentState?.validate() ?? false)) return;
    context.push('/lookup?number=${Uri.encodeComponent(_query.text.trim().toUpperCase())}');
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    final session = ref.watch(officerSessionProvider).asData?.value;
    final newCount =
        ref.watch(incomingIncidentsProvider).asData?.value.where((i) => i.status == IncidentStatus.newReport).length ?? 0;
    final summary = ref.watch(dailySummaryProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(session?.officer.unitName ?? l.policeAppTitle),
        automaticallyImplyLeading: false,
        actions: [
          AppIconButton(icon: Icons.account_circle_outlined, label: l.accountTitle, color: AppColors.surface, onPressed: () => context.push('/account')),
          const SizedBox(width: AppSpacing.sm),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          invalidatePoliceData(ref);
          await ref.read(incomingIncidentsProvider.future);
        },
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          children: [
            AppCard(
              title: l.quickLookup,
              child: Form(
                key: _form,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    AppButton(label: l.scanLicense, icon: Icons.qr_code_scanner, onPressed: () => context.push('/scan')),
                    const SizedBox(height: AppSpacing.lg),
                    AppTextField(
                      label: l.lookupField,
                      controller: _query,
                      ltr: true,
                      validator: (v) => (v ?? '').trim().isEmpty ? l.lookupEmptyQuery : null,
                      textInputAction: TextInputAction.search,
                    ),
                    const SizedBox(height: AppSpacing.md),
                    AppButton(label: l.lookupAction, icon: Icons.search, variant: AppButtonVariant.secondary, onPressed: _lookup),
                  ],
                ),
              ),
            ),
            const SizedBox(height: AppSpacing.lg),
            _ActionCard(icon: Icons.edit_document, label: l.cardRecordViolation, onTap: () => context.push('/violation/new')),
            const SizedBox(height: AppSpacing.md),
            _ActionCard(
              icon: Icons.car_crash_outlined,
              label: l.cardIncoming,
              badge: newCount > 0 ? l.newCountLabel('$newCount') : null,
              onTap: () => context.push('/incidents'),
            ),
            const SizedBox(height: AppSpacing.md),
            _ActionCard(icon: Icons.menu_book_outlined, label: l.serviceLaws, onTap: () => context.push('/laws')),
            SectionTitle(l.todaySummary),
            summary.when(
              skipLoadingOnRefresh: false,
              loading: () => const Row(children: [
                Expanded(child: SkeletonBox(height: AppSizes.skeletonBlock)),
                SizedBox(width: AppSpacing.md),
                Expanded(child: SkeletonBox(height: AppSizes.skeletonBlock)),
              ]),
              error: (e, _) => SizedBox(height: AppSizes.mapHeight, child: FailureView(error: e, onRetry: () => ref.invalidate(dailySummaryProvider))),
              data: (s) => Row(children: [
                Expanded(child: _Kpi(label: l.summaryViolations, value: s.violationsRecorded)),
                const SizedBox(width: AppSpacing.md),
                Expanded(child: _Kpi(label: l.summaryIncidents, value: s.incidentsHandled)),
              ]),
            ),
            const SizedBox(height: AppSpacing.lg),
            Text(session?.officer.fullName ?? '', style: t.bodyMedium, textAlign: TextAlign.center),
          ],
        ),
      ),
    );
  }
}

class _ActionCard extends StatelessWidget {
  const _ActionCard({required this.icon, required this.label, required this.onTap, this.badge});
  final IconData icon;
  final String label;
  final String? badge;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return AppCard(
      onTap: onTap,
      child: Semantics(
        button: true,
        label: badge == null ? label : '$label، $badge',
        excludeSemantics: true,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: AppSizes.touchPolice),
          child: Row(children: [
            Icon(icon, color: AppColors.police, size: AppSizes.iconLg),
            const SizedBox(width: AppSpacing.lg),
            Expanded(child: Text(label, style: t.titleLarge)),
            if (badge != null)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.xs),
                decoration: BoxDecoration(color: AppColors.accent, borderRadius: BorderRadius.circular(AppRadius.pill)),
                child: Text(badge!, style: t.labelLarge?.copyWith(color: AppColors.text)),
              ),
            const SizedBox(width: AppSpacing.sm),
            const Icon(Icons.chevron_left, color: AppColors.text),
          ]),
        ),
      ),
    );
  }
}

class _Kpi extends StatelessWidget {
  const _Kpi({required this.label, required this.value});
  final String label;
  final int value;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return AppCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('$value', style: t.displaySmall),
        Text(label, style: t.bodyMedium),
      ]),
    );
  }
}
