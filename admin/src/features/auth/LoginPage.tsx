import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { t } from '../../i18n';
import { useRepositories } from '../../data';
import { apiErrorCode } from '../../data/errors';
import { useForm } from '../../lib/useForm';
import { required } from '../../lib/validation';
import { errorMessage } from '../../lib/queries';
import { Button } from '../../components/ui/Button';
import { PasswordField, TextField } from '../../components/ui/fields';
import { Alert } from '../../components/ui/layout';
import { SESSION_KEY, useSession } from './session';
import { firstAllowedPath } from '../shell/navigation';

export function LoginPage() {
  const { auth } = useRepositories();
  const client = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const session = useSession();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm({ username: '', password: '' }, { username: required, password: required });

  if (session.data) return <Navigate to={firstAllowedPath(session.data.permissions)} replace />;

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await auth.login(values.username, values.password);
      client.setQueryData(SESSION_KEY, result);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/login' ? from : firstAllowedPath(result.permissions), { replace: true });
    } catch (error) {
      const code = apiErrorCode(error);
      setFormError(code === 'ACCOUNT_SUSPENDED' ? t('auth.suspended') : code === 'NO_ACCESS' ? t('auth.noAccess') : errorMessage(error));
    }
  });

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg p-6">
      <div className="flex w-full max-w-modalWidth flex-col gap-6 rounded-card border border-border bg-surface p-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-card bg-primary text-surface">
            <ShieldCheck size={28} aria-hidden />
          </span>
          <p className="text-sm text-textMuted">{t('app.state')}</p>
          <h1 className="text-2xl font-bold text-text">{t('app.name')}</h1>
          <p className="text-base text-textMuted">{t('auth.subtitle')}</p>
        </div>
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          {formError && <Alert tone="danger">{formError}</Alert>}
          <TextField
            label={t('auth.username')}
            value={form.values.username}
            onChange={(v) => form.setValue('username', v)}
            onBlur={() => form.blur('username')}
            error={form.errors.username}
            autoComplete="username"
            ltr
            required
          />
          <PasswordField
            label={t('auth.password')}
            value={form.values.password}
            onChange={(v) => form.setValue('password', v)}
            onBlur={() => form.blur('password')}
            error={form.errors.password}
            autoComplete="current-password"
            required
          />
          <Button type="submit" loading={form.submitting} fullWidth>
            {t('auth.submit')}
          </Button>
        </form>
      </div>
    </main>
  );
}
