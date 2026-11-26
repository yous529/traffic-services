import 'package:material_ui/material_ui.dart';

import '../../l10n/gen/app_localizations.dart';
import '../data/errors.dart';
import '../design/tokens.dart';
import 'buttons.dart';

/// Grey skeleton block (loading structure, spec §0.5).
class SkeletonBox extends StatefulWidget {
  const SkeletonBox({super.key, this.height = AppSizes.skeletonLine, this.width});
  final double height;
  final double? width;

  @override
  State<SkeletonBox> createState() => _SkeletonBoxState();
}

class _SkeletonBoxState extends State<SkeletonBox> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 900))
    ..repeat(reverse: true);

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => FadeTransition(
        opacity: Tween<double>(begin: 0.5, end: 1).animate(_c),
        child: Container(
          height: widget.height,
          width: widget.width,
          decoration: BoxDecoration(color: AppColors.border, borderRadius: BorderRadius.circular(AppRadius.field)),
        ),
      );
}

/// A list-shaped skeleton used while a screen loads.
class SkeletonList extends StatelessWidget {
  const SkeletonList({super.key, this.items = 4, this.itemHeight = AppSizes.skeletonBlock});
  final int items;
  final double itemHeight;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return Semantics(
      label: l.commonLoading,
      liveRegion: true,
      child: ListView.separated(
        padding: const EdgeInsets.all(AppSpacing.lg),
        physics: const NeverScrollableScrollPhysics(),
        itemCount: items,
        separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.md),
        itemBuilder: (_, _) => SkeletonBox(height: itemHeight),
      ),
    );
  }
}

class _StateView extends StatelessWidget {
  const _StateView({required this.icon, required this.iconColor, required this.title, required this.body, this.action});
  final IconData icon;
  final Color iconColor;
  final String title;
  final String body;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(AppSpacing.xl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(AppSpacing.lg),
              decoration: BoxDecoration(color: iconColor.withValues(alpha: AppColors.tintAlpha), shape: BoxShape.circle),
              child: Icon(icon, size: AppSizes.iconLg, color: iconColor),
            ),
            const SizedBox(height: AppSpacing.lg),
            Text(title, style: t.titleLarge, textAlign: TextAlign.center),
            if (body.isNotEmpty) ...[
              const SizedBox(height: AppSpacing.sm),
              Text(body, style: t.bodyMedium?.copyWith(color: AppColors.textMuted), textAlign: TextAlign.center),
            ],
            if (action != null) ...[const SizedBox(height: AppSpacing.xl), action!],
          ],
        ),
      ),
    );
  }
}

/// Empty list: icon, text and an action button (spec §0.5).
class EmptyView extends StatelessWidget {
  const EmptyView({super.key, this.icon = Icons.inbox_outlined, this.title, this.message, this.actionLabel, this.onAction});
  final IconData icon;
  final String? title;
  final String? message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return _StateView(
      icon: icon,
      iconColor: AppColors.textMuted,
      title: title ?? l.systemEmptyTitle,
      body: message ?? l.systemEmptyBody,
      action: actionLabel == null ? null : AppButton(label: actionLabel!, onPressed: onAction, expand: false, variant: AppButtonVariant.secondary),
    );
  }
}

/// Connection failure with retry.
class OfflineView extends StatelessWidget {
  const OfflineView({super.key, required this.onRetry});
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return _StateView(
      icon: Icons.wifi_off_rounded,
      iconColor: AppColors.warning,
      title: l.systemOfflineTitle,
      body: l.systemOfflineBody,
      action: AppButton(label: l.commonRetry, onPressed: onRetry, expand: false, icon: Icons.refresh),
    );
  }
}

/// Generic error with retry.
class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.onRetry});
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return _StateView(
      icon: Icons.error_outline,
      iconColor: AppColors.danger,
      title: l.systemErrorTitle,
      body: l.systemErrorBody,
      action: AppButton(label: l.commonRetry, onPressed: onRetry, expand: false, icon: Icons.refresh),
    );
  }
}

/// Picks the offline or the generic error view for [error].
class FailureView extends StatelessWidget {
  const FailureView({super.key, required this.error, required this.onRetry});
  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) =>
      error is NetworkException ? OfflineView(onRetry: onRetry) : ErrorView(onRetry: onRetry);
}
