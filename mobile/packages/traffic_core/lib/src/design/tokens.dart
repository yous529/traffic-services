import 'package:flutter/painting.dart';

/// Design tokens — the single source of truth (spec §0.4).
/// No colour, size, radius or font size may be written anywhere else.
abstract final class AppColors {
  static const primary = Color(0xFF0B6B57);
  static const primaryDark = Color(0xFF08503F);
  static const police = Color(0xFF0F2A43);
  static const accent = Color(0xFFC8A24B);
  static const success = Color(0xFF1E9E6A);
  static const warning = Color(0xFFB78200);
  static const danger = Color(0xFFD64545);
  static const bg = Color(0xFFF6F8F7);
  static const surface = Color(0xFFFFFFFF);
  static const text = Color(0xFF1B2420);
  static const textMuted = Color(0xFF5C6B66);
  static const border = Color(0xFFDDE3E1);

  /// Alpha used for tinted status fills (badge background = token at this alpha).
  static const tintAlpha = 0.14;

  /// Scrim behind dialogs/sheets.
  static const scrimAlpha = 0.45;
}

/// Spacing scale: 4, 8, 12, 16, 24, 32, 48.
abstract final class AppSpacing {
  static const double xs = 4;
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 24;
  static const double xxl = 32;
  static const double xxxl = 48;
}

/// Corner radius: 8 fields, 12 cards & buttons, 999 badges.
abstract final class AppRadius {
  static const double field = 8;
  static const double card = 12;
  static const double pill = 999;
}

/// Font sizes: 12, 14, 16, 18, 22, 28.
abstract final class AppFontSize {
  static const double xs = 12;
  static const double sm = 14;
  static const double base = 16;
  static const double lg = 18;
  static const double xl = 22;
  static const double xxl = 28;
}

/// Component dimensions not covered by the spacing scale, defined once here.
abstract final class AppSizes {
  /// Minimum touch target in the citizen app (spec §0.9-4).
  static const double touchCitizen = 44;

  /// Minimum touch target in the police app (spec §0.9-4).
  static const double touchPolice = 48;

  static const double iconSm = 16;
  static const double icon = 24;
  static const double iconLg = 32;
  static const double iconXl = 48;
  static const double badgeDot = 8;
  static const double divider = 1;
  static const double borderStrong = 2;
  static const double progressBar = 8;
  static const double stepDot = 32;
  static const double timelineDot = 24;
  static const double thumb = 72;
  static const double avatar = 96;
  static const double licensePhoto = 112;
  static const double qr = 220;
  static const double qrSmall = 120;
  static const double logo = 72;
  static const double mapHeight = 360;
  static const double gridTileHeight = 104;
  static const double skeletonLine = 16;
  static const double skeletonBlock = 96;
  static const double sheetMaxWidth = 390;
}

/// Font weights used by the app (IBM Plex Sans Arabic ships 400/500/600/700).
abstract final class AppFontWeight {
  static const regular = FontWeight.w400;
  static const medium = FontWeight.w500;
  static const semibold = FontWeight.w600;
  static const bold = FontWeight.w700;
}
