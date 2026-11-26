import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:traffic_core/traffic_core.dart';

import '../police_providers.dart';

/// «حسابي»: name, employee number, unit and sign-out (spec §2.2).
class PoliceAccountScreen extends ConsumerWidget {
  const PoliceAccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final officer = ref.watch(officerSessionProvider).asData?.value?.officer;
    return Scaffold(
      appBar: AppBar(title: Text(l.accountTitle)),
      body: ListView(padding: const EdgeInsets.all(AppSpacing.lg), children: [
        AppCard(
          child: Column(children: [
            InfoRow(label: l.officerName, value: officer?.fullName ?? ''),
            InfoRow(label: l.employeeNo, value: officer?.employeeNo ?? '', ltrValue: true),
            InfoRow(label: l.unit, value: officer?.unitName ?? ''),
          ]),
        ),
        const SizedBox(height: AppSpacing.xl),
        AppButton(
          label: l.logout,
          icon: Icons.logout,
          variant: AppButtonVariant.danger,
          onPressed: () async {
            final ok = await showConfirmDialog(context, title: l.logout, message: l.logoutConfirmPolice, confirmLabel: l.logout, danger: true);
            if (!ok) return;
            await ref.read(officerSessionProvider.notifier).logout();
            if (context.mounted) context.go('/login');
          },
        ),
      ]),
    );
  }
}
