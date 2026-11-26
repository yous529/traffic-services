import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/providers.dart';
import '../citizen_providers.dart';
import '../shell/citizen_shell.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    final session = ref.watch(sessionProvider).asData?.value;
    final requests = ref.watch(myRequestsProvider);
    final violations = ref.watch(myViolationsProvider);

    final services = <(IconData, String, String)>[
      (Icons.add_card_outlined, l.serviceNew, '/wizard?type=NEW'),
      (Icons.autorenew, l.serviceRenewal, '/wizard?type=RENEWAL'),
      (Icons.swap_horiz, l.serviceConversion, '/conversion'),
      (Icons.event_outlined, l.serviceExams, '/exams'),
      (Icons.menu_book_outlined, l.serviceLaws, '/laws'),
      (Icons.receipt_long_outlined, l.serviceViolations, '/violations'),
    ];

    return Scaffold(
      appBar: tabAppBar(context, l.tabHome),
      body: RefreshIndicator(
        onRefresh: () async {
          invalidateCitizenData(ref);
          await ref.read(myRequestsProvider.future);
        },
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          children: [
            Semantics(
              header: true,
              child: Text(l.greeting(session?.profile.name.first ?? ''), style: t.headlineSmall),
            ),
            const SizedBox(height: AppSpacing.lg),
            _ActiveRequestCard(value: requests, onRetry: () => ref.invalidate(myRequestsProvider)),
            SectionTitle(l.servicesTitle),
            GridView.count(
              crossAxisCount: 3,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: AppSpacing.md,
              crossAxisSpacing: AppSpacing.md,
              childAspectRatio: 0.95,
              children: [
                for (final (icon, label, route) in services)
                  AppCard(
                    padding: const EdgeInsets.all(AppSpacing.sm),
                    onTap: () => route == '/violations' ? context.go(route) : context.push(route),
                    child: Semantics(
                      button: true,
                      label: label,
                      excludeSemantics: true,
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(icon, color: AppColors.primary, size: AppSizes.iconLg),
                          const SizedBox(height: AppSpacing.sm),
                          Text(label, style: t.labelMedium, textAlign: TextAlign.center, maxLines: 2),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: AppSpacing.xl),
            AppButton(
              label: l.reportIncident,
              icon: Icons.car_crash_outlined,
              variant: AppButtonVariant.danger,
              onPressed: () => context.push('/incident'),
            ),
            const SizedBox(height: AppSpacing.lg),
            violations.maybeWhen(
              data: (list) {
                final unpaid = list.where((v) => v.status == ViolationStatus.unpaid).fold<double>(0, (s, v) => s + v.amount);
                if (unpaid <= 0) return const SizedBox.shrink();
                return AppBanner(
                  tone: Tone.warning,
                  icon: Icons.warning_amber_rounded,
                  message: l.unpaidAlert(Fmt(l).money(unpaid)),
                  action: Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: AppButton(label: l.viewViolations, onPressed: () => context.go('/violations'), variant: AppButtonVariant.text, expand: false),
                  ),
                );
              },
              orElse: () => const SizedBox.shrink(),
            ),
          ],
        ),
      ),
    );
  }
}

class _ActiveRequestCard extends StatelessWidget {
  const _ActiveRequestCard({required this.value, required this.onRetry});
  final AsyncValue<List<LicenseRequest>> value;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    return AppCard(
      title: l.activeRequestTitle,
      child: value.when(
        skipLoadingOnRefresh: false,
        loading: () => const Column(children: [SkeletonBox(), SizedBox(height: AppSpacing.sm), SkeletonBox(width: AppSizes.skeletonBlock)]),
        error: (e, _) => SizedBox(height: AppSizes.mapHeight / 1.5, child: FailureView(error: e, onRetry: onRetry)),
        data: (all) {
          final r = activeRequest(all);
          if (r == null) {
            return Text(l.noActiveRequest, style: t.bodyMedium?.copyWith(color: AppColors.textMuted));
          }
          final path = kRequestPaths[r.type]!;
          final index = pathIndex(r.type, r.status);
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TitleRow(title: Text(f.requestType(r.type), style: t.titleMedium), trailing: StatusBadge(r.status.def(l))),
              const SizedBox(height: AppSpacing.xs),
              Text(f.category(r.category), style: t.bodyMedium),
              const SizedBox(height: AppSpacing.md),
              Semantics(
                label: l.requestProgress('${index + 1}', '${path.length}'),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(AppRadius.pill),
                  child: LinearProgressIndicator(value: (index + 1) / path.length, minHeight: AppSizes.progressBar),
                ),
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(l.requestProgress('${index + 1}', '${path.length}'), style: t.bodySmall),
              const SizedBox(height: AppSpacing.md),
              AppButton(label: l.track, icon: Icons.timeline, onPressed: () => context.push('/requests/${r.id}')),
            ],
          );
        },
      ),
    );
  }
}
