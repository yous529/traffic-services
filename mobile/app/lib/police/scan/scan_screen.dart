import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/providers.dart';
import 'qr_scanner.dart';

/// «مسح QR»: camera with a guide frame, torch, manual entry, and — in mock mode —
/// buttons that simulate a successful or failed scan (spec §2.2).
class ScanScreen extends ConsumerStatefulWidget {
  const ScanScreen({super.key});

  @override
  ConsumerState<ScanScreen> createState() => _ScanScreenState();
}

class _ScanScreenState extends ConsumerState<ScanScreen> {
  late final QrScannerSession _scanner = ref.read(qrScannerProvider).create();
  bool _torch = false;
  bool _handled = false;

  @override
  void dispose() {
    _scanner.dispose();
    super.dispose();
  }

  void _onCode(String code) {
    if (_handled || !mounted) return;
    _handled = true;
    context.pushReplacement('/lookup?qr=${Uri.encodeComponent(code)}');
  }

  Future<void> _manual() async {
    final l = AppLocalizations.of(context);
    final number = await showTextInputDialog(
      context,
      title: l.manualEntry,
      label: l.lookupField,
      confirmLabel: l.lookupAction,
      ltr: true,
      validator: (v) => (v ?? '').trim().isEmpty ? l.lookupEmptyQuery : null,
    );
    if (number != null && mounted) context.pushReplacement('/lookup?number=${Uri.encodeComponent(number.toUpperCase())}');
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    final simulate = ref.watch(scanSimulationProvider);
    return Scaffold(
      backgroundColor: AppColors.police,
      appBar: AppBar(title: Text(l.scanTitle)),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: Stack(
                fit: StackFit.expand,
                children: [
                  _scanner.view(context, _onCode),
                  // Guide frame.
                  Center(
                    child: Container(
                      width: AppSizes.qr * 1.2,
                      height: AppSizes.qr * 1.2,
                      decoration: BoxDecoration(
                        border: Border.all(color: AppColors.accent, width: AppSpacing.xs),
                        borderRadius: BorderRadius.circular(AppRadius.card),
                      ),
                    ),
                  ),
                  PositionedDirectional(
                    top: AppSpacing.lg,
                    start: AppSpacing.lg,
                    end: AppSpacing.lg,
                    child: Text(l.scanGuide, textAlign: TextAlign.center, style: t.titleMedium?.copyWith(color: AppColors.surface)),
                  ),
                ],
              ),
            ),
            Container(
              color: AppColors.surface,
              padding: const EdgeInsets.all(AppSpacing.lg),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(children: [
                    Expanded(
                      child: AppButton(
                        label: _torch ? l.torchOff : l.torchOn,
                        icon: _torch ? Icons.flashlight_off : Icons.flashlight_on,
                        variant: AppButtonVariant.secondary,
                        onPressed: () async {
                          await _scanner.toggleTorch();
                          if (mounted) setState(() => _torch = !_torch);
                        },
                      ),
                    ),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(child: AppButton(label: l.manualEntry, icon: Icons.keyboard, variant: AppButtonVariant.secondary, onPressed: _manual)),
                  ]),
                  if (simulate) ...[
                    const SizedBox(height: AppSpacing.md),
                    AppButton(
                      label: l.simulateValid,
                      variant: AppButtonVariant.text,
                      onPressed: () {
                        final backend = ref.read(mockBackendProvider);
                        final valid = backend.allLicenses.firstWhere((d) => d.status == DocumentStatus.active);
                        _onCode(valid.qrPayload);
                      },
                    ),
                    AppButton(
                      label: l.simulateForged,
                      variant: AppButtonVariant.text,
                      onPressed: () => _onCode('LYTRF|A00999999|119990000000|2020-01-01|FORGED'),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
