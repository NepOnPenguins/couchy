import { useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '../../api/client';
import { genericErrorKey } from '../../api/errors';
import type { ProfileResponse } from '../../api/types';
import { Spinner } from '../../components/Spinner';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { profileService } from '../../services/profileService';
import { HomeDetailsFields } from './HomeDetailsFields';
import { fromHomeDetails, toHomeDetailsRequest, validateHome, type HomeErrors, type HomeFormValues } from './homeForm';
import { LoadFailed } from './LoadFailed';
import { useMyProfile } from './useMyProfile';

/** The step after creating a profile for people who host: describe the home, or skip it. */
export default function HomeSetupPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('homeDetails.setup.title'));
  const { profile, error, retry } = useMyProfile();

  if (error) return <LoadFailed error={error} onRetry={retry} />;
  if (!profile) return <Spinner />;
  return <HomeSetupForm profile={profile} />;
}

function HomeSetupForm({ profile }: { profile: ProfileResponse }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [values, setValues] = useState<HomeFormValues>(() => fromHomeDetails(profile.homeDetails));
  const [errors, setErrors] = useState<HomeErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const summaryRef = useRef<HTMLParagraphElement>(null);

  function change<K extends keyof HomeFormValues>(field: K, value: HomeFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }

  function showSummary(message: string) {
    setFormError(message);
    window.setTimeout(() => summaryRef.current?.focus(), 0);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const nextErrors = validateHome(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      showSummary(t('createProfile.errors.checkFields'));
      return;
    }
    setSaving(true);
    try {
      await profileService.updateHome({ homeDetails: toHomeDetailsRequest(values) });
      void navigate('/dashboard', { replace: true });
    } catch (error) {
      setSaving(false);
      showSummary(
        error instanceof ApiError && error.status === 400
          ? t('editProfile.rejected', { message: error.serverMessage ?? '' })
          : t(genericErrorKey(error)),
      );
    }
  }

  return (
    <div className="create-profile home-setup">
      <header className="create-profile__header">
        <div>
          <p className="home-setup__step">{t('homeDetails.setup.step')}</p>
          <h1>{t('homeDetails.setup.title')}</h1>
          <p className="muted">{t('homeDetails.setup.subtitle')}</p>
        </div>
      </header>

      <form className="create-profile__form" onSubmit={handleSubmit} noValidate>
        {formError && (
          <p ref={summaryRef} className="alert alert--error" role="alert" tabIndex={-1}>
            {formError}
          </p>
        )}

        <HomeDetailsFields values={values} onChange={change} errors={errors} />

        <div className="create-profile__submit">
          <Link to="/dashboard" replace className="btn btn--ghost">
            {t('homeDetails.setup.skip')}
          </Link>
          <button type="submit" className="btn btn--primary btn--lg" disabled={saving}>
            {saving ? t('editProfile.saving') : t('homeDetails.setup.save')}
          </button>
        </div>
      </form>
    </div>
  );
}
