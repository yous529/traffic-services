import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/async_value_view.dart';
import '../../app/providers.dart';
import '../citizen_providers.dart';
import '../shell/citizen_shell.dart';

enum RequestFilter { all, underReview, accepted, rejected, issued }

bool _matches(RequestFilter f, RequestStatus s) => switch (f) {
      RequestFilter.all => true,
      RequestFilter.underReview => s == RequestStatus.underReview,
      RequestFilter.rejected => s == RequestStatus.rejected,
      RequestFilter.issued => s.isFinal,
      RequestFilter.accepted => !s.isFinal && s != RequestStatus.underReview && s != RequestStatus.rejected,
    };

/// «طلباتي» with filter chips (spec §1.3).
class MyRequestsScreen extends ConsumerStatefulWidget {
  const MyRequestsScreen({super.key});

  @override
  ConsumerState<MyRequestsScreen> createState() => _MyRequestsScreenState();
}

class _MyRequestsScreenState extends ConsumerState<MyRequestsScreen> {
  RequestFilter _filter = RequestFilter.all;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    final labels = {
      RequestFilter.all: l.filterAll,
      RequestFilter.underReview: l.filterUnderReview,
      RequestFilter.accepted: l.filterAccepted,
      RequestFilter.rejected: l.filterRejected,
      RequestFilter.issued: l.filterIssued,
    };
    return Scaffold(
      appBar: tabAppBar(context, l.tabRequests),
      body: Column(
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.md),
            child: Row(
              children: [
                for (final entry in labels.entries) ...[
                  ChoiceChip(
                    label: Text(entry.value),
                    selected: _filter == entry.key,
                    onSelected: (_) => setState(() => _filter = entry.key),
                  ),
                  const SizedBox(width: AppSpacing.sm),
                ],
              ],
            ),
          ),
          Expanded(
            child: AsyncValueView<List<LicenseRequest>>(
              value: ref.watch(myRequestsProvider),
              onRetry: () => ref.invalidate(myRequestsProvider),
              isEmpty: (all) => all.where((r) => _matches(_filter, r.status)).isEmpty,
              empty: EmptyView(
                icon: Icons.assignment_outlined,
                message: l.requestsEmpty,
                actionLabel: l.serviceNew,
                onAction: () => context.push('/wizard?type=NEW'),
              ),
              data: (all) {
                final list = all.where((r) => _matches(_filter, r.status)).toList();
                return RefreshIndicator(
                  onRefresh: () => ref.refresh(myRequestsProvider.future),
                  child: ListView.separated(
                    padding: const EdgeInsets.fromLTRB(AppSpacing.lg, 0, AppSpacing.lg, AppSpacing.lg),
                    itemCount: list.length,
                    separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.md),
                    itemBuilder: (_, i) {
                      final r = list[i];
                      return AppCard(
                        onTap: () => context.push('/requests/${r.id}'),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            TitleRow(title: Text(f.requestType(r.type), style: t.titleMedium), trailing: StatusBadge(r.status.def(l))),
                            const SizedBox(height: AppSpacing.sm),
                            Text(f.category(r.category), style: t.bodyMedium),
                            const SizedBox(height: AppSpacing.xs),
                            Row(children: [
                              Expanded(child: Text(l.requestNoValue(r.requestNo), style: t.bodySmall)),
                              Text(f.date(r.createdAt), style: t.bodySmall),
                            ]),
                          ],
                        ),
                      );
                    },
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

/// «تتبع الطلب»: vertical timeline by request type, rejection card with resubmit,
/// and issuance countdown (spec §1.3).
class RequestTrackingScreen extends ConsumerWidget {
  const RequestTrackingScreen({super.key, required this.requestId});
  final String requestId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.trackingTitle)),
      body: AsyncValueView<LicenseRequest>(
        value: ref.watch(requestProvider(requestId)),
        onRetry: () => ref.invalidate(requestProvider(requestId)),
        data: (r) => _TrackingBody(request: r),
      ),
    );
  }
}

class _TrackingBody extends StatelessWidget {
  const _TrackingBody({required this.request});
  final LicenseRequest request;

  List<TimelineItem> _items(AppLocalizations l, Fmt f) {
    final path = kRequestPaths[request.type]!;
    final current = pathIndex(request.type, request.status);
    final failed = {RequestStatus.rejected, RequestStatus.eyeExamFailed, RequestStatus.drivingExamFailed}.contains(request.status);
    DateTime? reachedAt(RequestStatus s) => request.history.where((h) => h.status == s).map((h) => h.at).lastOrNull;
    return [
      for (var i = 0; i < path.length; i++)
        () {
          final isCurrent = i == current;
          final state = i < current || (isCurrent && request.status.isFinal)
              ? TimelineState.done
              : isCurrent
                  ? (failed ? TimelineState.failed : TimelineState.current)
                  : TimelineState.upcoming;
          final title = isCurrent && failed ? request.status.def(l).label : path[i].def(l).label;
          final at = isCurrent && failed ? reachedAt(request.status) : reachedAt(path[i]);
          return TimelineItem(title: title, state: state, subtitle: at == null || state == TimelineState.upcoming ? null : f.dateTime(at));
        }(),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    final r = request;
    return ListView(
      padding: const EdgeInsets.all(AppSpacing.lg),
      children: [
        AppCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            TitleRow(title: Text(f.requestType(r.type), style: t.titleMedium), trailing: StatusBadge(r.status.def(l))),
            const SizedBox(height: AppSpacing.sm),
            InfoRow(label: l.requestNumberLabel, value: r.requestNo, ltrValue: true),
            InfoRow(label: l.categoryLabel, value: f.category(r.category)),
            InfoRow(label: l.requestDate, value: f.date(r.createdAt)),
          ]),
        ),
        if (r.status == RequestStatus.rejected) ...[
          const SizedBox(height: AppSpacing.md),
          AppCard(
            borderColor: AppColors.danger,
            title: l.rejectionCardTitle,
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text(r.rejectionReason ?? '', style: t.bodyLarge),
              const SizedBox(height: AppSpacing.md),
              AppButton(
                label: l.fixAndResubmit,
                icon: Icons.edit_note,
                onPressed: () => context.push(r.type == RequestType.conversion
                    ? '/conversion?resubmit=${r.id}'
                    : '/wizard?type=${r.type.wire}&resubmit=${r.id}'),
              ),
            ]),
          ),
        ],
        if (_scheduledExam(r) case final exam?) ...[
          const SizedBox(height: AppSpacing.md),
          _ExamAppointmentCard(request: r, exam: exam),
        ] else if (r.awaitingExamType != null && !r.status.isFinal && r.status != RequestStatus.rejected) ...[
          const SizedBox(height: AppSpacing.md),
          AppBanner(tone: Tone.warning, message: l.awaitingNewExamDate),
        ],
        if (r.status == RequestStatus.awaitingIssuance && r.scheduledIssueDate != null) ...[
          const SizedBox(height: AppSpacing.md),
          _IssuanceCountdown(date: r.scheduledIssueDate!),
        ],
        SectionTitle(l.trackingTitle),
        AppCard(child: VerticalTimeline(items: _items(l, f))),
      ],
    );
  }
}

/// The appointment the request is waiting for (none after a postponement).
ExamBooking? _scheduledExam(LicenseRequest r) => switch (r.status) {
      RequestStatus.eyeExamScheduled when r.awaitingExamType == null => r.eyeExam,
      RequestStatus.drivingExamScheduled when r.awaitingExamType == null => r.drivingExam,
      _ => null,
    };

/// Current exam appointment, with «تأجيل الموعد» (more than 24 h before, at most twice).
class _ExamAppointmentCard extends ConsumerStatefulWidget {
  const _ExamAppointmentCard({required this.request, required this.exam});
  final LicenseRequest request;
  final ExamBooking exam;

  @override
  ConsumerState<_ExamAppointmentCard> createState() => _ExamAppointmentCardState();
}

class _ExamAppointmentCardState extends ConsumerState<_ExamAppointmentCard> {
  bool _busy = false;

  Future<void> _postpone() async {
    final l = AppLocalizations.of(context);
    final ok = await showConfirmDialog(context, title: l.postponeConfirmTitle, message: l.postponeConfirmBody, confirmLabel: l.postponeExam, danger: true);
    if (!ok || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref.read(repositoriesProvider).licenseRequests.postponeExam(widget.request.id);
      ref
        ..invalidate(requestProvider(widget.request.id))
        ..invalidate(myRequestsProvider);
      if (mounted) showToast(context, l.examPostponedToast);
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.code == ApiErrorCode.conflict ? l.cannotPostpone : l.actionFailed);
    } catch (e) {
      if (mounted) showToast(context, errorMessage(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    return AppCard(
      title: l.currentAppointment,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text(f.dateTime(widget.exam.dateTime), style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: AppSpacing.xs),
        Text(l.examCenter(widget.exam.center)),
        if (widget.request.canPostponeExam) ...[
          const SizedBox(height: AppSpacing.md),
          AppButton(label: l.postponeExam, icon: Icons.event_busy, variant: AppButtonVariant.secondary, loading: _busy, onPressed: _postpone),
        ],
      ]),
    );
  }
}

class _IssuanceCountdown extends StatefulWidget {
  const _IssuanceCountdown({required this.date});
  final DateTime date;

  @override
  State<_IssuanceCountdown> createState() => _IssuanceCountdownState();
}

class _IssuanceCountdownState extends State<_IssuanceCountdown> {
  late final Timer _timer = Timer.periodic(const Duration(minutes: 1), (_) => setState(() {}));

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    final left = widget.date.difference(Clock.now());
    final d = left.isNegative ? Duration.zero : left;
    return AppCard(
      borderColor: AppColors.accent,
      child: Row(children: [
        const Icon(Icons.hourglass_bottom, color: AppColors.accent, size: AppSizes.iconLg),
        const SizedBox(width: AppSpacing.md),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(l.issueOn(Fmt(l).date(widget.date)), style: t.titleMedium),
            Semantics(liveRegion: true, child: Text(l.countdown('${d.inDays}', '${d.inHours % 24}'), style: t.bodyMedium)),
          ]),
        ),
      ]),
    );
  }
}
