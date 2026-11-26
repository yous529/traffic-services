import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/async_value_view.dart';
import '../police_providers.dart';

/// «نتيجة الاستعلام»: one card led by the status in a large, explicit colour,
/// then the holder's data and a button that opens the violation wizard pre-filled.
class LookupResultScreen extends ConsumerWidget {
  const LookupResultScreen({super.key, required this.query});
  final LookupQuery query;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.lookupTitle)),
      body: AsyncValueView<LookupResult>(
        value: ref.watch(lookupProvider(query)),
        onRetry: () => ref.invalidate(lookupProvider(query)),
        loading: const SkeletonList(items: 3, itemHeight: AppSizes.avatar),
        data: (result) => _ResultBody(result: result),
      ),
    );
  }
}

class _ResultBody extends StatelessWidget {
  const _ResultBody({required this.result});
  final LookupResult result;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;

    final (Color color, IconData icon, String title, String? hint) = switch (result) {
      LookupFound(:final license) => switch (license.status) {
          DocumentStatus.active => (AppColors.success, Icons.verified, l.resultValid, null),
          DocumentStatus.expired => (AppColors.danger, Icons.event_busy, l.resultExpired, null),
          DocumentStatus.suspended => (AppColors.danger, Icons.block, l.resultSuspended, null),
          DocumentStatus.replaced => (AppColors.warning, Icons.swap_horiz, l.resultReplaced, null),
        },
      LookupNotFound() => (AppColors.textMuted, Icons.search_off, l.resultNotFound, l.resultNotFoundHint),
      LookupInvalidCode() => (AppColors.danger, Icons.warning_amber_rounded, l.resultInvalid, l.resultInvalidHint),
    };

    return ListView(
      padding: const EdgeInsets.all(AppSpacing.lg),
      children: [
        // Large, solid status: readable in sunlight and at arm's length.
        Semantics(
          liveRegion: true,
          header: true,
          child: Container(
            padding: const EdgeInsets.all(AppSpacing.xl),
            decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(AppRadius.card)),
            child: Column(children: [
              Icon(icon, color: AppColors.surface, size: AppSizes.iconXl),
              const SizedBox(height: AppSpacing.sm),
              Text(title, style: t.displaySmall?.copyWith(color: AppColors.surface), textAlign: TextAlign.center),
              if (hint != null) ...[
                const SizedBox(height: AppSpacing.sm),
                Text(hint, style: t.titleMedium?.copyWith(color: AppColors.surface), textAlign: TextAlign.center),
              ],
            ]),
          ),
        ),
        const SizedBox(height: AppSpacing.lg),
        if (result case LookupFound(:final license, :final unpaidViolations)) ...[
          AppCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                PersonPhoto(semanticLabel: l.personalPhoto),
                const SizedBox(width: AppSpacing.lg),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(license.holderName.full, style: t.headlineSmall),
                    const SizedBox(height: AppSpacing.xs),
                    Text(license.nationalId, style: t.titleMedium, textDirection: TextDirection.ltr),
                  ]),
                ),
              ]),
              const SizedBox(height: AppSpacing.md),
              InfoRow(label: l.licenseCategory, value: f.category(license.category)),
              InfoRow(label: l.licenseNo, value: license.licenseNo, ltrValue: true),
              InfoRow(label: l.licenseExpiryDate, value: f.date(license.expiryDate)),
              InfoRow(label: l.unpaidCount, value: '$unpaidViolations'),
            ]),
          ),
          const SizedBox(height: AppSpacing.xl),
          AppButton(
            label: l.cardRecordViolation,
            icon: Icons.edit_document,
            onPressed: () => context.push('/violation/new?number=${Uri.encodeComponent(license.licenseNo)}'),
          ),
          const SizedBox(height: AppSpacing.sm),
        ],
        AppButton(label: l.newLookup, icon: Icons.qr_code_scanner, variant: AppButtonVariant.secondary, onPressed: () => context.pushReplacement('/scan')),
      ],
    );
  }
}
