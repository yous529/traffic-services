import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../citizen_providers.dart';

/// Notification bell with an accent count badge, used in every tab header.
class NotificationBell extends ConsumerWidget {
  const NotificationBell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final unread = ref.watch(notificationsProvider).asData?.value.where((n) => !n.read).length ?? 0;
    return CountBadge(
      count: unread,
      child: AppIconButton(
        icon: Icons.notifications_outlined,
        label: l.notificationsUnread('$unread'),
        color: AppColors.surface,
        onPressed: () => context.push('/notifications'),
      ),
    );
  }
}

/// Header used by the five tab screens.
PreferredSizeWidget tabAppBar(BuildContext context, String title) => AppBar(
      title: Text(title),
      automaticallyImplyLeading: false,
      actions: const [NotificationBell(), SizedBox(width: AppSpacing.sm)],
    );

/// Fixed bottom bar with five tabs (spec §1.2).
class CitizenShell extends StatelessWidget {
  const CitizenShell({super.key, required this.shell});
  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return Scaffold(
      body: shell,
      bottomNavigationBar: NavigationBar(
        selectedIndex: shell.currentIndex,
        onDestinationSelected: (i) => shell.goBranch(i, initialLocation: i == shell.currentIndex),
        destinations: [
          NavigationDestination(icon: const Icon(Icons.home_outlined), selectedIcon: const Icon(Icons.home), label: l.tabHome),
          NavigationDestination(icon: const Icon(Icons.assignment_outlined), selectedIcon: const Icon(Icons.assignment), label: l.tabRequests),
          NavigationDestination(icon: const Icon(Icons.receipt_long_outlined), selectedIcon: const Icon(Icons.receipt_long), label: l.tabViolations),
          NavigationDestination(icon: const Icon(Icons.badge_outlined), selectedIcon: const Icon(Icons.badge), label: l.tabRecords),
          NavigationDestination(icon: const Icon(Icons.person_outline), selectedIcon: const Icon(Icons.person), label: l.tabAccount),
        ],
      ),
    );
  }
}
