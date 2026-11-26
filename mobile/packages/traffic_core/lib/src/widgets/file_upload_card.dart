import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';

import '../../l10n/gen/app_localizations.dart';
import '../design/tokens.dart';
import 'buttons.dart';

/// UI state of one upload (spec §0.5): empty, uploading with %, uploaded with
/// preview, rejected with reason, failed with retry.
sealed class UploadUiState {
  const UploadUiState();
}

class UploadEmpty extends UploadUiState {
  const UploadEmpty();
}

class UploadInProgress extends UploadUiState {
  const UploadInProgress(this.fraction, this.fileName);
  final double fraction;
  final String fileName;
}

class UploadUploaded extends UploadUiState {
  const UploadUploaded(this.fileName, this.preview);
  final String fileName;
  final Uint8List preview;
}

class UploadRejectedState extends UploadUiState {
  const UploadRejectedState(this.reason, {this.fileName});
  final String reason;
  final String? fileName;
}

class UploadFailedState extends UploadUiState {
  const UploadFailedState(this.fileName);
  final String fileName;
}

/// One document per card, uploaded on its own (spec §1.3 step 3).
class FileUploadCard extends StatelessWidget {
  const FileUploadCard({
    super.key,
    required this.label,
    required this.state,
    required this.onPick,
    this.onRetry,
    this.extra,
    this.errorText,
  });

  final String label;
  final UploadUiState state;
  final VoidCallback onPick;
  final VoidCallback? onRetry;

  /// Extra inputs under the file (issue date, certificate number…).
  final Widget? extra;

  /// Form-level error shown under the card (e.g. «يجب رفع هذا المستند»).
  final String? errorText;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    final borderColor = switch (state) {
      _ when errorText != null => AppColors.danger,
      UploadUploaded() => AppColors.success,
      UploadRejectedState() || UploadFailedState() => AppColors.danger,
      _ => errorText != null ? AppColors.danger : AppColors.border,
    };

    final Widget body = switch (state) {
      UploadEmpty() => InkWell(
          onTap: onPick,
          borderRadius: BorderRadius.circular(AppRadius.field),
          child: Container(
            constraints: const BoxConstraints(minHeight: AppSizes.thumb),
            padding: const EdgeInsets.all(AppSpacing.md),
            decoration: BoxDecoration(color: AppColors.bg, borderRadius: BorderRadius.circular(AppRadius.field)),
            child: Row(
              children: [
                const Icon(Icons.upload_file_outlined, color: AppColors.primary, size: AppSizes.iconLg),
                const SizedBox(width: AppSpacing.md),
                Expanded(child: Text(l.uploadEmpty, style: t.bodyMedium)),
              ],
            ),
          ),
        ),
      UploadInProgress(:final fraction, :final fileName) => Semantics(
          liveRegion: true,
          label: l.uploading('${(fraction * 100).round()}'),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(fileName, style: t.bodyMedium, overflow: TextOverflow.ellipsis),
              const SizedBox(height: AppSpacing.sm),
              ClipRRect(
                borderRadius: BorderRadius.circular(AppRadius.pill),
                child: LinearProgressIndicator(value: fraction, minHeight: AppSizes.progressBar),
              ),
              const SizedBox(height: AppSpacing.xs),
              Text(l.uploading('${(fraction * 100).round()}'), style: t.bodySmall),
            ],
          ),
        ),
      UploadUploaded(:final fileName, :final preview) => Row(
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(AppRadius.field),
              child: SizedBox.square(
                dimension: AppSizes.thumb,
                child: preview.isEmpty
                    ? const ColoredBox(color: AppColors.bg, child: Icon(Icons.description_outlined, color: AppColors.primary))
                    : Image.memory(preview, fit: BoxFit.cover, semanticLabel: l.uploadPreview(fileName),
                        errorBuilder: (_, _, _) => const ColoredBox(color: AppColors.bg, child: Icon(Icons.description_outlined, color: AppColors.primary))),
              ),
            ),
            const SizedBox(width: AppSpacing.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(fileName, style: t.bodyMedium, overflow: TextOverflow.ellipsis),
                  AppButton(label: l.uploadReplace, onPressed: onPick, variant: AppButtonVariant.text, expand: false),
                ],
              ),
            ),
          ],
        ),
      UploadRejectedState(:final reason) => Semantics(
          liveRegion: true,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(children: [
                const Icon(Icons.block, color: AppColors.danger, size: AppSizes.icon),
                const SizedBox(width: AppSpacing.sm),
                Text(l.uploadRejected, style: t.titleMedium?.copyWith(color: AppColors.danger)),
              ]),
              const SizedBox(height: AppSpacing.xs),
              Text(reason, style: t.bodyMedium),
              const SizedBox(height: AppSpacing.sm),
              AppButton(label: l.uploadChoose, onPressed: onPick, variant: AppButtonVariant.secondary, expand: false),
            ],
          ),
        ),
      UploadFailedState(:final fileName) => Semantics(
          liveRegion: true,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(children: [
                const Icon(Icons.error_outline, color: AppColors.danger, size: AppSizes.icon),
                const SizedBox(width: AppSpacing.sm),
                Text(l.uploadFailed, style: t.titleMedium?.copyWith(color: AppColors.danger)),
              ]),
              Text(fileName, style: t.bodySmall),
              const SizedBox(height: AppSpacing.sm),
              AppButton(label: l.commonRetry, onPressed: onRetry ?? onPick, variant: AppButtonVariant.secondary, expand: false, icon: Icons.refresh),
            ],
          ),
        ),
    };

    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: AppColors.surface,
        border: Border.all(color: borderColor),
        borderRadius: BorderRadius.circular(AppRadius.card),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: Text(label, style: t.titleMedium)),
              if (state is UploadUploaded) ...[
                const Icon(Icons.check_circle, color: AppColors.success, size: AppSizes.icon),
                const SizedBox(width: AppSpacing.xs),
                Text(l.uploaded, style: t.labelMedium),
              ],
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          body,
          if (extra != null) ...[const SizedBox(height: AppSpacing.md), extra!],
          if (errorText != null) ...[
            const SizedBox(height: AppSpacing.sm),
            Text(errorText!, style: t.bodySmall?.copyWith(color: AppColors.danger)),
          ],
        ],
      ),
    );
  }
}
