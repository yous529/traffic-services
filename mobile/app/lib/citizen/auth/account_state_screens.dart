import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/providers.dart';
import 'login_screen.dart';

/// «بانتظار الاعتماد» — shown after registration or when a pending account logs in.
class PendingScreen extends StatelessWidget {
  const PendingScreen({super.key, required this.requestNo});
  final String requestNo;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.xl),
          children: [
            const SizedBox(height: AppSpacing.xl),
            const AuthHeader(),
            const SizedBox(height: AppSpacing.xxl),
            AppCard(
              borderColor: AppColors.warning,
              child: Column(
                children: [
                  const Icon(Icons.hourglass_top_rounded, size: AppSizes.iconXl, color: AppColors.warning),
                  const SizedBox(height: AppSpacing.md),
                  Semantics(header: true, child: Text(l.pendingTitle, style: t.titleLarge)),
                  const SizedBox(height: AppSpacing.sm),
                  Text(l.pendingBody, style: t.bodyLarge, textAlign: TextAlign.center),
                  const SizedBox(height: AppSpacing.lg),
                  Text(l.requestNumberLabel, style: t.bodySmall),
                  SelectableText(requestNo, style: t.headlineSmall, textDirection: TextDirection.ltr),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.xl),
            AppButton(label: l.backToLogin, onPressed: () => context.go('/login'), variant: AppButtonVariant.secondary),
          ],
        ),
      ),
    );
  }
}

/// «حساب مرفوض» — rejection reason and a call button to the administration.
class RejectedScreen extends ConsumerWidget {
  const RejectedScreen({super.key, required this.reason});
  final String reason;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    final settings = ref.watch(settingsProvider);
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.xl),
          children: [
            const SizedBox(height: AppSpacing.xl),
            const AuthHeader(),
            const SizedBox(height: AppSpacing.xxl),
            AppCard(
              borderColor: AppColors.danger,
              child: Column(
                children: [
                  const Icon(Icons.cancel_outlined, size: AppSizes.iconXl, color: AppColors.danger),
                  const SizedBox(height: AppSpacing.md),
                  Semantics(header: true, child: Text(l.rejectedTitle, style: t.titleLarge)),
                  const SizedBox(height: AppSpacing.lg),
                  Text(l.rejectedReasonLabel, style: t.bodySmall),
                  const SizedBox(height: AppSpacing.xs),
                  Text(reason, style: t.bodyLarge, textAlign: TextAlign.center),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.xl),
            AppButton(
              label: settings.asData == null ? l.contactAdmin : '${l.contactAdmin} ${settings.asData!.value.contactNumber}',
              icon: Icons.phone_outlined,
              loading: settings.isLoading,
              onPressed: settings.asData == null
                  ? null
                  : () => ref.read(dialerServiceProvider).call(settings.asData!.value.contactNumber),
            ),
            const SizedBox(height: AppSpacing.sm),
            AppButton(label: l.backToLogin, onPressed: () => context.go('/login'), variant: AppButtonVariant.text),
          ],
        ),
      ),
    );
  }
}
