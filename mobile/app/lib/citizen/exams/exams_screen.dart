import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/async_value_view.dart';
import '../../app/providers.dart';
import '../citizen_providers.dart';

/// «مواعيد الامتحانات»: an eye-exam card and a driving-exam card for the current
/// new-licence request, each in one of: not set, scheduled, passed, failed, absent.
class ExamsScreen extends ConsumerWidget {
  const ExamsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final retestDays = ref.watch(settingsProvider).asData?.value.retestWaitDays ?? 7;
    return Scaffold(
      appBar: AppBar(title: Text(l.examsTitle)),
      body: AsyncValueView<List<LicenseRequest>>(
        value: ref.watch(myRequestsProvider),
        onRetry: () => ref.invalidate(myRequestsProvider),
        isEmpty: (all) => _current(all) == null,
        empty: EmptyView(
          icon: Icons.event_busy_outlined,
          message: l.examsNoRequest,
          actionLabel: l.serviceNew,
          onAction: () => context.push('/wizard?type=NEW'),
        ),
        data: (all) {
          final r = _current(all)!;
          return ListView(
            padding: const EdgeInsets.all(AppSpacing.lg),
            children: [
              Text(l.examsForRequest(r.requestNo, f.category(r.category)), style: Theme.of(context).textTheme.bodyMedium),
              const SizedBox(height: AppSpacing.lg),
              _ExamCard(type: ExamType.eye, booking: r.eyeExam, retestDays: retestDays),
              const SizedBox(height: AppSpacing.md),
              _ExamCard(type: ExamType.driving, booking: r.drivingExam, retestDays: retestDays),
              const SizedBox(height: AppSpacing.lg),
              AppBanner(tone: Tone.primary, message: l.drivingAutoNote),
            ],
          );
        },
      ),
    );
  }

  /// The newest new-licence request that is not rejected.
  static LicenseRequest? _current(List<LicenseRequest> all) {
    final list = all.where((r) => r.type == RequestType.newLicense && r.status != RequestStatus.rejected).toList()
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return list.firstOrNull;
  }
}

class _ExamCard extends StatelessWidget {
  const _ExamCard({required this.type, required this.booking, required this.retestDays});
  final ExamType type;
  final ExamBooking? booking;
  final int retestDays;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    final b = booking;
    final (StatusDef badge, Widget body) = switch (b) {
      null => (StatusDef(l.examNotSet, Tone.muted), Text(l.examNotSet, style: t.bodyMedium?.copyWith(color: AppColors.textMuted))),
      ExamBooking(result: null) && final scheduled => (StatusDef(l.examScheduled, Tone.primary), _Scheduled(booking: scheduled)),
      ExamBooking(result: final r?, :final dateTime) => (
          r.def(l),
          Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(l.examScheduledAt(f.date(dateTime), f.time(dateTime)), style: t.bodyMedium),
            if (r == ExamResult.fail) ...[const SizedBox(height: AppSpacing.sm), AppBanner(tone: Tone.danger, message: l.examFailedNote('$retestDays'))],
            if (r == ExamResult.absent) ...[const SizedBox(height: AppSpacing.sm), AppBanner(tone: Tone.warning, message: l.examAbsentNote('$retestDays'))],
          ]),
        ),
    };
    return AppCard(
      title: f.examType(type),
      trailing: StatusBadge(badge),
      child: body,
    );
  }
}

class _Scheduled extends StatelessWidget {
  const _Scheduled({required this.booking});
  final ExamBooking booking;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    final left = booking.dateTime.difference(Clock.now());
    final isToday = dateOnly(booking.dateTime) == Clock.today();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(children: [
          const Icon(Icons.event, color: AppColors.primary, size: AppSizes.icon),
          const SizedBox(width: AppSpacing.sm),
          Expanded(child: Text(l.examScheduledAt(f.date(booking.dateTime), f.time(booking.dateTime)), style: t.titleMedium)),
        ]),
        const SizedBox(height: AppSpacing.xs),
        Row(children: [
          const Icon(Icons.place_outlined, color: AppColors.textMuted, size: AppSizes.icon),
          const SizedBox(width: AppSpacing.sm),
          Expanded(child: Text(l.examCenter(booking.center), style: t.bodyMedium)),
        ]),
        const SizedBox(height: AppSpacing.md),
        Container(
          padding: const EdgeInsets.all(AppSpacing.md),
          decoration: BoxDecoration(color: AppColors.bg, borderRadius: BorderRadius.circular(AppRadius.field)),
          child: Row(children: [
            const Icon(Icons.timer_outlined, color: AppColors.primary, size: AppSizes.icon),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
              child: Text(
                isToday || left.isNegative ? l.examToday : l.examCountdown('${left.inDays}', '${left.inHours % 24}'),
                style: t.titleMedium,
              ),
            ),
          ]),
        ),
      ],
    );
  }
}
