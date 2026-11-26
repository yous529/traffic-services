import 'package:flutter/painting.dart';

import 'tokens.dart';

/// The two flavours of the mobile project (spec §0.2): `citizen` and `police`.
enum AppFlavor {
  citizen,
  police;

  /// Header / identity colour.
  Color get headerColor => this == AppFlavor.citizen ? AppColors.primary : AppColors.police;

  /// Minimum touch target (44 citizen, 48 police — spec §0.9-4).
  double get touchTarget => this == AppFlavor.citizen ? AppSizes.touchCitizen : AppSizes.touchPolice;

  /// Base body font size (police app is used outdoors: 16 minimum everywhere).
  double get bodyFontSize => AppFontSize.base;
}
