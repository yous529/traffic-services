import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:traffic_core/traffic_core.dart';

import '../citizen/citizen_providers.dart';
import 'citizen_router.dart';
import 'providers.dart';

/// Development-only tools (spec §0.6 / §1.4): force failures or offline in the mock
/// layer, and simulate the administration («اعتماد وهمي», advancing a request).
class DevPanelOverlay extends StatelessWidget {
  const DevPanelOverlay({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return Stack(children: [
      child,
      PositionedDirectional(
        start: AppSpacing.sm,
        bottom: AppSpacing.xxxl * 2,
        child: Material(
          color: AppColors.warning,
          shape: const CircleBorder(),
          child: IconButton(
            tooltip: l.devTitle,
            icon: Icon(Icons.bug_report_outlined, color: AppColors.surface, semanticLabel: l.devTitle),
            onPressed: () => _open(context),
          ),
        ),
      ),
    ]);
  }

  void _open(BuildContext context) {
    final navContext = citizenRootNavigatorKey.currentContext;
    if (navContext == null) return;
    showModalBottomSheet<void>(
      context: navContext,
      builder: (_) => const _DevSheet(),
    );
  }
}

class _DevSheet extends ConsumerStatefulWidget {
  const _DevSheet();

  @override
  ConsumerState<_DevSheet> createState() => _DevSheetState();
}

class _DevSheetState extends ConsumerState<_DevSheet> {
  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final backend = ref.read(mockBackendProvider);
    void refreshAll() {
      invalidateCitizenData(ref);
      ref.invalidate(profileProvider);
    }

    return SafeArea(
      child: ListView(
        shrinkWrap: true,
        padding: const EdgeInsets.all(AppSpacing.lg),
        children: [
          Text(l.devTitle, style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: AppSpacing.md),
          for (final (mode, label) in [(MockMode.normal, l.devNormal), (MockMode.fail, l.devFail), (MockMode.offline, l.devOffline)]) ...[
            ChoiceTile(
              title: label,
              selected: MockConfig.mode == mode,
              onTap: () {
                setState(() => MockConfig.mode = mode);
                refreshAll();
              },
            ),
            const SizedBox(height: AppSpacing.sm),
          ],
          const Divider(),
          const SizedBox(height: AppSpacing.sm),
          AppButton(
            label: l.devApprove,
            variant: AppButtonVariant.secondary,
            onPressed: () {
              backend.approvePendingAccounts();
              showToast(context, l.devDone);
            },
          ),
          const SizedBox(height: AppSpacing.sm),
          AppButton(
            label: l.devAdvance,
            variant: AppButtonVariant.secondary,
            onPressed: () {
              backend.advanceActiveRequest();
              refreshAll();
              showToast(context, l.devDone);
            },
          ),
        ],
      ),
    );
  }
}
