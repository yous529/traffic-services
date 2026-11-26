import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/async_value_view.dart';
import '../../app/providers.dart';
import '../citizen_providers.dart';

/// «إبراز رخصة القيادة» — works without login and without internet: it reads only
/// the licences saved on the device. Raises screen brightness while open; several
/// licences are switched by swiping (spec §1.1).
class LicenseDisplayScreen extends ConsumerStatefulWidget {
  const LicenseDisplayScreen({super.key});

  @override
  ConsumerState<LicenseDisplayScreen> createState() => _LicenseDisplayScreenState();
}

class _LicenseDisplayScreenState extends ConsumerState<LicenseDisplayScreen> {
  late final BrightnessService _brightness = ref.read(brightnessServiceProvider);
  int _page = 0;

  @override
  void initState() {
    super.initState();
    _brightness.raise();
  }

  @override
  void dispose() {
    _brightness.restore();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final saved = ref.watch(offlineLicensesProvider);
    return Scaffold(
      appBar: AppBar(title: Text(l.displayTitle)),
      body: SafeArea(
        child: AsyncValueView<List<LicenseDocument>>(
          value: saved,
          onRetry: () => ref.invalidate(offlineLicensesProvider),
          isEmpty: (list) => list.isEmpty,
          empty: EmptyView(icon: Icons.badge_outlined, title: l.displayTitle, message: l.displayEmpty),
          data: (list) => Column(
            children: [
              Expanded(
                child: PageView.builder(
                  itemCount: list.length,
                  onPageChanged: (i) => setState(() => _page = i),
                  itemBuilder: (_, i) => SingleChildScrollView(
                    padding: const EdgeInsets.all(AppSpacing.lg),
                    child: LicenseCard(license: list[i]),
                  ),
                ),
              ),
              if (list.length > 1)
                Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.lg),
                  child: Semantics(
                    liveRegion: true,
                    child: Column(
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            for (var i = 0; i < list.length; i++)
                              Container(
                                margin: const EdgeInsets.symmetric(horizontal: AppSpacing.xs),
                                width: AppSizes.badgeDot,
                                height: AppSizes.badgeDot,
                                decoration: BoxDecoration(
                                  color: i == _page ? AppColors.primary : AppColors.border,
                                  shape: BoxShape.circle,
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: AppSpacing.xs),
                        Text('${l.licensePageIndicator('${_page + 1}', '${list.length}')} • ${l.swipeHint}',
                            style: Theme.of(context).textTheme.bodySmall),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
