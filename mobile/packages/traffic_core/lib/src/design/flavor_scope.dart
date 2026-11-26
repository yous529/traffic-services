import 'package:flutter/widgets.dart';

import 'flavor.dart';

/// Makes the current flavour (touch target, header colour) available to shared widgets.
class FlavorScope extends InheritedWidget {
  const FlavorScope({super.key, required this.flavor, required super.child});

  final AppFlavor flavor;

  static AppFlavor of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<FlavorScope>()?.flavor ?? AppFlavor.citizen;

  @override
  bool updateShouldNotify(FlavorScope oldWidget) => oldWidget.flavor != flavor;
}
