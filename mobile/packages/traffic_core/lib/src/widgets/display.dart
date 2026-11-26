import 'package:material_ui/material_ui.dart';

import '../../l10n/gen/app_localizations.dart';
import '../design/flavor_scope.dart';
import '../design/tokens.dart';
import '../domain/status_map.dart';
import 'buttons.dart';

/// Unified status badge (spec §0.5): colour and text come from the single status
/// map; the text is always shown so meaning never relies on colour alone. Body text
/// sits on a tinted fill to keep WCAG AA contrast for every tone.
class StatusBadge extends StatelessWidget {
  const StatusBadge(this.def, {super.key, this.large = false});

  final StatusDef def;

  /// Large variant (licence display / police scan result).
  final bool large;

  @override
  Widget build(BuildContext context) {
    final color = def.tone.color;
    return Container(
      padding: EdgeInsets.symmetric(horizontal: large ? AppSpacing.lg : AppSpacing.md, vertical: large ? AppSpacing.sm : AppSpacing.xs),
      decoration: BoxDecoration(
        color: color.withValues(alpha: AppColors.tintAlpha),
        border: Border.all(color: color),
        borderRadius: BorderRadius.circular(AppRadius.pill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: AppSizes.badgeDot,
            height: AppSizes.badgeDot,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const SizedBox(width: AppSpacing.sm),
          Flexible(
            child: Text(
              def.label,
              style: (large ? Theme.of(context).textTheme.titleMedium : Theme.of(context).textTheme.labelMedium)
                  ?.copyWith(color: AppColors.text),
            ),
          ),
        ],
      ),
    );
  }
}

/// Small numeric badge in the accent colour (notification bell, counters).
class CountBadge extends StatelessWidget {
  const CountBadge({super.key, required this.count, required this.child});
  final int count;
  final Widget child;

  @override
  Widget build(BuildContext context) => Badge(
        isLabelVisible: count > 0,
        backgroundColor: AppColors.accent,
        textColor: AppColors.text,
        label: Text(count > 99 ? '99+' : '$count'),
        child: child,
      );
}

/// Card surface with optional title and tap action.
class AppCard extends StatelessWidget {
  const AppCard({super.key, required this.child, this.title, this.trailing, this.onTap, this.padding = const EdgeInsets.all(AppSpacing.lg), this.borderColor});

  final Widget child;
  final String? title;
  final Widget? trailing;
  final VoidCallback? onTap;
  final EdgeInsets padding;
  final Color? borderColor;

  @override
  Widget build(BuildContext context) {
    final content = Padding(
      padding: padding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          if (title != null || trailing != null) ...[
            TitleRow(
              title: title == null ? const SizedBox.shrink() : Text(title!, style: Theme.of(context).textTheme.titleMedium),
              trailing: trailing,
            ),
            const SizedBox(height: AppSpacing.md),
          ],
          child,
        ],
      ),
    );
    return Material(
      color: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.card),
        side: BorderSide(color: borderColor ?? AppColors.border),
      ),
      clipBehavior: Clip.antiAlias,
      child: onTap == null ? content : InkWell(onTap: onTap, child: content),
    );
  }
}

/// A title with a trailing badge/action. On narrow screens the trailing widget
/// moves under the title instead of overflowing.
class TitleRow extends StatelessWidget {
  const TitleRow({super.key, required this.title, this.trailing});
  final Widget title;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => SizedBox(
        width: double.infinity,
        child: Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: AppSpacing.sm,
          runSpacing: AppSpacing.xs,
          children: [title, ?trailing],
        ),
      );
}

/// Label / value pair used in detail screens.
class InfoRow extends StatelessWidget {
  const InfoRow({super.key, required this.label, required this.value, this.ltrValue = false});
  final String label;
  final String value;
  final bool ltrValue;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.xs),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(flex: 2, child: Text(label, style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: AppColors.textMuted))),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
              flex: 3,
              child: Text(
                value,
                textDirection: ltrValue ? TextDirection.ltr : null,
                textAlign: TextAlign.start,
                style: Theme.of(context).textTheme.bodyLarge?.copyWith(fontWeight: AppFontWeight.medium),
              ),
            ),
          ],
        ),
      );
}

/// Wizard header: progress line, step number and a back button (spec §0.5).
class WizardStepper extends StatelessWidget {
  const WizardStepper({super.key, required this.steps, required this.current, this.onBack});

  final List<String> steps;
  final int current;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.md, AppSpacing.lg, AppSpacing.sm),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Semantics(
                  header: true,
                  child: Text('${l.stepOf('${current + 1}', '${steps.length}')} • ${steps[current]}', style: t.titleMedium),
                ),
              ),
              if (onBack != null && current > 0)
                AppButton(label: l.commonBack, onPressed: onBack, variant: AppButtonVariant.text, expand: false, icon: Icons.arrow_back),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Semantics(
            label: l.stepOf('${current + 1}', '${steps.length}'),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(AppRadius.pill),
              child: LinearProgressIndicator(value: (current + 1) / steps.length, minHeight: AppSizes.progressBar),
            ),
          ),
        ],
      ),
    );
  }
}

enum TimelineState { done, current, upcoming, failed }

class TimelineItem {
  const TimelineItem({required this.title, required this.state, this.subtitle});
  final String title;
  final TimelineState state;
  final String? subtitle;
}

/// Vertical RTL timeline distinguishing completed, current and upcoming stages.
class VerticalTimeline extends StatelessWidget {
  const VerticalTimeline({super.key, required this.items});
  final List<TimelineItem> items;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    return Column(
      children: [
        for (var i = 0; i < items.length; i++)
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SizedBox(
                  width: AppSizes.timelineDot,
                  child: Column(
                    children: [
                      _Dot(state: items[i].state),
                      if (i < items.length - 1)
                        Expanded(
                          child: Container(
                            width: AppSizes.borderStrong,
                            color: items[i].state == TimelineState.done ? AppColors.primary : AppColors.border,
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(bottom: AppSpacing.lg),
                    child: Semantics(
                      label: '${items[i].title}، ${switch (items[i].state) {
                        TimelineState.done => l.stepDone,
                        TimelineState.current => l.stepCurrent,
                        TimelineState.upcoming => l.stepUpcoming,
                        TimelineState.failed => l.statusRejected,
                      }}',
                      excludeSemantics: true,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            items[i].title,
                            style: items[i].state == TimelineState.upcoming
                                ? t.bodyLarge?.copyWith(color: AppColors.textMuted)
                                : t.titleMedium,
                          ),
                          if (items[i].subtitle != null) Text(items[i].subtitle!, style: t.bodySmall),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

class _Dot extends StatelessWidget {
  const _Dot({required this.state});
  final TimelineState state;

  @override
  Widget build(BuildContext context) {
    final (fill, border, icon) = switch (state) {
      TimelineState.done => (AppColors.primary, AppColors.primary, Icons.check),
      TimelineState.current => (AppColors.surface, AppColors.primary, null),
      TimelineState.upcoming => (AppColors.surface, AppColors.border, null),
      TimelineState.failed => (AppColors.danger, AppColors.danger, Icons.close),
    };
    return Container(
      width: AppSizes.timelineDot,
      height: AppSizes.timelineDot,
      decoration: BoxDecoration(
        color: fill,
        shape: BoxShape.circle,
        border: Border.all(color: border, width: state == TimelineState.current ? AppSpacing.xs : AppSizes.borderStrong),
      ),
      child: icon == null ? null : Icon(icon, size: AppSizes.iconSm, color: AppColors.surface),
    );
  }
}

/// Section heading inside scrolling screens.
class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: AppSpacing.xl, bottom: AppSpacing.md),
        child: Semantics(header: true, child: Text(text, style: Theme.of(context).textTheme.titleLarge)),
      );
}

/// Tinted inline banner (warning / error / info).
class AppBanner extends StatelessWidget {
  const AppBanner({super.key, required this.tone, required this.message, this.icon, this.action});
  final Tone tone;
  final String message;
  final IconData? icon;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Semantics(
        liveRegion: true,
        child: Container(
          padding: const EdgeInsets.all(AppSpacing.md),
          decoration: BoxDecoration(
            color: tone.color.withValues(alpha: AppColors.tintAlpha),
            border: Border.all(color: tone.color),
            borderRadius: BorderRadius.circular(AppRadius.card),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(icon ?? Icons.info_outline, color: tone.color, size: AppSizes.icon),
                  const SizedBox(width: AppSpacing.sm),
                  Expanded(child: Text(message, style: Theme.of(context).textTheme.bodyMedium)),
                ],
              ),
              if (action != null) ...[const SizedBox(height: AppSpacing.sm), action!],
            ],
          ),
        ),
      );
}

/// Minimum-touch-size helper for custom tappables.
double touchTarget(BuildContext context) => FlavorScope.of(context).touchTarget;
