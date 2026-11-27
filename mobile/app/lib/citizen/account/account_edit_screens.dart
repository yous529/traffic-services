import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/async_value_view.dart';
import '../../app/providers.dart';
import '../citizen_providers.dart';

/// «تغيير رقم الهاتف»: the current password and the new number, then the code sent to it.
class ChangePhoneScreen extends ConsumerStatefulWidget {
  const ChangePhoneScreen({super.key});

  @override
  ConsumerState<ChangePhoneScreen> createState() => _ChangePhoneScreenState();
}

class _ChangePhoneScreenState extends ConsumerState<ChangePhoneScreen> {
  final _form = GlobalKey<FormState>();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _code = TextEditingController();
  bool _codeSent = false;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _phone.dispose();
    _password.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy || !(_form.currentState?.validate() ?? false)) return;
    final l = AppLocalizations.of(context);
    final users = ref.read(repositoriesProvider).users;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      if (!_codeSent) {
        await users.requestPhoneChange(_phone.text.trim(), _password.text);
        if (mounted) setState(() => _codeSent = true);
      } else {
        await users.confirmPhoneChange(_phone.text.trim(), _code.text.trim());
        ref.invalidate(profileProvider);
        if (!mounted) return;
        showToast(context, l.phoneChanged);
        context.pop();
      }
    } on ApiException catch (e) {
      setState(() => _error = switch (e.code) {
            ApiErrorCode.wrongPassword => l.wrongCurrentPassword,
            ApiErrorCode.wrongCode => l.forgotWrongCode,
            ApiErrorCode.conflict => l.phoneTaken,
            _ => l.actionFailed,
          });
    } catch (e) {
      setState(() => _error = errorMessage(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final v = Validators(l);
    return Scaffold(
      appBar: AppBar(title: Text(l.changePhone)),
      body: Form(
        key: _form,
        autovalidateMode: AutovalidateMode.onUnfocus,
        child: ListView(padding: const EdgeInsets.all(AppSpacing.lg), children: [
          if (_error != null) ...[AppBanner(tone: Tone.danger, message: _error!), const SizedBox(height: AppSpacing.lg)],
          AppNumberField(label: l.fieldNewPhone, controller: _phone, validator: v.phone, maxLength: 10),
          const SizedBox(height: AppSpacing.lg),
          if (!_codeSent)
            AppPasswordField(label: l.fieldCurrentPassword, controller: _password, validator: v.required)
          else ...[
            AppBanner(tone: Tone.success, message: l.codeSentTo(_phone.text.trim())),
            const SizedBox(height: AppSpacing.lg),
            AppNumberField(label: l.fieldOtp, controller: _code, validator: v.otp, maxLength: 6),
          ],
          const SizedBox(height: AppSpacing.xl),
          AppButton(label: _codeSent ? l.commonConfirm : l.sendCode, onPressed: _submit, loading: _busy),
        ]),
      ),
    );
  }
}

final myCorrectionsProvider = FutureProvider.autoDispose<List<ProfileCorrection>>((ref) => ref.watch(repositoriesProvider).users.myCorrections());

/// «طلب تصحيح البيانات»: name, national number and birth date change only after review.
class CorrectionScreen extends ConsumerStatefulWidget {
  const CorrectionScreen({super.key});

  @override
  ConsumerState<CorrectionScreen> createState() => _CorrectionScreenState();
}

class _CorrectionScreenState extends ConsumerState<CorrectionScreen> {
  final _form = GlobalKey<FormState>();
  final _first = TextEditingController();
  final _father = TextEditingController();
  final _grand = TextEditingController();
  final _family = TextEditingController();
  final _nationalId = TextEditingController();
  final _reason = TextEditingController();
  DateTime? _birth;
  bool _filled = false;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    for (final c in [_first, _father, _grand, _family, _nationalId, _reason]) {
      c.dispose();
    }
    super.dispose();
  }

  void _fill(CitizenProfile p) {
    if (_filled) return;
    _filled = true;
    _first.text = p.name.first;
    _father.text = p.name.father;
    _grand.text = p.name.grandfather;
    _family.text = p.name.family;
    _nationalId.text = p.nationalId;
    _birth = p.birthDate;
  }

  Future<void> _submit(CitizenProfile p) async {
    if (_busy || !(_form.currentState?.validate() ?? false)) return;
    final l = AppLocalizations.of(context);
    final name = PersonName(first: _first.text.trim(), father: _father.text.trim(), grandfather: _grand.text.trim(), family: _family.text.trim());
    final nameChanged = name.full != p.name.full;
    final idChanged = _nationalId.text.trim() != p.nationalId;
    final birthChanged = _birth != null && dateOnly(_birth!) != dateOnly(p.birthDate);
    if (!nameChanged && !idChanged && !birthChanged) {
      setState(() => _error = l.correctionNothingChanged);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(repositoriesProvider).users.requestCorrection(CorrectionInput(
            reason: _reason.text.trim(),
            name: nameChanged ? name : null,
            nationalId: idChanged ? _nationalId.text.trim() : null,
            birthDate: birthChanged ? _birth : null,
          ));
      ref.invalidate(myCorrectionsProvider);
      _reason.clear();
      if (mounted) showToast(context, l.correctionSent);
    } on ApiException catch (e) {
      setState(() => _error = switch (e.code) {
            ApiErrorCode.conflict => l.correctionAlreadyPending,
            ApiErrorCode.validation => l.correctionNothingChanged,
            _ => l.actionFailed,
          });
    } catch (e) {
      setState(() => _error = errorMessage(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final v = Validators(l);
    final f = Fmt(l);
    final today = Clock.today();
    return Scaffold(
      appBar: AppBar(title: Text(l.correctionTitle)),
      body: AsyncValueView<CitizenProfile>(
        value: ref.watch(profileProvider),
        onRetry: () => ref.invalidate(profileProvider),
        data: (p) {
          _fill(p);
          final history = ref.watch(myCorrectionsProvider).value ?? const <ProfileCorrection>[];
          final pending = history.any((c) => c.status == CorrectionStatus.pending);
          return Form(
            key: _form,
            autovalidateMode: AutovalidateMode.onUnfocus,
            child: ListView(padding: const EdgeInsets.all(AppSpacing.lg), children: [
              AppBanner(tone: Tone.primary, message: l.correctionHint),
              const SizedBox(height: AppSpacing.lg),
              if (_error != null) ...[AppBanner(tone: Tone.danger, message: _error!), const SizedBox(height: AppSpacing.lg)],
              Row(children: [
                Expanded(child: AppTextField(label: l.fieldFirstName, controller: _first, validator: v.required)),
                const SizedBox(width: AppSpacing.md),
                Expanded(child: AppTextField(label: l.fieldFatherName, controller: _father, validator: v.required)),
              ]),
              const SizedBox(height: AppSpacing.md),
              Row(children: [
                Expanded(child: AppTextField(label: l.fieldGrandfatherName, controller: _grand, validator: v.required)),
                const SizedBox(width: AppSpacing.md),
                Expanded(child: AppTextField(label: l.fieldFamilyName, controller: _family, validator: v.required)),
              ]),
              const SizedBox(height: AppSpacing.md),
              AppNumberField(label: l.fieldNationalId, controller: _nationalId, validator: v.nationalId, maxLength: 12),
              const SizedBox(height: AppSpacing.md),
              AppDateField(
                label: l.fieldBirthDate,
                initialValue: p.birthDate,
                lastDate: today,
                firstDate: DateTime(today.year - 100),
                validator: (d) => d == null ? l.vDate : (d.isAfter(today) ? l.vFutureDate : null),
                onChanged: (d) => _birth = d,
              ),
              const SizedBox(height: AppSpacing.md),
              AppTextField(label: l.correctionReason, controller: _reason, maxLines: 3, validator: v.description),
              const SizedBox(height: AppSpacing.xl),
              AppButton(label: l.submitCorrection, onPressed: pending ? null : () => _submit(p), loading: _busy),
              if (pending) ...[const SizedBox(height: AppSpacing.sm), Text(l.correctionAlreadyPending, textAlign: TextAlign.center)],
              if (history.isNotEmpty) ...[
                SectionTitle(l.myCorrections),
                for (final c in history)
                  Padding(
                    padding: const EdgeInsets.only(bottom: AppSpacing.md),
                    child: AppCard(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                        TitleRow(
                          title: Text(f.date(c.createdAt)),
                          trailing: StatusBadge(switch (c.status) {
                            CorrectionStatus.pending => StatusDef(l.correctionPending, Tone.warning),
                            CorrectionStatus.approved => StatusDef(l.correctionApproved, Tone.success),
                            CorrectionStatus.rejected => StatusDef(l.correctionRejected, Tone.danger),
                          }),
                        ),
                        const SizedBox(height: AppSpacing.sm),
                        Text(l.correctionRequested([
                          if (c.name != null) c.name!.full,
                          if (c.nationalId != null) c.nationalId!,
                          if (c.birthDate != null) f.date(c.birthDate!),
                        ].join(' • '))),
                        if (c.rejectionReason != null) Text(c.rejectionReason!, style: const TextStyle(color: AppColors.danger)),
                      ]),
                    ),
                  ),
              ],
            ]),
          );
        },
      ),
    );
  }
}
