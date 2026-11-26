import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/async_value_view.dart';
import '../../app/providers.dart';
import '../citizen_providers.dart';

/// Notifications, newest first; unread ones are highlighted. Tapping opens the related screen.
class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  static const _shellRoutes = {'/home', '/requests', '/violations', '/records', '/account'};

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: Text(l.notifications)),
      body: AsyncValueView<List<AppNotification>>(
        value: ref.watch(notificationsProvider),
        onRetry: () => ref.invalidate(notificationsProvider),
        isEmpty: (list) => list.isEmpty,
        empty: EmptyView(icon: Icons.notifications_none, message: l.notificationsEmpty),
        data: (list) => ListView.separated(
          padding: const EdgeInsets.all(AppSpacing.lg),
          itemCount: list.length,
          separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.sm),
          itemBuilder: (_, i) {
            final n = list[i];
            return Semantics(
              label: n.read ? null : l.unreadLabel,
              child: AppCard(
                borderColor: n.read ? AppColors.border : AppColors.accent,
                onTap: () async {
                  if (!n.read) {
                    ref.read(repositoriesProvider).notifications.markRead(n.id).ignore();
                    ref.invalidate(notificationsProvider);
                  }
                  if (_shellRoutes.contains(n.route)) {
                    context.go(n.route);
                  } else {
                    context.push(n.route);
                  }
                },
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Container(
                    margin: const EdgeInsets.only(top: AppSpacing.sm),
                    width: AppSizes.badgeDot,
                    height: AppSizes.badgeDot,
                    decoration: BoxDecoration(color: n.read ? Colors.transparent : AppColors.accent, shape: BoxShape.circle),
                  ),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(n.title, style: n.read ? t.bodyLarge : t.titleMedium),
                      const SizedBox(height: AppSpacing.xs),
                      Text(n.body, style: t.bodyMedium),
                      const SizedBox(height: AppSpacing.xs),
                      Text(f.dateTime(n.at), style: t.bodySmall),
                    ]),
                  ),
                ]),
              ),
            );
          },
        ),
      ),
    );
  }
}
