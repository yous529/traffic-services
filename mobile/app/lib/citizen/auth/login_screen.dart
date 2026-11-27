import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/providers.dart';

/// Brand block shown on the auth screens: logo, state line and app title.
class AuthHeader extends StatelessWidget {
  const AuthHeader({super.key, this.title});
  final String? title;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final t = Theme.of(context).textTheme;
    return Column(
      children: [
        Semantics(
          image: true,
          label: l.logoLabel,
          child: Container(
            width: AppSizes.logo,
            height: AppSizes.logo,
            decoration: BoxDecoration(color: AppColors.primary, borderRadius: BorderRadius.circular(AppRadius.card)),
            child: const Icon(Icons.verified_user_outlined, color: AppColors.surface, size: AppSizes.iconXl),
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        Text(l.appStateLine, style: t.bodySmall, textAlign: TextAlign.center),
        const SizedBox(height: AppSpacing.xs),
        Semantics(header: true, child: Text(title ?? l.citizenAppTitle, style: t.headlineSmall, textAlign: TextAlign.center)),
      ],
    );
  }
}

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _form = GlobalKey<FormState>();
  final _identifier = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  bool _submitting = false;
  bool _needsPhone = false;
  String? _error;
  DateTime? _lockedUntil;
  Timer? _ticker;

  @override
  void dispose() {
    _ticker?.cancel();
    _identifier.dispose();
    _phone.dispose();
    _password.dispose();
    super.dispose();
  }

  Duration get _remaining {
    final until = _lockedUntil;
    if (until == null) return Duration.zero;
    final d = until.difference(Clock.now());
    return d.isNegative ? Duration.zero : d;
  }

  void _startLockTimer(DateTime until) {
    _lockedUntil = until;
    _ticker?.cancel();
    _ticker = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return;
      if (_remaining == Duration.zero) {
        t.cancel();
        setState(() {
          _lockedUntil = null;
          _error = null;
        });
      } else {
        setState(() {});
      }
    });
  }

  Future<void> _submit() async {
    if (_submitting || _remaining > Duration.zero) return;
    if (!(_form.currentState?.validate() ?? false)) return;
    final l = AppLocalizations.of(context);
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final outcome = await ref.read(repositoriesProvider).auth.login(
            _identifier.text,
            _password.text,
            phone: _needsPhone ? _phone.text : null,
          );
      if (!mounted) return;
      switch (outcome) {
        case LoginSuccess(:final session):
          await ref.read(sessionProvider.notifier).signedIn(session);
          if (mounted) context.go('/home');
        case LoginPending(:final requestNo):
          context.go('/pending?no=$requestNo');
        case LoginRejected(:final reason):
          context.go('/rejected?reason=${Uri.encodeComponent(reason)}');
        case LoginSuspended(:final reason):
          setState(() => _error = reason == null || reason.isEmpty ? l.loginSuspended : l.loginSuspendedReason(reason));
        case LoginNeedsPhone():
          setState(() {
            _needsPhone = true;
            _error = l.loginNeedsPhone;
          });
        case LoginInvalid(:final attemptsLeft):
          setState(() => _error = l.loginInvalid('$attemptsLeft'));
        case LoginLocked(:final until):
          _startLockTimer(until);
          setState(() => _error = null);
      }
    } catch (e) {
      if (mounted) setState(() => _error = errorMessage(l, e));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  String _mmss(Duration d) => '${d.inMinutes}:${(d.inSeconds % 60).toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final v = Validators(l);
    final locked = _remaining > Duration.zero;
    return Scaffold(
      body: SafeArea(
        child: Form(
          key: _form,
          autovalidateMode: AutovalidateMode.onUnfocus,
          child: ListView(
            padding: const EdgeInsets.all(AppSpacing.xl),
            children: [
              const SizedBox(height: AppSpacing.xl),
              const AuthHeader(),
              const SizedBox(height: AppSpacing.xxl),
              if (locked) ...[
                AppBanner(tone: Tone.danger, icon: Icons.lock_clock, message: l.loginLocked(_mmss(_remaining))),
                const SizedBox(height: AppSpacing.lg),
              ] else if (_error != null) ...[
                AppBanner(tone: _needsPhone ? Tone.warning : Tone.danger, message: _error!),
                const SizedBox(height: AppSpacing.lg),
              ],
              AppTextField(
                label: l.fieldNameOrPhone,
                controller: _identifier,
                validator: v.nameOrPhone,
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.name, AutofillHints.telephoneNumber],
              ),
              if (_needsPhone) ...[
                const SizedBox(height: AppSpacing.lg),
                AppNumberField(label: l.fieldPhone, controller: _phone, validator: v.phone, maxLength: 10),
              ],
              const SizedBox(height: AppSpacing.lg),
              AppPasswordField(label: l.fieldPassword, controller: _password, validator: v.required, autofillHints: const [AutofillHints.password]),
              const SizedBox(height: AppSpacing.xl),
              AppButton(label: l.loginButton, onPressed: locked ? null : _submit, loading: _submitting),
              const SizedBox(height: AppSpacing.sm),
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                children: [
                  AppButton(label: l.forgotPassword, onPressed: () => context.push('/forgot'), variant: AppButtonVariant.text, expand: false),
                  AppButton(label: l.createAccount, onPressed: () => context.push('/register'), variant: AppButtonVariant.text, expand: false),
                ],
              ),
              const SizedBox(height: AppSpacing.xl),
              AppButton(
                label: l.showLicense,
                icon: Icons.badge_outlined,
                variant: AppButtonVariant.secondary,
                onPressed: () => context.push('/display'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
