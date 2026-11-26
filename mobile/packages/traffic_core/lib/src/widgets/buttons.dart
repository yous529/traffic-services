import 'package:material_ui/material_ui.dart';

import '../design/flavor_scope.dart';
import '../design/tokens.dart';

enum AppButtonVariant { primary, secondary, text, danger }

/// Primary / secondary / text / danger button with normal, pressed, disabled and
/// loading states (spec §0.5). While loading it is disabled, so a form cannot be
/// submitted twice.
class AppButton extends StatelessWidget {
  const AppButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant = AppButtonVariant.primary,
    this.loading = false,
    this.icon,
    this.expand = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final AppButtonVariant variant;
  final bool loading;
  final IconData? icon;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final touch = FlavorScope.of(context).touchTarget;
    final (bg, fg, pressed, border) = switch (variant) {
      AppButtonVariant.primary => (AppColors.primary, AppColors.surface, AppColors.primaryDark, null),
      AppButtonVariant.secondary => (AppColors.surface, AppColors.primary, AppColors.primary.withValues(alpha: AppColors.tintAlpha), AppColors.primary),
      AppButtonVariant.text => (Colors.transparent, AppColors.primary, AppColors.primary.withValues(alpha: AppColors.tintAlpha), null),
      AppButtonVariant.danger => (AppColors.danger, AppColors.surface, AppColors.text, null),
    };
    final disabled = onPressed == null || loading;

    final style = ButtonStyle(
      minimumSize: WidgetStatePropertyAll(Size(touch, touch)),
      padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.md)),
      shape: WidgetStatePropertyAll(RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.card),
        side: border == null ? BorderSide.none : BorderSide(color: disabled ? AppColors.border : border),
      )),
      backgroundColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.disabled)) {
          return variant == AppButtonVariant.text || variant == AppButtonVariant.secondary ? bg : AppColors.border;
        }
        if (states.contains(WidgetState.pressed)) return pressed;
        return bg;
      }),
      foregroundColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.disabled) ? AppColors.textMuted : fg),
      overlayColor: const WidgetStatePropertyAll(Colors.transparent),
      elevation: const WidgetStatePropertyAll(0),
      textStyle: WidgetStatePropertyAll(Theme.of(context).textTheme.labelLarge),
    );

    final child = Row(
      mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (loading)
          SizedBox.square(
            dimension: AppSizes.iconSm,
            child: CircularProgressIndicator(strokeWidth: AppSizes.borderStrong, color: fg),
          )
        else if (icon != null)
          Icon(icon, size: AppSizes.icon),
        if (loading || icon != null) const SizedBox(width: AppSpacing.sm),
        Flexible(child: Text(label, textAlign: TextAlign.center)),
      ],
    );

    return Semantics(
      button: true,
      enabled: !disabled,
      child: TextButton(onPressed: disabled ? null : onPressed, style: style, child: child),
    );
  }
}

/// Icon-only button: the label is mandatory for screen readers (spec §0.9-5).
class AppIconButton extends StatelessWidget {
  const AppIconButton({super.key, required this.icon, required this.label, required this.onPressed, this.color});

  final IconData icon;
  final String label;
  final VoidCallback? onPressed;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final touch = FlavorScope.of(context).touchTarget;
    return IconButton(
      onPressed: onPressed,
      tooltip: label,
      icon: Icon(icon, semanticLabel: label, color: color),
      constraints: BoxConstraints(minWidth: touch, minHeight: touch),
    );
  }
}
