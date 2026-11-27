import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:traffic_core/traffic_core.dart';

import '../../app/async_value_view.dart';
import '../../app/providers.dart';
import '../citizen_providers.dart';
import '../shell/citizen_shell.dart';

/// «حسابي»: personal data (phone changed by code; identity data by a reviewed request), password, notifications, logout.
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final f = Fmt(l);
    return Scaffold(
      appBar: tabAppBar(context, l.accountTitle),
      body: AsyncValueView<CitizenProfile>(
        value: ref.watch(profileProvider),
        onRetry: () => ref.invalidate(profileProvider),
        data: (p) => ListView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          children: [
            AppCard(
              title: l.personalData,
              trailing: StatusBadge(p.accountStatus.def(l)),
              child: Column(children: [
                InfoRow(label: l.registerSectionName, value: p.name.full),
                InfoRow(label: l.fieldNationalId, value: p.nationalId, ltrValue: true),
                InfoRow(label: l.genderLabel, value: f.gender(p.gender)),
                InfoRow(label: l.fieldPhone, value: p.phone, ltrValue: true),
                InfoRow(label: l.fieldBirthDate, value: f.date(p.birthDate)),
                InfoRow(label: l.fieldCity, value: p.city),
              ]),
            ),
            const SizedBox(height: AppSpacing.lg),
            AppCard(
              padding: EdgeInsets.zero,
              child: Column(children: [
                ListTile(
                  leading: const Icon(Icons.phone_android_outlined, color: AppColors.primary),
                  title: Text(l.changePhone),
                  trailing: const Icon(Icons.chevron_left),
                  onTap: () => context.push('/account/phone'),
                ),
                const Divider(),
                ListTile(
                  leading: const Icon(Icons.badge_outlined, color: AppColors.primary),
                  title: Text(l.correctionTitle),
                  trailing: const Icon(Icons.chevron_left),
                  onTap: () => context.push('/account/corrections'),
                ),
                const Divider(),
                ListTile(
                  leading: const Icon(Icons.lock_outline, color: AppColors.primary),
                  title: Text(l.changePassword),
                  trailing: const Icon(Icons.chevron_left),
                  onTap: () => context.push('/account/password'),
                ),
                const Divider(),
                ListTile(
                  leading: const Icon(Icons.notifications_active_outlined, color: AppColors.primary),
                  title: Text(l.notificationSettings),
                  trailing: const Icon(Icons.chevron_left),
                  onTap: () => context.push('/account/notifications'),
                ),
              ]),
            ),
            const SizedBox(height: AppSpacing.xl),
            AppButton(
              label: l.logout,
              icon: Icons.logout,
              variant: AppButtonVariant.secondary,
              onPressed: () async {
                final ok = await showConfirmDialog(context, title: l.logout, message: l.logoutConfirm, confirmLabel: l.logout, danger: true);
                if (!ok) return;
                await ref.read(sessionProvider.notifier).logout();
                if (context.mounted) context.go('/login');
              },
            ),
          ],
        ),
      ),
    );
  }
}

class ChangePasswordScreen extends ConsumerStatefulWidget {
  const ChangePasswordScreen({super.key});

  @override
  ConsumerState<ChangePasswordScreen> createState() => _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends ConsumerState<ChangePasswordScreen> {
  final _form = GlobalKey<FormState>();
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _confirm = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _current.dispose();
    _next.dispose();
    _confirm.dispose();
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
      await ref.read(repositoriesProvider).auth.changePassword(_current.text, _next.text);
      if (!mounted) return;
      showToast(context, l.passwordChanged);
      context.pop();
    } on ApiException catch (e) {
      setState(() => _error = e.code == ApiErrorCode.wrongPassword ? l.wrongCurrentPassword : l.actionFailed);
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
      appBar: AppBar(title: Text(l.changePassword)),
      body: Form(
        key: _form,
        autovalidateMode: AutovalidateMode.onUnfocus,
        child: ListView(padding: const EdgeInsets.all(AppSpacing.lg), children: [
          if (_error != null) ...[AppBanner(tone: Tone.danger, message: _error!), const SizedBox(height: AppSpacing.lg)],
          AppPasswordField(label: l.fieldCurrentPassword, controller: _current, validator: v.required),
          const SizedBox(height: AppSpacing.lg),
          AppPasswordField(label: l.fieldNewPassword, controller: _next, validator: v.password),
          const SizedBox(height: AppSpacing.lg),
          AppPasswordField(label: l.fieldPasswordConfirm, controller: _confirm, validator: v.confirm(() => _next.text)),
          const SizedBox(height: AppSpacing.xl),
          AppButton(label: l.commonSave, onPressed: _submit, loading: _busy),
        ]),
      ),
    );
  }
}

class NotificationSettingsScreen extends ConsumerStatefulWidget {
  const NotificationSettingsScreen({super.key});

  @override
  ConsumerState<NotificationSettingsScreen> createState() => _NotificationSettingsScreenState();
}

class _NotificationSettingsScreenState extends ConsumerState<NotificationSettingsScreen> {
  NotificationPrefs? _draft;
  bool _busy = false;

  Future<void> _save() async {
    final l = AppLocalizations.of(context);
    final d = _draft;
    if (d == null || _busy) return;
    setState(() => _busy = true);
    try {
      await ref.read(repositoriesProvider).users.updateNotificationPrefs(d);
      ref.invalidate(notificationPrefsProvider);
      if (mounted) showToast(context, l.prefsSaved);
    } catch (e) {
      if (mounted) showToast(context, errorMessage(l, e), kind: ToastKind.error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.notificationSettings)),
      body: AsyncValueView<NotificationPrefs>(
        value: ref.watch(notificationPrefsProvider),
        onRetry: () => ref.invalidate(notificationPrefsProvider),
        data: (saved) {
          final p = _draft ?? saved;
          return ListView(padding: const EdgeInsets.all(AppSpacing.lg), children: [
            AppCard(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
              child: Column(children: [
                SwitchListTile(contentPadding: EdgeInsets.zero, title: Text(l.prefRequests), value: p.requests, onChanged: (v) => setState(() => _draft = p.copyWith(requests: v))),
                const Divider(),
                SwitchListTile(contentPadding: EdgeInsets.zero, title: Text(l.prefExams), value: p.exams, onChanged: (v) => setState(() => _draft = p.copyWith(exams: v))),
                const Divider(),
                SwitchListTile(contentPadding: EdgeInsets.zero, title: Text(l.prefViolations), value: p.violations, onChanged: (v) => setState(() => _draft = p.copyWith(violations: v))),
              ]),
            ),
            const SizedBox(height: AppSpacing.xl),
            AppButton(label: l.commonSave, onPressed: _draft == null ? null : _save, loading: _busy),
          ]);
        },
      ),
    );
  }
}
