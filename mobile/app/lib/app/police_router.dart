import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../police/account/police_account_screen.dart';
import '../police/auth/police_login_screen.dart';
import '../police/home/police_home_screen.dart';
import '../police/incidents/incidents_screens.dart';
import '../police/lookup/lookup_result_screen.dart';
import '../police/police_providers.dart';
import '../police/scan/scan_screen.dart';
import '../police/violation/record_violation_screen.dart';
import '../shared/law_providers.dart';
import '../shared/laws_screens.dart';
import 'refresh_on_open.dart';

/// Root navigator of the police flavour.
final policeRootNavigatorKey = GlobalKey<NavigatorState>();

/// Short paths by design: everything is at most two taps from the home screen (spec §2.1).
final policeRouterProvider = Provider<GoRouter>((ref) {
  final refresh = ValueNotifier<int>(0);
  ref.listen(officerSessionProvider, (_, _) => refresh.value++);
  ref.onDispose(refresh.dispose);

  return GoRouter(
    navigatorKey: policeRootNavigatorKey,
    initialLocation: '/login',
    refreshListenable: refresh,
    redirect: (context, state) {
      final session = ref.read(officerSessionProvider);
      if (session.isLoading && !session.hasValue) return null;
      final signedIn = session.asData?.value != null;
      final atLogin = state.matchedLocation == '/login';
      if (!signedIn && !atLogin) return '/login';
      if (signedIn && atLogin) return '/home';
      return null;
    },
    routes: [
      GoRoute(path: '/login', builder: (_, _) => const PoliceLoginScreen()),
      GoRoute(path: '/home', builder: (_, _) => const PoliceHomeScreen()),
      GoRoute(path: '/scan', builder: (_, _) => const ScanScreen()),
      GoRoute(
        path: '/lookup',
        builder: (_, s) => LookupResultScreen(query: (qr: s.uri.queryParameters['qr'], number: s.uri.queryParameters['number'])),
      ),
      GoRoute(path: '/violation/new', builder: (_, s) => RecordViolationScreen(prefillNumber: s.uri.queryParameters['number'])),
      GoRoute(
        path: '/incidents',
        builder: (_, _) => RefreshOnOpen(providers: [incomingIncidentsProvider], child: const IncomingIncidentsScreen()),
        routes: [
          GoRoute(
            path: ':id',
            builder: (_, s) => RefreshOnOpen(
              providers: [incomingIncidentProvider],
              child: IncidentDetailsScreen(incidentId: s.pathParameters['id']!),
            ),
          ),
        ],
      ),
      GoRoute(
        path: '/laws',
        builder: (_, _) => RefreshOnOpen(providers: [lawsProvider], child: const LawsScreen()),
        routes: [GoRoute(path: ':id', builder: (_, s) => LawDetailsScreen(lawId: s.pathParameters['id']!))],
      ),
      GoRoute(path: '/account', builder: (_, _) => const PoliceAccountScreen()),
    ],
  );
});
