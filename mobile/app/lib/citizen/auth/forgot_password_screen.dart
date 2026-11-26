import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/providers.dart';

/// Three steps: phone → 6-digit code (60 s resend timer) → new password (spec §1.1).
class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  static const resendSeconds = 60;
  final _forms = [GlobalKey<FormState>(), GlobalKey<FormState>(), GlobalKey<FormState>()];
  final _phone = TextEditingController();
  final _code = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  int _step = 0;
  bool _busy = false;
  String? _error;
  String? _resetToken;
  int _secondsLeft = 0;
  Timer? _timer;

  @override
  void dispose() {
    _timer?.cancel();
    for (final c in [_phone, _code, _password, _confirm]) {
      c.dispose();
    }
    super.dispose();
  }

  void _startTimer() {
    _timer?.cancel();
    setState(() => _secondsLeft = resendSeconds);
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return;
      setState(() => _secondsLeft--);
      if (_secondsLeft <= 0) t.cancel();
    });
  }

  Future<void> _run(Future<void> Function() action) async {
    final l = AppLocalizations.of(context);
    if (_busy) return;
    if (!(_forms[_step].currentState?.validate() ?? false)) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action();
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _error = switch (e.code) {
            ApiErrorCode.notFound => l.forgotUnknownPhone,
            ApiErrorCode.wrongCode => l.forgotWrongCode,
            _ => l.actionFailed,
          });
    } catch (e) {
      if (mounted) setState(() => _error = errorMessage(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _sendCode() => _run(() async {
        await ref.read(repositoriesProvider).auth.requestPasswordOtp(_phone.text.trim());
        _startTimer();
        setState(() => _step = 1);
      });

  Future<void> _resend() async {
    try {
      await ref.read(repositoriesProvider).auth.requestPasswordOtp(_phone.text.trim());
      _startTimer();
      if (mounted) showToast(context, AppLocalizations.of(context).codeResent);
    } catch (e) {
      if (mounted) showToast(context, errorMessage(AppLocalizations.of(context), e), kind: ToastKind.error);
    }
  }

  Future<void> _verify() => _run(() async {
        _resetToken = await ref.read(repositoriesProvider).auth.verifyOtp(_phone.text.trim(), _code.text.trim());
        _timer?.cancel();
        setState(() => _step = 2);
      });

  Future<void> _reset() => _run(() async {
        await ref.read(repositoriesProvider).auth.resetPassword(_resetToken!, _password.text);
        if (!mounted) return;
        showToast(context, AppLocalizations.of(context).forgotDone);
        context.go('/login');
      });

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final v = Validators(l);
    final steps = [l.forgotStepPhone, l.forgotStepOtp, l.forgotStepPassword];
    final content = switch (_step) {
      0 => Form(
          key: _forms[0],
          autovalidateMode: AutovalidateMode.onUnfocus,
          child: Column(children: [
            AppNumberField(label: l.fieldPhone, controller: _phone, validator: v.phone, maxLength: 10),
            const SizedBox(height: AppSpacing.xl),
            AppButton(label: l.forgotSendCode, onPressed: _sendCode, loading: _busy),
          ]),
        ),
      1 => Form(
          key: _forms[1],
          autovalidateMode: AutovalidateMode.onUnfocus,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(l.forgotCodeSent(_phone.text.trim()), style: Theme.of(context).textTheme.bodyLarge),
            const SizedBox(height: AppSpacing.lg),
            AppNumberField(label: l.fieldOtp, controller: _code, validator: v.otp, maxLength: 6),
            const SizedBox(height: AppSpacing.sm),
            Semantics(
              liveRegion: true,
              child: _secondsLeft > 0
                  ? Text(l.resendIn('$_secondsLeft'), style: Theme.of(context).textTheme.bodySmall)
                  : Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: AppButton(label: l.resendCode, onPressed: _resend, variant: AppButtonVariant.text, expand: false),
                    ),
            ),
            const SizedBox(height: AppSpacing.xl),
            AppButton(label: l.forgotVerify, onPressed: _verify, loading: _busy),
          ]),
        ),
      _ => Form(
          key: _forms[2],
          autovalidateMode: AutovalidateMode.onUnfocus,
          child: Column(children: [
            AppPasswordField(label: l.fieldNewPassword, controller: _password, validator: v.password),
            const SizedBox(height: AppSpacing.lg),
            AppPasswordField(label: l.fieldPasswordConfirm, controller: _confirm, validator: v.confirm(() => _password.text)),
            const SizedBox(height: AppSpacing.xl),
            AppButton(label: l.commonSave, onPressed: _reset, loading: _busy),
          ]),
        ),
    };

    return Scaffold(
      appBar: AppBar(title: Text(l.forgotTitle)),
      body: SafeArea(
        child: Column(
          children: [
            WizardStepper(steps: steps, current: _step, onBack: _step == 1 ? () => setState(() => _step = 0) : null),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.all(AppSpacing.lg),
                children: [
                  if (_error != null) ...[AppBanner(tone: Tone.danger, message: _error!), const SizedBox(height: AppSpacing.lg)],
                  content,
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
