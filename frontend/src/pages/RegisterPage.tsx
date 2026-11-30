import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '../api/client';
import { genericErrorKey } from '../api/errors';
import { useAuth } from '../auth/AuthContext';
import { isValidEmail, MIN_PASSWORD_LENGTH } from '../auth/validation';
import { TextField } from '../components/TextField';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { authService } from '../services/authService';

type Field = 'username' | 'email' | 'password' | 'confirmPassword';
type Values = Record<Field, string>;
type Errors = Partial<Record<Field, string>>;

export default function RegisterPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('auth.register.title'));
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState<Values>({ username: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function validate(v: Values): Errors {
    const result: Errors = {};
    if (!v.username.trim()) result.username = t('auth.errors.required');

    if (!v.email.trim()) result.email = t('auth.errors.required');
    else if (!isValidEmail(v.email)) result.email = t('auth.errors.invalidEmail');

    if (!v.password) result.password = t('auth.errors.required');
    else if (v.password.length < MIN_PASSWORD_LENGTH)
      result.password = t('auth.errors.passwordTooShort', { min: MIN_PASSWORD_LENGTH });

    if (!v.confirmPassword) result.confirmPassword = t('auth.errors.required');
    else if (v.confirmPassword !== v.password) result.confirmPassword = t('auth.errors.passwordsDontMatch');

    return result;
  }

  function update(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validate(values);
    setErrors(nextErrors);
    setFormError(null);
    if (Object.values(nextErrors).some(Boolean)) {
      setFormError(t('auth.errors.checkFields'));
      return;
    }

    setSubmitting(true);
    try {
      const token = await authService.register({
        username: values.username.trim(),
        email: values.email.trim(),
        password: values.password,
      });
      signIn(token);
      // A new account has no profile yet, and nothing else can be done without one.
      void navigate('/profile/create', { replace: true });
    } catch (error) {
      setSubmitting(false);
      if (error instanceof ApiError && error.status === 409) {
        const message = error.serverMessage?.toLowerCase() ?? '';
        if (message.includes('email')) setErrors({ email: t('auth.errors.emailTaken') });
        else setErrors({ username: t('auth.errors.usernameTaken') });
        setFormError(t('auth.errors.checkFields'));
        return;
      }
      setFormError(t(genericErrorKey(error)));
    }
  }

  return (
    <section className="page page--narrow" aria-labelledby="register-title">
      <div className="card auth-card">
        <h1 id="register-title">{t('auth.register.title')}</h1>
        <p className="muted">{t('auth.register.subtitle')}</p>

        {formError && (
          <p className="alert alert--error" role="alert">
            {formError}
          </p>
        )}

        <form className="form" onSubmit={handleSubmit} noValidate>
          <TextField
            label={t('auth.register.username')}
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={values.username}
            onChange={(e) => update('username', e.target.value)}
            error={errors.username}
          />
          <TextField
            label={t('auth.register.email')}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={values.email}
            onChange={(e) => update('email', e.target.value)}
            error={errors.email}
          />
          <TextField
            label={t('auth.register.password')}
            name="password"
            type="password"
            autoComplete="new-password"
            value={values.password}
            onChange={(e) => update('password', e.target.value)}
            hint={t('auth.register.passwordHint', { min: MIN_PASSWORD_LENGTH })}
            error={errors.password}
          />
          <TextField
            label={t('auth.register.confirmPassword')}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={(e) => update('confirmPassword', e.target.value)}
            error={errors.confirmPassword}
          />
          <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={submitting}>
            {submitting ? t('auth.register.submitting') : t('auth.register.submit')}
          </button>
        </form>

        <p className="auth-card__switch">
          {t('auth.register.haveAccount')} <Link to="/login">{t('auth.register.login')}</Link>
        </p>
      </div>
    </section>
  );
}
