import 'package:material_ui/material_ui.dart';
import 'package:cupertino_ui/cupertino_ui.dart' show GlobalCupertinoLocalizations;
import 'package:flutter_localizations/flutter_localizations.dart' show GlobalWidgetsLocalizations;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:traffic_core/traffic_core.dart';

import 'citizen_router.dart';
import 'dev_panel.dart';

/// Whether the development panel (mock failure / mock approval) is shown.
final devToolsEnabledProvider = Provider<bool>((ref) => false);

/// Root widget of the `citizen` flavour: Arabic only, RTL, citizen theme.
class CitizenApp extends ConsumerWidget {
  const CitizenApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(citizenRouterProvider);
    final devTools = ref.watch(devToolsEnabledProvider);
    return FlavorScope(
      flavor: AppFlavor.citizen,
      child: MaterialApp.router(
        routerConfig: router,
        debugShowCheckedModeBanner: false,
        onGenerateTitle: (context) => AppLocalizations.of(context).citizenAppTitle,
        locale: const Locale('ar'),
        supportedLocales: const [Locale('ar')],
        localizationsDelegates: const [
          AppLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        theme: buildAppTheme(AppFlavor.citizen),
        builder: (context, child) => devTools ? DevPanelOverlay(child: child!) : child!,
      ),
    );
  }
}
