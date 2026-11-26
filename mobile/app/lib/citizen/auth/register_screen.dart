import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/providers.dart';

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _form = GlobalKey<FormState>();
  final _first = TextEditingController();
  final _father = TextEditingController();
  final _grand = TextEditingController();
  final _family = TextEditingController();
  final _nid = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  DateTime? _birth;
  String? _city;
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    for (final c in [_first, _father, _grand, _family, _nid, _phone, _password, _confirm]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting) return;
    if (!(_form.currentState?.validate() ?? false)) return;
    final l = AppLocalizations.of(context);
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final requestNo = await ref.read(repositoriesProvider).auth.register(RegistrationInput(
            name: PersonName(first: _first.text.trim(), father: _father.text.trim(), grandfather: _grand.text.trim(), family: _family.text.trim()),
            nationalId: _nid.text.trim(),
            phone: _phone.text.trim(),
            birthDate: _birth!,
            city: _city!,
            password: _password.text,
          ));
      if (mounted) context.go('/pending?no=$requestNo');
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.code == ApiErrorCode.conflict ? l.registerDuplicate : l.actionFailed);
    } catch (e) {
      if (mounted) setState(() => _error = errorMessage(l, e));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final v = Validators(l);
    final f = Fmt(l);
    final today = Clock.today();
    const gap = SizedBox(height: AppSpacing.lg);
    return Scaffold(
      appBar: AppBar(title: Text(l.registerTitle)),
      body: SafeArea(
        child: Form(
          key: _form,
          autovalidateMode: AutovalidateMode.onUnfocus,
          child: ListView(
            padding: const EdgeInsets.all(AppSpacing.lg),
            children: [
              if (_error != null) ...[AppBanner(tone: Tone.danger, message: _error!), gap],
              SectionTitle(l.registerSectionName),
              Row(children: [
                Expanded(child: AppTextField(label: l.fieldFirstName, controller: _first, validator: v.required, textInputAction: TextInputAction.next)),
                const SizedBox(width: AppSpacing.md),
                Expanded(child: AppTextField(label: l.fieldFatherName, controller: _father, validator: v.required, textInputAction: TextInputAction.next)),
              ]),
              gap,
              Row(children: [
                Expanded(child: AppTextField(label: l.fieldGrandfatherName, controller: _grand, validator: v.required, textInputAction: TextInputAction.next)),
                const SizedBox(width: AppSpacing.md),
                Expanded(child: AppTextField(label: l.fieldFamilyName, controller: _family, validator: v.required, textInputAction: TextInputAction.next)),
              ]),
              SectionTitle(l.registerSectionDetails),
              AppNumberField(label: l.fieldNationalId, controller: _nid, validator: v.nationalId, maxLength: 12, onChanged: (_) => setState(() {})),
              Padding(
                padding: const EdgeInsets.only(top: AppSpacing.xs, right: AppSpacing.md),
                child: Builder(builder: (context) {
                  final g = genderFromNationalId(_nid.text);
                  return Semantics(
                    liveRegion: true,
                    child: Text(
                      l.fieldGenderDerived(g == null ? l.genderPending : f.gender(g)),
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: AppColors.textMuted),
                    ),
                  );
                }),
              ),
              gap,
              AppNumberField(label: l.fieldPhone, controller: _phone, validator: v.phone, maxLength: 10),
              gap,
              AppDateField(
                label: l.fieldBirthDate,
                lastDate: today,
                firstDate: DateTime(today.year - 100),
                validator: (d) => d == null ? l.vDate : (d.isAfter(today) ? l.vFutureDate : null),
                onChanged: (d) => _birth = d,
              ),
              gap,
              AppDropdown<String>(
                label: l.fieldCity,
                items: kLibyanCities,
                value: _city,
                itemLabel: (c) => c,
                onChanged: (c) => setState(() => _city = c),
                validator: (c) => c == null ? l.vRequired : null,
              ),
              SectionTitle(l.registerSectionPassword),
              AppPasswordField(label: l.fieldPassword, controller: _password, validator: v.password),
              gap,
              AppPasswordField(label: l.fieldPasswordConfirm, controller: _confirm, validator: v.confirm(() => _password.text)),
              const SizedBox(height: AppSpacing.xl),
              AppButton(label: l.registerSubmit, onPressed: _submit, loading: _submitting),
              const SizedBox(height: AppSpacing.xl),
            ],
          ),
        ),
      ),
    );
  }
}
