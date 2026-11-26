import 'package:cupertino_ui/cupertino_ui.dart' show GlobalCupertinoLocalizations;
import 'package:flutter_localizations/flutter_localizations.dart' show GlobalWidgetsLocalizations;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:traffic_core/traffic_core.dart';

import 'police_router.dart';

/// Root widget of the `police` flavour: Arabic only, RTL, police header colour,
/// 48px touch targets and 16px+ body text (spec §2.1).
class PoliceApp extends ConsumerWidget {
  const PoliceApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return FlavorScope(
      flavor: AppFlavor.police,
      child: MaterialApp.router(
        routerConfig: ref.watch(policeRouterProvider),
        debugShowCheckedModeBanner: false,
        onGenerateTitle: (context) => AppLocalizations.of(context).policeAppTitle,
        locale: const Locale('ar'),
        supportedLocales: const [Locale('ar')],
        localizationsDelegates: const [
          AppLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        theme: buildAppTheme(AppFlavor.police),
      ),
    );
  }
}
