import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:traffic_core/traffic_core.dart';

/// Camera QR scanner behind an interface, so tests and screenshots use a fake view.
abstract interface class QrScannerSession {
  Widget view(BuildContext context, ValueChanged<String> onCode);
  Future<void> toggleTorch();
  void dispose();
}

abstract interface class QrScannerFactory {
  QrScannerSession create();
}

final qrScannerProvider = Provider<QrScannerFactory>((ref) => MobileScannerFactory());

/// Shows «محاكاة مسح ناجح/فاشل» buttons (spec §2.2: «في الوضع الوهمي»).
final scanSimulationProvider = Provider<bool>((ref) => true);

class MobileScannerFactory implements QrScannerFactory {
  @override
  QrScannerSession create() => _MobileScannerSession();
}

class _MobileScannerSession implements QrScannerSession {
  final _controller = MobileScannerController(detectionSpeed: DetectionSpeed.noDuplicates, formats: const [BarcodeFormat.qrCode]);

  @override
  Widget view(BuildContext context, ValueChanged<String> onCode) => MobileScanner(
        controller: _controller,
        onDetect: (capture) {
          final value = capture.barcodes.firstOrNull?.rawValue;
          if (value != null) onCode(value);
        },
        errorBuilder: (context, _) => ColoredBox(
          color: AppColors.police,
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(AppSpacing.xl),
              child: Text(
                AppLocalizations.of(context).cameraUnavailable,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(color: AppColors.surface),
              ),
            ),
          ),
        ),
      );

  @override
  Future<void> toggleTorch() => _controller.toggleTorch();

  @override
  void dispose() => _controller.dispose();
}

/// Camera-less scanner used by tests and screenshots.
class FakeQrScannerFactory implements QrScannerFactory {
  @override
  QrScannerSession create() => _FakeSession();
}

class _FakeSession implements QrScannerSession {
  @override
  Widget view(BuildContext context, ValueChanged<String> onCode) =>
      const ColoredBox(color: AppColors.police, child: Center(child: Icon(Icons.qr_code_2, color: AppColors.border, size: AppSizes.qr / 2)));

  @override
  Future<void> toggleTorch() async {}

  @override
  void dispose() {}
}
