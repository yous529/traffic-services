import 'package:material_ui/material_ui.dart';

import '../design/flavor_scope.dart';
import '../design/tokens.dart';

/// Single-choice option card. A disabled option always shows why (spec §1.3:
/// «تُعطَّل الفئة غير المؤهلة مع السبب»).
class ChoiceTile extends StatelessWidget {
  const ChoiceTile({
    super.key,
    required this.title,
    required this.selected,
    required this.onTap,
    this.subtitle,
    this.disabledReason,
    this.icon,
  });

  final String title;
  final String? subtitle;
  final bool selected;
  final VoidCallback onTap;

  /// When set, the option is disabled and this text explains why.
  final String? disabledReason;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final enabled = disabledReason == null;
    final border = selected ? AppColors.primary : AppColors.border;
    return Semantics(
      inMutuallyExclusiveGroup: true,
      selected: selected,
      enabled: enabled,
      button: true,
      child: Material(
        color: selected ? AppColors.primary.withValues(alpha: AppColors.tintAlpha) : (enabled ? AppColors.surface : AppColors.bg),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppRadius.card),
          side: BorderSide(color: border, width: selected ? AppSizes.borderStrong : AppSizes.divider),
        ),
        child: InkWell(
          onTap: enabled ? onTap : null,
          borderRadius: BorderRadius.circular(AppRadius.card),
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: FlavorScope.of(context).touchTarget),
            child: Padding(
              padding: const EdgeInsets.all(AppSpacing.md),
              child: Row(
                children: [
                  Icon(
                    selected ? Icons.radio_button_checked : Icons.radio_button_unchecked,
                    color: enabled ? AppColors.primary : AppColors.textMuted,
                    size: AppSizes.icon,
                  ),
                  const SizedBox(width: AppSpacing.md),
                  if (icon != null) ...[Icon(icon, color: AppColors.textMuted), const SizedBox(width: AppSpacing.sm)],
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title, style: t.titleMedium?.copyWith(color: enabled ? AppColors.text : AppColors.textMuted)),
                        if (subtitle != null) Text(subtitle!, style: t.bodySmall),
                        if (!enabled) ...[
                          const SizedBox(height: AppSpacing.xs),
                          Row(children: [
                            const Icon(Icons.info_outline, size: AppSizes.iconSm, color: AppColors.textMuted),
                            const SizedBox(width: AppSpacing.xs),
                            Expanded(child: Text(disabledReason!, style: t.bodySmall)),
                          ]),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
