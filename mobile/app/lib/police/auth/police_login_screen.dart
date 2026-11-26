import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/providers.dart';
import '../police_providers.dart';

/// «تطبيق رجل المرور» sign-in: employee number + password, on the police colour.
class PoliceLoginScreen extends ConsumerStatefulWidget {
  const PoliceLoginScreen({super.key});

  @override
  ConsumerState<PoliceLoginScreen> createState() => _PoliceLoginScreenState();
}

class _PoliceLoginScreenState extends ConsumerState<PoliceLoginScreen> {
  final _form = GlobalKey<FormState>();
  final _employeeNo = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _employeeNo.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy || !(_form.currentState?.validate() ?? false)) return;
    final l = AppLocalizations.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final session = await ref.read(repositoriesProvider).officerAuth.login(_employeeNo.text, _password.text);
      ref.read(officerSessionProvider.notifier).signedIn(session);
      if (mounted) context.go('/home');
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.code == ApiErrorCode.wrongPassword ? l.policeLoginInvalid : l.actionFailed);
    } catch (e) {
      if (mounted) setState(() => _error = errorMessage(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final v = Validators(l);
    final t = Theme.of(context).textTheme;
    return Scaffold(
      backgroundColor: AppColors.police,
      body: SafeArea(
        child: Form(
          key: _form,
          autovalidateMode: AutovalidateMode.onUnfocus,
          child: ListView(
            padding: const EdgeInsets.all(AppSpacing.xl),
            children: [
              const SizedBox(height: AppSpacing.xxl),
              Semantics(
                image: true,
                label: l.logoLabel,
                child: const Icon(Icons.local_police_outlined, color: AppColors.accent, size: AppSizes.logo),
              ),
              const SizedBox(height: AppSpacing.md),
              Text(l.appStateLine, style: t.bodyMedium?.copyWith(color: AppColors.surface), textAlign: TextAlign.center),
              const SizedBox(height: AppSpacing.xs),
              Semantics(
                header: true,
                child: Text(l.policeAppTitle, style: t.displaySmall?.copyWith(color: AppColors.surface), textAlign: TextAlign.center),
              ),
              const SizedBox(height: AppSpacing.xxl),
              Container(
                padding: const EdgeInsets.all(AppSpacing.xl),
                decoration: BoxDecoration(color: AppColors.surface, borderRadius: BorderRadius.circular(AppRadius.card)),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (_error != null) ...[AppBanner(tone: Tone.danger, message: _error!), const SizedBox(height: AppSpacing.lg)],
                    AppNumberField(label: l.fieldEmployeeNo, controller: _employeeNo, validator: v.required, maxLength: 10),
                    const SizedBox(height: AppSpacing.lg),
                    AppPasswordField(label: l.fieldPassword, controller: _password, validator: v.required),
                    const SizedBox(height: AppSpacing.xl),
                    AppButton(label: l.loginButton, onPressed: _submit, loading: _busy),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
