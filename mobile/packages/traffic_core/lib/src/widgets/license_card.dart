import 'package:material_ui/material_ui.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../l10n/gen/app_localizations.dart';
import '../design/tokens.dart';
import '../domain/models.dart';
import '../domain/status_map.dart';
import '../util/format.dart';
import 'display.dart';

/// Placeholder personal photo drawn from tokens (the mock has no real photos).
class PersonPhoto extends StatelessWidget {
  const PersonPhoto({super.key, this.size = AppSizes.licensePhoto, this.semanticLabel});
  final double size;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) => Semantics(
        image: true,
        label: semanticLabel,
        child: Container(
          width: size,
          height: size * 1.25,
          decoration: BoxDecoration(
            color: AppColors.bg,
            border: Border.all(color: AppColors.border),
            borderRadius: BorderRadius.circular(AppRadius.field),
          ),
          child: Icon(Icons.person, size: size * 0.8, color: AppColors.primaryDark),
        ),
      );
}

/// Digital driving licence — the same design is used in the offline display
/// screen and in «رخصي وسجلاتي» (spec §1.1, §1.3).
class LicenseCard extends StatelessWidget {
  const LicenseCard({super.key, required this.license, this.qrSize = AppSizes.qr});

  final LicenseDocument license;
  final double qrSize;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    final t = Theme.of(context).textTheme;
    return Container(
      decoration: BoxDecoration(
        color: AppColors.surface,
        border: Border.all(color: AppColors.border),
        borderRadius: BorderRadius.circular(AppRadius.card),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            color: AppColors.primary,
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.md),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(l.licenseCardTitle, style: t.titleMedium?.copyWith(color: AppColors.surface)),
                Text(l.appStateLine, style: t.bodySmall?.copyWith(color: AppColors.surface)),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(AppSpacing.lg),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    PersonPhoto(semanticLabel: l.personalPhoto),
                    const SizedBox(width: AppSpacing.lg),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(license.holderName.full, style: t.titleLarge),
                          const SizedBox(height: AppSpacing.xs),
                          Text(license.nationalId, style: t.bodyLarge, textDirection: TextDirection.ltr),
                          const SizedBox(height: AppSpacing.sm),
                          StatusBadge(license.status.def(l)),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppSpacing.md),
                InfoRow(label: l.licenseCategory, value: f.category(license.category)),
                InfoRow(label: l.licenseNo, value: license.licenseNo, ltrValue: true),
                InfoRow(label: l.licenseIssueDate, value: f.date(license.issueDate)),
                InfoRow(label: l.licenseExpiryDate, value: f.date(license.expiryDate)),
                const SizedBox(height: AppSpacing.lg),
                Center(
                  child: QrImageView(
                    data: license.qrPayload,
                    size: qrSize,
                    padding: EdgeInsets.zero,
                    semanticsLabel: l.licenseQrLabel(license.licenseNo),
                    backgroundColor: AppColors.surface,
                    eyeStyle: const QrEyeStyle(eyeShape: QrEyeShape.square, color: AppColors.text),
                    dataModuleStyle: const QrDataModuleStyle(dataModuleShape: QrDataModuleShape.square, color: AppColors.text),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
