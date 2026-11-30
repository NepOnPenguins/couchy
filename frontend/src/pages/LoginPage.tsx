import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { ApiError } from '../api/client';
import { genericErrorKey } from '../api/errors';
import { useAuth } from '../auth/AuthContext';
import { afterLoginPath } from '../auth/redirect';
import { TextField } from '../components/TextField';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { authService } from '../services/authService';

type Field = 'username' | 'password';

export default function LoginPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('auth.login.title'));
  const { signIn, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [missing, setMissing] = useState<Partial<Record<Field, boolean>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextMissing = { username: !username.trim(), password: !password };
    setMissing(nextMissing);
    setFormError(null);
    if (nextMissing.username || nextMissing.password) return;

    setSubmitting(true);
    try {
      const token = await authService.login({ username: username.trim(), password });
      signIn(token);
      void navigate(afterLoginPath(location.state), { replace: true });
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.status === 401
          ? t('auth.errors.invalidCredentials')
          : t(genericErrorKey(error)),
      );
      setSubmitting(false);
    }
  }

  return (
    <section className="page page--narrow" aria-labelledby="login-title">
      <div className="card auth-card">
        <h1 id="login-title">{t('auth.login.title')}</h1>
        <p className="muted">{t('auth.login.subtitle')}</p>

        {sessionExpired && !formError && (
          <p className="alert alert--info" role="status">
            {t('auth.login.sessionExpired')}
          </p>
        )}
        {formError && (
          <p className="alert alert--error" role="alert">
            {formError}
          </p>
        )}

        <form className="form" onSubmit={handleSubmit} noValidate>
          <TextField
            label={t('auth.login.username')}
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              setMissing((m) => ({ ...m, username: false }));
            }}
            error={missing.username ? t('auth.errors.required') : undefined}
          />
          <TextField
            label={t('auth.login.password')}
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setMissing((m) => ({ ...m, password: false }));
            }}
            error={missing.password ? t('auth.errors.required') : undefined}
          />
          <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={submitting}>
            {submitting ? t('auth.login.submitting') : t('auth.login.submit')}
          </button>
        </form>

        <p className="auth-card__switch">
          {t('auth.login.noAccount')}{' '}
          <Link to="/register" state={location.state}>
            {t('auth.login.joinUs')}
          </Link>
        </p>
      </div>
    </section>
  );
}
