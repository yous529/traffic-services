import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/async_value_view.dart';
import '../../app/providers.dart';
import '../citizen_providers.dart';
import '../shell/citizen_shell.dart';

/// «المخالفات»: total due + list with paid / unpaid badges.
class ViolationsScreen extends ConsumerWidget {
  const ViolationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    return Scaffold(
      appBar: tabAppBar(context, l.violationsTitle),
      body: AsyncValueView<List<Violation>>(
        value: ref.watch(myViolationsProvider),
        onRetry: () => ref.invalidate(myViolationsProvider),
        isEmpty: (list) => list.isEmpty,
        empty: EmptyView(icon: Icons.verified_outlined, message: l.violationsEmpty),
        data: (list) {
          final due = list.where((v) => v.status == ViolationStatus.unpaid).fold<double>(0, (s, v) => s + v.amount);
          return RefreshIndicator(
            onRefresh: () => ref.refresh(myViolationsProvider.future),
            child: ListView(
              padding: const EdgeInsets.all(AppSpacing.lg),
              children: [
                AppCard(
                  borderColor: due > 0 ? AppColors.danger : AppColors.border,
                  child: Row(children: [
                    Icon(Icons.account_balance_wallet_outlined, color: due > 0 ? AppColors.danger : AppColors.success, size: AppSizes.iconLg),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(l.totalDue, style: t.bodyMedium),
                        Text(f.money(due), style: t.headlineSmall),
                      ]),
                    ),
                  ]),
                ),
                const SizedBox(height: AppSpacing.lg),
                for (final v in list) ...[
                  AppCard(
                    onTap: () => context.push('/violations/${v.id}'),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                      TitleRow(title: Text(v.articleTitle, style: t.titleMedium), trailing: StatusBadge(v.status.def(l))),
                      const SizedBox(height: AppSpacing.sm),
                      Row(children: [
                        Expanded(child: Text('${f.dateTime(v.at)} • ${v.location}', style: t.bodySmall)),
                        Text(f.money(v.amount), style: t.titleMedium),
                      ]),
                    ]),
                  ),
                  const SizedBox(height: AppSpacing.md),
                ],
              ],
            ),
          );
        },
      ),
    );
  }
}

class ViolationDetailsScreen extends ConsumerWidget {
  const ViolationDetailsScreen({super.key, required this.violationId});
  final String violationId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    return Scaffold(
      appBar: AppBar(title: Text(l.violationDetails)),
      body: AsyncValueView<Violation>(
        value: ref.watch(violationProvider(violationId)),
        onRetry: () => ref.invalidate(violationProvider(violationId)),
        data: (v) => ListView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          children: [
            AppCard(
              trailing: StatusBadge(v.status.def(l)),
              title: v.articleTitle,
              child: Column(children: [
                InfoRow(label: l.violationNo, value: v.violationNo, ltrValue: true),
                InfoRow(label: l.violationType, value: v.articleTitle),
                InfoRow(label: l.dateTime, value: f.dateTime(v.at)),
                InfoRow(label: l.location, value: v.location),
                InfoRow(label: l.amount, value: f.money(v.amount)),
                if (v.receiptNo != null) InfoRow(label: l.receiptNo, value: v.receiptNo!, ltrValue: true),
              ]),
            ),
            const SizedBox(height: AppSpacing.md),
            AppCard(
              onTap: () => context.push('/laws/${v.articleId}'),
              child: Row(children: [
                const Icon(Icons.menu_book_outlined, color: AppColors.primary),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(l.lawArticle, style: Theme.of(context).textTheme.bodySmall),
                    Text(l.articleLabel('${v.articleNumber}'), style: Theme.of(context).textTheme.titleMedium?.copyWith(color: AppColors.primary)),
                  ]),
                ),
                const Icon(Icons.chevron_left, color: AppColors.textMuted),
              ]),
            ),
            if (v.status == ViolationStatus.unpaid) ...[
              const SizedBox(height: AppSpacing.xl),
              AppButton(label: l.payNow, icon: Icons.payments_outlined, onPressed: () => context.push('/violations/${v.id}/pay')),
            ],
          ],
        ),
      ),
    );
  }
}

enum _PayStage { summary, success, failure }

/// Payment: summary → confirmation → result (receipt number, or «لم يتم خصم أي مبلغ» with retry).
class PaymentScreen extends ConsumerStatefulWidget {
  const PaymentScreen({super.key, required this.violationId});
  final String violationId;

  @override
  ConsumerState<PaymentScreen> createState() => _PaymentScreenState();
}

class _PaymentScreenState extends ConsumerState<PaymentScreen> {
  _PayStage _stage = _PayStage.summary;
  bool _paying = false;
  PaymentReceipt? _receipt;

  Future<void> _pay(Violation v) async {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final ok = await showConfirmDialog(
      context,
      title: l.paymentConfirmTitle,
      message: l.paymentConfirmBody(f.money(v.amount), v.violationNo),
      confirmLabel: l.payNow,
    );
    if (!ok || _paying) return;
    setState(() => _paying = true);
    try {
      _receipt = await ref.read(repositoriesProvider).violations.pay(v.id);
      invalidateCitizenData(ref);
      setState(() => _stage = _PayStage.success);
    } catch (_) {
      setState(() => _stage = _PayStage.failure);
    } finally {
      if (mounted) setState(() => _paying = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: Text(l.paymentSummary)),
      body: AsyncValueView<Violation>(
        value: ref.watch(violationProvider(widget.violationId)),
        onRetry: () => ref.invalidate(violationProvider(widget.violationId)),
        data: (v) => ListView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          children: switch (_stage) {
            _PayStage.summary => [
                AppCard(
                  title: l.paymentSummary,
                  child: Column(children: [
                    InfoRow(label: l.violationNo, value: v.violationNo, ltrValue: true),
                    InfoRow(label: l.violationType, value: v.articleTitle),
                    InfoRow(label: l.dateTime, value: f.dateTime(v.at)),
                    const Divider(),
                    InfoRow(label: l.amount, value: f.money(v.amount)),
                  ]),
                ),
                const SizedBox(height: AppSpacing.xl),
                AppButton(label: l.goToPayment, icon: Icons.lock_outline, loading: _paying, onPressed: () => _pay(v)),
              ],
            _PayStage.success => [
                const SizedBox(height: AppSpacing.xxl),
                const Icon(Icons.check_circle, color: AppColors.success, size: AppSizes.iconXl),
                const SizedBox(height: AppSpacing.lg),
                Semantics(header: true, child: Text(l.paymentSuccess, style: t.headlineSmall, textAlign: TextAlign.center)),
                const SizedBox(height: AppSpacing.xl),
                AppCard(
                  child: Column(children: [
                    Text(l.receiptNo, style: t.bodySmall),
                    SelectableText(_receipt?.receiptNo ?? '', style: t.headlineSmall, textDirection: TextDirection.ltr),
                    const SizedBox(height: AppSpacing.sm),
                    Text(f.money(_receipt?.amount ?? v.amount), style: t.titleMedium),
                  ]),
                ),
                const SizedBox(height: AppSpacing.xl),
                AppButton(label: l.commonDone, onPressed: () => context.go('/violations')),
              ],
            _PayStage.failure => [
                const SizedBox(height: AppSpacing.xxl),
                const Icon(Icons.error, color: AppColors.danger, size: AppSizes.iconXl),
                const SizedBox(height: AppSpacing.lg),
                Semantics(header: true, child: Text(l.paymentFailed, style: t.headlineSmall, textAlign: TextAlign.center)),
                const SizedBox(height: AppSpacing.sm),
                Text(l.paymentNoCharge, style: t.bodyLarge, textAlign: TextAlign.center),
                const SizedBox(height: AppSpacing.xl),
                AppButton(label: l.commonRetry, icon: Icons.refresh, loading: _paying, onPressed: () => _pay(v)),
                const SizedBox(height: AppSpacing.sm),
                AppButton(label: l.commonCancel, onPressed: () => context.pop(), variant: AppButtonVariant.text),
              ],
          },
        ),
      ),
    );
  }
}
