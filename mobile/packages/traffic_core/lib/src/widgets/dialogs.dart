import 'package:material_ui/material_ui.dart';

import '../../l10n/gen/app_localizations.dart';
import '../data/errors.dart';
import '../design/tokens.dart';
import 'buttons.dart';
import 'fields.dart';

/// Confirmation dialog. Resolves to true when confirmed.
Future<bool> showConfirmDialog(
  BuildContext context, {
  required String title,
  required String message,
  String? confirmLabel,
  bool danger = false,
}) async {
  final l = AppLocalizations.of(context);
  final result = await showDialog<bool>(
    context: context,
    barrierColor: AppColors.text.withValues(alpha: AppColors.scrimAlpha),
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: Text(message),
      actionsPadding: const EdgeInsets.all(AppSpacing.lg),
      actions: [
        Row(
          children: [
            Expanded(
              child: AppButton(label: l.commonCancel, onPressed: () => Navigator.of(ctx).pop(false), variant: AppButtonVariant.secondary),
            ),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
              child: AppButton(
                label: confirmLabel ?? l.commonConfirm,
                onPressed: () => Navigator.of(ctx).pop(true),
                variant: danger ? AppButtonVariant.danger : AppButtonVariant.primary,
              ),
            ),
          ],
        ),
      ],
    ),
  );
  return result ?? false;
}

enum ToastKind { success, warning, error }

/// Transient message (SnackBar) of three kinds: success, warning, error (spec §0.5).
void showToast(BuildContext context, String message, {ToastKind kind = ToastKind.success}) {
  final l = AppLocalizations.of(context);
  final (icon, color, label) = switch (kind) {
    ToastKind.success => (Icons.check_circle, AppColors.success, l.toastSuccess),
    ToastKind.warning => (Icons.warning_amber_rounded, AppColors.accent, l.toastWarning),
    ToastKind.error => (Icons.error, AppColors.danger, l.toastError),
  };
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      content: Semantics(
        liveRegion: true,
        label: '$label: $message',
        excludeSemantics: true,
        child: Row(
          children: [
            Icon(icon, color: color, size: AppSizes.icon),
            const SizedBox(width: AppSpacing.sm),
            Expanded(child: Text(message)),
          ],
        ),
      ),
    ));
}

/// User-facing message for a failed action.
String errorMessage(AppLocalizations l, Object error) => switch (error) {
      NetworkException() => l.systemOfflineBody,
      ApiException(code: ApiErrorCode.outsideServiceArea) => l.outsideServiceArea,
      _ => l.actionFailed,
    };

/// Dialog with one validated text field. Resolves to the trimmed text, or null when
/// cancelled. The dialog owns its controller, so it lives as long as the dialog does.
Future<String?> showTextInputDialog(
  BuildContext context, {
  required String title,
  required String label,
  required String confirmLabel,
  FormFieldValidator<String>? validator,
  int maxLines = 1,
  bool ltr = false,
}) =>
    showDialog<String>(
      context: context,
      barrierColor: AppColors.text.withValues(alpha: AppColors.scrimAlpha),
      builder: (_) => _TextInputDialog(title: title, label: label, confirmLabel: confirmLabel, validator: validator, maxLines: maxLines, ltr: ltr),
    );

class _TextInputDialog extends StatefulWidget {
  const _TextInputDialog({
    required this.title,
    required this.label,
    required this.confirmLabel,
    required this.validator,
    required this.maxLines,
    required this.ltr,
  });

  final String title;
  final String label;
  final String confirmLabel;
  final FormFieldValidator<String>? validator;
  final int maxLines;
  final bool ltr;

  @override
  State<_TextInputDialog> createState() => _TextInputDialogState();
}

class _TextInputDialogState extends State<_TextInputDialog> {
  final _form = GlobalKey<FormState>();
  final _controller = TextEditingController();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return AlertDialog(
      title: Text(widget.title),
      content: Form(
        key: _form,
        child: AppTextField(label: widget.label, controller: _controller, validator: widget.validator, maxLines: widget.maxLines, ltr: widget.ltr),
      ),
      actionsPadding: const EdgeInsets.all(AppSpacing.lg),
      actions: [
        Row(children: [
          Expanded(child: AppButton(label: l.commonCancel, variant: AppButtonVariant.secondary, onPressed: () => Navigator.of(context).pop())),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: AppButton(
              label: widget.confirmLabel,
              onPressed: () {
                if (_form.currentState?.validate() ?? false) Navigator.of(context).pop(_controller.text.trim());
              },
            ),
          ),
        ]),
      ],
    );
  }
}
