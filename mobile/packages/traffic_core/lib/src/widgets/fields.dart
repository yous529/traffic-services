import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import '../../l10n/gen/app_localizations.dart';
import '../design/tokens.dart';
import '../util/clock.dart';

/// Text field: the error appears under the field (spec §0.5). Validation runs when
/// the field loses focus because forms use `AutovalidateMode.onUnfocus`.
class AppTextField extends StatelessWidget {
  const AppTextField({
    super.key,
    required this.label,
    required this.controller,
    this.validator,
    this.keyboardType,
    this.ltr = false,
    this.hint,
    this.helper,
    this.maxLength,
    this.maxLines = 1,
    this.readOnly = false,
    this.onChanged,
    this.inputFormatters,
    this.textInputAction,
    this.autofillHints,
  });

  final String label;
  final TextEditingController controller;
  final FormFieldValidator<String>? validator;
  final TextInputType? keyboardType;

  /// Left-to-right content (phones, IDs, numbers) inside the RTL layout.
  final bool ltr;
  final String? hint;
  final String? helper;
  final int? maxLength;
  final int maxLines;
  final bool readOnly;
  final ValueChanged<String>? onChanged;
  final List<TextInputFormatter>? inputFormatters;
  final TextInputAction? textInputAction;
  final Iterable<String>? autofillHints;

  @override
  Widget build(BuildContext context) {
    return TextFormField(
      controller: controller,
      validator: validator,
      keyboardType: keyboardType,
      textDirection: ltr ? TextDirection.ltr : null,
      textAlign: ltr ? TextAlign.right : TextAlign.start,
      maxLength: maxLength,
      maxLines: maxLines,
      readOnly: readOnly,
      onChanged: onChanged,
      inputFormatters: inputFormatters,
      textInputAction: textInputAction,
      autofillHints: autofillHints,
      decoration: InputDecoration(
        labelText: label,
        hintText: hint,
        helperText: helper,
        helperMaxLines: 2,
        errorMaxLines: 3,
        counterText: '',
        fillColor: readOnly ? AppColors.bg : AppColors.surface,
      ),
    );
  }
}

/// Digits-only field (national number, phone, OTP, certificate number).
class AppNumberField extends StatelessWidget {
  const AppNumberField({
    super.key,
    required this.label,
    required this.controller,
    this.validator,
    this.maxLength,
    this.helper,
    this.onChanged,
    this.allowSeparators = false,
  });

  final String label;
  final TextEditingController controller;
  final FormFieldValidator<String>? validator;
  final int? maxLength;
  final String? helper;
  final ValueChanged<String>? onChanged;

  /// Allows `/` and `-` (certificate / paper licence numbers).
  final bool allowSeparators;

  @override
  Widget build(BuildContext context) => AppTextField(
        label: label,
        controller: controller,
        validator: validator,
        keyboardType: TextInputType.number,
        ltr: true,
        maxLength: maxLength,
        helper: helper,
        onChanged: onChanged,
        inputFormatters: [FilteringTextInputFormatter.allow(RegExp(allowSeparators ? r'[0-9/\-]' : r'[0-9]'))],
      );
}

/// Password field with a show/hide button that has an accessible label.
class AppPasswordField extends StatefulWidget {
  const AppPasswordField({super.key, required this.label, required this.controller, this.validator, this.autofillHints});

  final String label;
  final TextEditingController controller;
  final FormFieldValidator<String>? validator;
  final Iterable<String>? autofillHints;

  @override
  State<AppPasswordField> createState() => _AppPasswordFieldState();
}

class _AppPasswordFieldState extends State<AppPasswordField> {
  bool _visible = false;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return TextFormField(
      controller: widget.controller,
      validator: widget.validator,
      obscureText: !_visible,
      autofillHints: widget.autofillHints,
      textDirection: TextDirection.ltr,
      textAlign: TextAlign.right,
      decoration: InputDecoration(
        labelText: widget.label,
        errorMaxLines: 3,
        suffixIcon: IconButton(
          tooltip: _visible ? l.hidePassword : l.showPassword,
          onPressed: () => setState(() => _visible = !_visible),
          icon: Icon(_visible ? Icons.visibility_off_outlined : Icons.visibility_outlined,
              semanticLabel: _visible ? l.hidePassword : l.showPassword),
        ),
      ),
    );
  }
}

/// Date field that always shows `dd/mm/yyyy` with western digits (spec §0.3). The
/// citizen can type the date or open the calendar from the side button.
class AppDateField extends StatefulWidget {
  const AppDateField({
    super.key,
    required this.label,
    this.initialValue,
    this.validator,
    this.onChanged,
    this.firstDate,
    this.lastDate,
  });

  final String label;
  final DateTime? initialValue;
  final FormFieldValidator<DateTime>? validator;
  final ValueChanged<DateTime>? onChanged;
  final DateTime? firstDate;
  final DateTime? lastDate;

  @override
  State<AppDateField> createState() => _AppDateFieldState();
}

class _AppDateFieldState extends State<AppDateField> {
  late final _controller = TextEditingController(text: widget.initialValue == null ? '' : _fmt(widget.initialValue!));

  static String _fmt(DateTime d) => '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}';

  /// `25/11/2026` → DateTime, or null when the text is not a real date.
  static DateTime? parse(String text) {
    final m = RegExp(r'^(\d{1,2})/(\d{1,2})/(\d{4})$').firstMatch(text.trim());
    if (m == null) return null;
    final d = int.parse(m.group(1)!), mo = int.parse(m.group(2)!), y = int.parse(m.group(3)!);
    final date = DateTime(y, mo, d);
    return (date.day == d && date.month == mo) ? date : null;
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _pick() async {
    final today = Clock.today();
    final current = parse(_controller.text);
    final last = widget.lastDate ?? DateTime(today.year + 20);
    final picked = await showDatePicker(
      context: context,
      initialDate: current ?? (last.isBefore(today) ? last : today),
      firstDate: widget.firstDate ?? DateTime(1900),
      lastDate: last,
      helpText: widget.label,
    );
    if (picked == null) return;
    _controller.text = _fmt(picked);
    widget.onChanged?.call(picked);
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return TextFormField(
      controller: _controller,
      keyboardType: TextInputType.datetime,
      textDirection: TextDirection.ltr,
      textAlign: TextAlign.right,
      inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9/]')), LengthLimitingTextInputFormatter(10)],
      onChanged: (text) {
        final d = parse(text);
        if (d != null) widget.onChanged?.call(d);
      },
      validator: (text) {
        final d = parse(text ?? '');
        if ((text ?? '').trim().isNotEmpty && d == null) return l.vDate;
        return widget.validator?.call(d);
      },
      decoration: InputDecoration(
        labelText: widget.label,
        hintText: l.dateHint,
        errorMaxLines: 3,
        suffixIcon: IconButton(
          tooltip: l.pickDate,
          onPressed: _pick,
          icon: Icon(Icons.calendar_month_outlined, semanticLabel: l.pickDate),
        ),
      ),
    );
  }
}

/// Drop-down list with the same look as the other fields.
class AppDropdown<T> extends StatelessWidget {
  const AppDropdown({
    super.key,
    required this.label,
    required this.items,
    required this.value,
    required this.onChanged,
    required this.itemLabel,
    this.validator,
  });

  final String label;
  final List<T> items;
  final T? value;
  final ValueChanged<T?> onChanged;
  final String Function(T) itemLabel;
  final FormFieldValidator<T>? validator;

  @override
  Widget build(BuildContext context) {
    return DropdownButtonFormField<T>(
      initialValue: value,
      isExpanded: true,
      validator: validator,
      onChanged: onChanged,
      decoration: InputDecoration(labelText: label, errorMaxLines: 3),
      items: [for (final item in items) DropdownMenuItem<T>(value: item, child: Text(itemLabel(item)))],
    );
  }
}
