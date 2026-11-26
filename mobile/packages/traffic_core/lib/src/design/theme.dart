import 'package:material_ui/material_ui.dart';

import 'flavor.dart';
import 'tokens.dart';

/// Font family bundled locally in this package (spec §0.2).
const String kFontFamily = 'packages/traffic_core/IBMPlexSansArabic';

TextStyle _style(double size, FontWeight weight, [Color color = AppColors.text]) =>
    TextStyle(fontFamily: kFontFamily, fontSize: size, fontWeight: weight, color: color, height: 1.5);

/// Material theme built only from tokens. RTL comes from the Arabic locale.
ThemeData buildAppTheme(AppFlavor flavor) {
  final touch = flavor.touchTarget;
  // Police app is used standing on the road in sunlight (spec §2.1): 16px+ body text.
  final outdoor = flavor == AppFlavor.police;
  final scheme = const ColorScheme.light(
    primary: AppColors.primary,
    onPrimary: AppColors.surface,
    secondary: AppColors.accent,
    onSecondary: AppColors.text,
    error: AppColors.danger,
    onError: AppColors.surface,
    surface: AppColors.surface,
    onSurface: AppColors.text,
    outline: AppColors.border,
  );

  final fieldBorder = OutlineInputBorder(
    borderRadius: BorderRadius.circular(AppRadius.field),
    borderSide: const BorderSide(color: AppColors.border),
  );

  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    fontFamily: kFontFamily,
    scaffoldBackgroundColor: AppColors.bg,
    materialTapTargetSize: MaterialTapTargetSize.padded,
    textTheme: TextTheme(
      displaySmall: _style(AppFontSize.xxl, AppFontWeight.bold),
      headlineSmall: _style(AppFontSize.xl, AppFontWeight.bold),
      titleLarge: _style(AppFontSize.lg, AppFontWeight.semibold),
      titleMedium: _style(AppFontSize.base, AppFontWeight.semibold),
      bodyLarge: _style(outdoor ? AppFontSize.lg : AppFontSize.base, AppFontWeight.regular),
      bodyMedium: _style(outdoor ? AppFontSize.base : AppFontSize.sm, AppFontWeight.regular),
      // Secondary text keeps a darker colour outdoors for sunlight contrast.
      bodySmall: _style(outdoor ? AppFontSize.sm : AppFontSize.xs, AppFontWeight.regular, outdoor ? AppColors.text : AppColors.textMuted),
      labelLarge: _style(outdoor ? AppFontSize.lg : AppFontSize.base, AppFontWeight.semibold),
      labelMedium: _style(outdoor ? AppFontSize.base : AppFontSize.sm, AppFontWeight.medium),
      labelSmall: _style(outdoor ? AppFontSize.sm : AppFontSize.xs, AppFontWeight.medium),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: flavor.headerColor,
      foregroundColor: AppColors.surface,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: _style(AppFontSize.lg, AppFontWeight.semibold, AppColors.surface),
    ),
    cardTheme: CardThemeData(
      color: AppColors.surface,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.card),
        side: const BorderSide(color: AppColors.border),
      ),
    ),
    dividerTheme: const DividerThemeData(color: AppColors.border, thickness: AppSizes.divider, space: AppSizes.divider),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: AppColors.surface,
      contentPadding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.md),
      border: fieldBorder,
      enabledBorder: fieldBorder,
      focusedBorder: fieldBorder.copyWith(borderSide: const BorderSide(color: AppColors.primary, width: AppSizes.borderStrong)),
      errorBorder: fieldBorder.copyWith(borderSide: const BorderSide(color: AppColors.danger)),
      focusedErrorBorder: fieldBorder.copyWith(borderSide: const BorderSide(color: AppColors.danger, width: AppSizes.borderStrong)),
      labelStyle: _style(AppFontSize.sm, AppFontWeight.medium, AppColors.textMuted),
      floatingLabelStyle: _style(AppFontSize.sm, AppFontWeight.medium, AppColors.primary),
      hintStyle: _style(AppFontSize.sm, AppFontWeight.regular, AppColors.textMuted),
      errorStyle: _style(AppFontSize.xs, AppFontWeight.medium, AppColors.danger),
      helperStyle: _style(AppFontSize.xs, AppFontWeight.regular, AppColors.textMuted),
      constraints: BoxConstraints(minHeight: touch),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: AppColors.text,
      contentTextStyle: _style(AppFontSize.sm, AppFontWeight.medium, AppColors.surface),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.card)),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: AppColors.surface,
      selectedColor: AppColors.primary.withValues(alpha: AppColors.tintAlpha),
      side: const BorderSide(color: AppColors.border),
      labelStyle: _style(AppFontSize.sm, AppFontWeight.medium),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.pill)),
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: AppColors.surface,
      indicatorColor: AppColors.primary.withValues(alpha: AppColors.tintAlpha),
      labelTextStyle: WidgetStatePropertyAll(_style(AppFontSize.xs, AppFontWeight.medium)),
      iconTheme: const WidgetStatePropertyAll(IconThemeData(color: AppColors.text, size: AppSizes.icon)),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: AppColors.surface,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.card)),
      titleTextStyle: _style(AppFontSize.lg, AppFontWeight.semibold),
      contentTextStyle: _style(AppFontSize.base, AppFontWeight.regular),
    ),
    switchTheme: SwitchThemeData(
      thumbColor: const WidgetStatePropertyAll(AppColors.surface),
      trackColor: WidgetStateProperty.resolveWith(
        (states) => states.contains(WidgetState.selected) ? AppColors.primary : AppColors.border,
      ),
      trackOutlineColor: const WidgetStatePropertyAll(AppColors.border),
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(color: AppColors.primary, linearTrackColor: AppColors.border),
  );
}
