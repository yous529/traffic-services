import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/async_value_view.dart';
import '../citizen_providers.dart';
import '../shell/citizen_shell.dart';

/// «رخصي وسجلاتي»: digital licence cards, exam results and payment receipts.
class RecordsScreen extends ConsumerWidget {
  const RecordsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: Text(l.tabRecords),
          automaticallyImplyLeading: false,
          actions: const [NotificationBell(), SizedBox(width: AppSpacing.sm)],
          bottom: TabBar(
            labelColor: AppColors.surface,
            unselectedLabelColor: AppColors.surface,
            indicatorColor: AppColors.accent,
            labelStyle: t.labelLarge,
            tabs: [Tab(text: l.recordsLicenses), Tab(text: l.recordsExams), Tab(text: l.recordsReceipts)],
          ),
        ),
        body: TabBarView(children: [
          AsyncValueView<List<LicenseDocument>>(
            value: ref.watch(myLicensesProvider),
            onRetry: () => ref.invalidate(myLicensesProvider),
            isEmpty: (list) => list.isEmpty,
            empty: EmptyView(icon: Icons.badge_outlined, message: l.recordsNoLicenses),
            data: (list) => ListView.separated(
              padding: const EdgeInsets.all(AppSpacing.lg),
              itemCount: list.length,
              separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.lg),
              itemBuilder: (_, i) => LicenseCard(license: list[i], qrSize: AppSizes.qrSmall),
            ),
          ),
          AsyncValueView<List<ExamBooking>>(
            value: ref.watch(examResultsProvider),
            onRetry: () => ref.invalidate(examResultsProvider),
            isEmpty: (list) => list.isEmpty,
            empty: EmptyView(icon: Icons.fact_check_outlined, message: l.recordsNoExams),
            data: (list) => ListView.separated(
              padding: const EdgeInsets.all(AppSpacing.lg),
              itemCount: list.length,
              separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.md),
              itemBuilder: (_, i) {
                final e = list[i];
                return AppCard(
                  child: Row(children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(f.examType(e.type), style: t.titleMedium),
                        Text('${f.dateTime(e.dateTime)} • ${e.center}', style: t.bodySmall),
                      ]),
                    ),
                    if (e.result != null) StatusBadge(e.result!.def(l)),
                  ]),
                );
              },
            ),
          ),
          AsyncValueView<List<PaymentReceipt>>(
            value: ref.watch(receiptsProvider),
            onRetry: () => ref.invalidate(receiptsProvider),
            isEmpty: (list) => list.isEmpty,
            empty: EmptyView(icon: Icons.receipt_outlined, message: l.recordsNoReceipts),
            data: (list) => ListView.separated(
              padding: const EdgeInsets.all(AppSpacing.lg),
              itemCount: list.length,
              separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.md),
              itemBuilder: (_, i) {
                final r = list[i];
                return AppCard(
                  child: Column(children: [
                    InfoRow(label: l.receiptNo, value: r.receiptNo, ltrValue: true),
                    InfoRow(label: l.violationNo, value: r.violationNo, ltrValue: true),
                    InfoRow(label: l.dateTime, value: f.dateTime(r.paidAt)),
                    InfoRow(label: l.amount, value: f.money(r.amount)),
                  ]),
                );
              },
            ),
          ),
        ]),
      ),
    );
  }
}
