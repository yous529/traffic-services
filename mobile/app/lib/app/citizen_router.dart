import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../citizen/account/account_screens.dart';
import '../citizen/account/account_edit_screens.dart';
import '../citizen/auth/account_state_screens.dart';
import '../citizen/auth/forgot_password_screen.dart';
import '../citizen/auth/login_screen.dart';
import '../citizen/auth/register_screen.dart';
import '../citizen/display/license_display_screen.dart';
import '../citizen/exams/exams_screen.dart';
import '../citizen/home/home_screen.dart';
import '../citizen/incident/incident_report_screen.dart';
import '../shared/laws_screens.dart';
import '../citizen/notifications/notifications_screen.dart';
import '../citizen/records/records_screen.dart';
import '../citizen/requests/requests_screens.dart';
import '../citizen/shell/citizen_shell.dart';
import '../citizen/violations/violations_screens.dart';
import '../citizen/wizard/conversion_wizard_screen.dart';
import '../citizen/wizard/license_wizard_screen.dart';
import 'providers.dart';
import 'refresh_on_open.dart';
import '../citizen/citizen_providers.dart';

/// Routes reachable without a session (spec §1.1: no bottom bar).
const _publicPaths = ['/login', '/register', '/forgot', '/pending', '/rejected', '/display'];

/// Root navigator (full-screen routes and the development sheet).
final citizenRootNavigatorKey = GlobalKey<NavigatorState>();

final citizenRouterProvider = Provider<GoRouter>((ref) {
  final refresh = ValueNotifier<int>(0);
  ref.listen(sessionProvider, (_, _) => refresh.value++);
  ref.onDispose(refresh.dispose);

  GoRoute fullScreen(String path, Widget Function(GoRouterState s) build, {List<RouteBase> routes = const []}) =>
      GoRoute(path: path, parentNavigatorKey: citizenRootNavigatorKey, builder: (_, s) => build(s), routes: routes);

  return GoRouter(
    navigatorKey: citizenRootNavigatorKey,
    initialLocation: '/login',
    refreshListenable: refresh,
    redirect: (context, state) {
      final session = ref.read(sessionProvider);
      if (session.isLoading && !session.hasValue) return null;
      final signedIn = session.asData?.value != null;
      final path = state.matchedLocation;
      final isPublic = _publicPaths.any(path.startsWith);
      if (!signedIn && !isPublic) return '/login';
      if (signedIn && path == '/login') return '/home';
      return null;
    },
    routes: [
      GoRoute(path: '/login', builder: (_, _) => const LoginScreen()),
      GoRoute(path: '/register', builder: (_, _) => const RegisterScreen()),
      GoRoute(path: '/forgot', builder: (_, _) => const ForgotPasswordScreen()),
      GoRoute(path: '/pending', builder: (_, s) => PendingScreen(requestNo: s.uri.queryParameters['no'] ?? '')),
      GoRoute(path: '/rejected', builder: (_, s) => RejectedScreen(reason: s.uri.queryParameters['reason'] ?? '')),
      GoRoute(path: '/display', builder: (_, _) => const LicenseDisplayScreen()),
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => CitizenShell(shell: shell),
        branches: [
          StatefulShellBranch(routes: [GoRoute(path: '/home', builder: (_, _) => const HomeScreen())]),
          StatefulShellBranch(routes: [
            GoRoute(path: '/requests', builder: (_, _) => const MyRequestsScreen(), routes: [
              fullScreen(':id', (s) => RefreshOnOpen(providers: [requestProvider], child: RequestTrackingScreen(requestId: s.pathParameters['id']!))),
            ]),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(path: '/violations', builder: (_, _) => const ViolationsScreen(), routes: [
              fullScreen(':id', (s) => RefreshOnOpen(providers: [violationProvider], child: ViolationDetailsScreen(violationId: s.pathParameters['id']!)), routes: [
                fullScreen('pay', (s) => PaymentScreen(violationId: s.pathParameters['id']!)),
              ]),
            ]),
          ]),
          StatefulShellBranch(routes: [GoRoute(path: '/records', builder: (_, _) => const RecordsScreen())]),
          StatefulShellBranch(routes: [
            GoRoute(path: '/account', builder: (_, _) => const AccountScreen(), routes: [
              fullScreen('password', (_) => const ChangePasswordScreen()),
              fullScreen('phone', (_) => const ChangePhoneScreen()),
              fullScreen('corrections', (_) => const CorrectionScreen()),
              fullScreen('notifications', (_) => const NotificationSettingsScreen()),
            ]),
          ]),
        ],
      ),
      fullScreen('/notifications', (_) => RefreshOnOpen(providers: [notificationsProvider], child: const NotificationsScreen())),
      fullScreen('/wizard', (s) => LicenseWizardScreen(
            type: RequestType.fromWire(s.uri.queryParameters['type'] ?? 'NEW'),
            resubmitId: s.uri.queryParameters['resubmit'],
          )),
      fullScreen('/conversion', (s) => ConversionWizardScreen(resubmitId: s.uri.queryParameters['resubmit'])),
      fullScreen('/submitted', (s) => RequestSubmittedScreen(
            requestNo: s.uri.queryParameters['no'] ?? '',
            requestId: s.uri.queryParameters['id'] ?? '',
          )),
      fullScreen('/exams', (_) => RefreshOnOpen(providers: [myRequestsProvider], child: const ExamsScreen())),
      fullScreen('/incident', (_) => const IncidentReportScreen()),
      fullScreen('/laws', (_) => const LawsScreen(), routes: [
        fullScreen(':id', (s) => LawDetailsScreen(lawId: s.pathParameters['id']!)),
      ]),
    ],
  );
});
