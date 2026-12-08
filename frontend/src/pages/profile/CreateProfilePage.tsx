import { useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';
import { ApiError } from '../../api/client';
import { genericErrorKey } from '../../api/errors';
import { useAuth } from '../../auth/AuthContext';
import { Spinner } from '../../components/Spinner';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { profileService } from '../../services/profileService';
import { AboutFields, HostingFields, LocationFields } from './ProfileFields';
import { ProfilePreviewCard } from './ProfilePreviewCard';
import type { EditLocationState } from './EditProfilePage';
import { chosenPronouns, EMPTY_FORM, MIN_PHOTOS, sectionsDone, toCreateRequest, validateProfile } from './profileForm';
import { useProfileForm } from './useProfileForm';
import { useAvatar, usePhotoGallery } from './usePhotos';

export default function CreateProfilePage() {
  const { profileStatus } = useAuth();
  if (profileStatus === 'loading') return <Spinner />;
  if (profileStatus === 'exists') return <Navigate to="/dashboard" replace />;
  return <CreateProfileForm />;
}

function CreateProfileForm() {
  const { t } = useTranslation();
  useDocumentTitle(t('createProfile.title'));
  const { username, refreshProfileStatus } = useAuth();
  const navigate = useNavigate();

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const summaryRef = useRef<HTMLParagraphElement>(null);
  const form = useProfileForm(EMPTY_FORM, () => setFormError(null));
  const photo = useAvatar(null, () => setFormError(null));
  const gallery = usePhotoGallery([], () => setFormError(null));
  const [photosInvalid, setPhotosInvalid] = useState(false);
  const { values } = form;

  function showSummary(message: string) {
    setFormError(message);
    // Move focus to the summary so screen readers announce it and the page scrolls up to it.
    window.setTimeout(() => summaryRef.current?.focus(), 0);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validateProfile(values);
    const tooFewPhotos = gallery.items.length < MIN_PHOTOS;
    form.setErrors(nextErrors);
    setPhotosInvalid(tooFewPhotos);
    if (Object.keys(nextErrors).length > 0 || tooFewPhotos) {
      showSummary(t('createProfile.errors.checkFields'));
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await profileService.create(toCreateRequest(values));
    } catch (error) {
      setSubmitting(false);
      if (error instanceof ApiError && error.status === 409) {
        // A profile exists already (another tab): go on to the dashboard.
        refreshProfileStatus();
        void navigate('/dashboard', { replace: true });
        return;
      }
      if (error instanceof ApiError && error.status === 400) {
        showSummary(t('createProfile.errors.rejected', { message: error.serverMessage ?? '' }));
      } else {
        showSummary(t(genericErrorKey(error)));
      }
      return;
    }

    // Photos can only be uploaded once the profile exists.
    let photosSaved = true;
    try {
      if (photo.file) await profileService.setAvatar(photo.file);
      await profileService.replacePhotos([], gallery.newFiles);
    } catch {
      photosSaved = false;
    }

    refreshProfileStatus();
    if (!photosSaved) {
      // The profile is there, so this form cannot be sent again: add the photos on the edit page.
      const state: EditLocationState = { photosFailed: true };
      void navigate('/profile/edit', { replace: true, state });
      return;
    }
    // Hosts go on to describe their home; everyone else is done.
    const hosts = values.hostingStatus === 'CAN_HOST' || values.hostingStatus === 'MAY_HOST';
    void navigate(hosts ? '/profile/home' : '/dashboard', { replace: true });
  }

  const done = sectionsDone(values);
  const doneCount = [done.about, done.hosting, done.location].filter(Boolean).length;

  return (
    <div className="create-profile">
      <header className="create-profile__header">
        <div>
          <h1>{t('createProfile.title')}</h1>
          <p className="muted">{t('createProfile.subtitle')}</p>
        </div>
        <div className="create-profile__progress">
          <div
            className="progress__bar"
            role="progressbar"
            aria-valuenow={doneCount}
            aria-valuemin={0}
            aria-valuemax={3}
            aria-label={t('createProfile.progress', { count: doneCount })}
          >
            <span style={{ width: `${(doneCount / 3) * 100}%` }} />
          </div>
          <span>{t('createProfile.progress', { count: doneCount })}</span>
        </div>
      </header>

      <div className="create-profile__grid">
        <form className="create-profile__form" onSubmit={handleSubmit} noValidate>
          {formError && (
            <p ref={summaryRef} className="alert alert--error" role="alert" tabIndex={-1}>
              {formError}
            </p>
          )}

          <AboutFields form={form} photo={photo} gallery={gallery} photosInvalid={photosInvalid} />
          <HostingFields form={form} />
          <LocationFields form={form} />

          <div className="create-profile__submit">
            <p className="muted">{t('createProfile.homeLater')}</p>
            <button type="submit" className="btn btn--primary btn--lg" disabled={submitting}>
              {submitting ? t('createProfile.submitting') : t('createProfile.submit')}
            </button>
          </div>
        </form>

        <aside className="create-profile__preview" aria-labelledby="preview-title">
          <p id="preview-title" className="create-profile__preview-title">
            {t('createProfile.preview.title')}
            <span>{t('createProfile.preview.live')}</span>
          </p>
          <ProfilePreviewCard
            firstName={values.firstName}
            lastName={values.lastName}
            username={username ?? ''}
            pronouns={chosenPronouns(values)}
            city={values.city}
            district={values.district}
            languages={values.languages}
            about={values.about}
            photoUrl={photo.photoUrl}
          />
        </aside>
      </div>
    </div>
  );
}
