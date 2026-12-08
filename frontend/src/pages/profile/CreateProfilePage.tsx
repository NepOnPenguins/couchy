import { lazy, Suspense, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';
import { ApiError } from '../../api/client';
import { genericErrorKey } from '../../api/errors';
import type { HostingStatus, MeetingStatus } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { Spinner } from '../../components/Spinner';
import { TextField } from '../../components/TextField';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { geocodingService, type Place } from '../../services/geocodingService';
import { profileService } from '../../services/profileService';
import { LanguagesInput } from './LanguagesInput';
import type { MapPoint } from './LocationMap';
import { LocationSearch } from './LocationSearch';
import { ProfilePreviewCard } from './ProfilePreviewCard';
import {
  chosenPronouns,
  countWords,
  CUSTOM_PRONOUNS,
  EMPTY_FORM,
  GENDERS,
  HOSTING_CHOICES,
  MAX_ABOUT_LENGTH,
  MAX_ABOUT_WORDS,
  MAX_PRONOUNS_LENGTH,
  MEETING_CHOICES,
  MIN_ABOUT_WORDS,
  PREFER_NOT_TO_SAY,
  PRONOUNS,
  sectionsDone,
  toCreateRequest,
  validateProfile,
  type FormErrors,
  type FormField,
  type ProfileFormValues,
} from './profileForm';

// Leaflet is big; load the map only when this page opens.
const LocationMap = lazy(() => import('./LocationMap'));

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export default function CreateProfilePage() {
  const { profileStatus } = useAuth();
  if (profileStatus === 'loading') return <Spinner />;
  if (profileStatus === 'exists') return <Navigate to="/dashboard" replace />;
  return <CreateProfileForm />;
}

function Section({ id, title, text, children }: { id: string; title: string; text: string; children: ReactNode }) {
  return (
    <section className="dash-card form-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <p className="form-section__text">{text}</p>
      {children}
    </section>
  );
}

interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  error?: string;
}

function SelectField({ label, value, onChange, options, error }: SelectFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className={`field${error ? ' field--invalid' : ''}`}>
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      <select
        id={id}
        className="field__input field__select"
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="" disabled>
          {t('createProfile.choose')}
        </option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={`${id}-error`} className="field__error">
          {error}
        </p>
      )}
    </div>
  );
}

interface ChoiceGroupProps<T extends string> {
  name: string;
  legend: string;
  value: T | '';
  choices: T[];
  labelKey: (choice: T) => { title: string; text: string };
  onChange: (value: T) => void;
  error?: string;
}

/** Radio buttons drawn as cards. */
function ChoiceGroup<T extends string>({ name, legend, value, choices, labelKey, onChange, error }: ChoiceGroupProps<T>) {
  const errorId = useId();
  return (
    <fieldset className={`choice-group${error ? ' choice-group--invalid' : ''}`} aria-describedby={error ? errorId : undefined}>
      <legend className="field__label">{legend}</legend>
      <div className="choice-group__options">
        {choices.map((choice) => {
          const { title, text } = labelKey(choice);
          return (
            <label key={choice} className={value === choice ? 'choice choice--selected' : 'choice'}>
              <input
                type="radio"
                name={name}
                value={choice}
                checked={value === choice}
                onChange={() => onChange(choice)}
                className="choice__input"
              />
              <span className="choice__title">{title}</span>
              <span className="choice__text">{text}</span>
            </label>
          );
        })}
      </div>
      {error && (
        <p id={errorId} className="field__error">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function CreateProfileForm() {
  const { t, i18n } = useTranslation();
  useDocumentTitle(t('createProfile.title'));
  const { username, refreshProfileStatus } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState<ProfileFormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mapNote, setMapNote] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const summaryRef = useRef<HTMLParagraphElement>(null);
  const pickSeq = useRef(0);
  const customPronounsRef = useRef<HTMLInputElement>(null);
  const aboutId = useId();
  const photoId = useId();
  const placeErrorId = useId();

  // Free the photo preview when it is replaced or the page closes.
  useEffect(() => {
    if (!photoUrl) return;
    return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  function update<K extends keyof ProfileFormValues>(field: K, value: ProfileFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field as FormField]: undefined }));
    setFormError(null);
  }

  function choosePlace(place: Place) {
    setValues((current) => ({ ...current, place, city: place.city, district: place.district ?? '' }));
    setErrors((current) => ({ ...current, place: undefined, city: undefined }));
    setMapNote(null);
    setFormError(null);
  }

  async function pickOnMap(point: MapPoint) {
    const seq = ++pickSeq.current;
    setMapNote(null);
    // Move the circle at once; the names follow when the lookup answers.
    setValues((current) => (current.place ? { ...current, place: { ...current.place, ...point } } : current));
    try {
      const place = await geocodingService.reverse(point.latitude, point.longitude, i18n.language);
      if (seq !== pickSeq.current) return;
      if (place) choosePlace(place);
      else setMapNote(t('createProfile.location.noPlaceThere'));
    } catch {
      if (seq === pickSeq.current) setMapNote(t('createProfile.location.searchError'));
    }
  }

  function choosePhoto(file: File | undefined) {
    setPhotoError(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError(t('createProfile.photo.notImage'));
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError(t('createProfile.photo.tooBig'));
      return;
    }
    setPhotoUrl(URL.createObjectURL(file));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validateProfile(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError(t('createProfile.errors.checkFields'));
      // Move focus to the summary so screen readers announce it and the page scrolls up to it.
      window.setTimeout(() => summaryRef.current?.focus(), 0);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await profileService.create(toCreateRequest(values));
      refreshProfileStatus();
      void navigate('/dashboard', { replace: true });
    } catch (error) {
      setSubmitting(false);
      if (error instanceof ApiError && error.status === 409) {
        // A profile exists already (another tab): go on to the dashboard.
        refreshProfileStatus();
        void navigate('/dashboard', { replace: true });
        return;
      }
      if (error instanceof ApiError && error.status === 400) {
        setFormError(t('createProfile.errors.rejected', { message: error.serverMessage ?? '' }));
      } else {
        setFormError(t(genericErrorKey(error)));
      }
      window.setTimeout(() => summaryRef.current?.focus(), 0);
    }
  }

  const err = (field: FormField) => {
    const key = errors[field];
    return key ? t(key) : undefined;
  };
  const done = sectionsDone(values);
  const doneCount = [done.about, done.hosting, done.location].filter(Boolean).length;
  const words = countWords(values.about);
  const wordCountClass =
    words > MAX_ABOUT_WORDS
      ? 'field__count field__count--over'
      : words >= MIN_ABOUT_WORDS
        ? 'field__count field__count--ok'
        : 'field__count';
  const point = values.place ? { latitude: values.place.latitude, longitude: values.place.longitude } : null;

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

          <Section id="section-about" title={t('createProfile.about.title')} text={t('createProfile.about.text')}>
            <div className="photo-picker">
              <span className="photo-picker__preview" aria-hidden="true">
                {photoUrl ? (
                  <img src={photoUrl} alt="" />
                ) : (
                  <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21a8 8 0 0 1 16 0" />
                  </svg>
                )}
              </span>
              <div>
                <input
                  id={photoId}
                  type="file"
                  accept="image/*"
                  className="visually-hidden"
                  onChange={(event) => choosePhoto(event.target.files?.[0])}
                />
                <label htmlFor={photoId} className="btn btn--ghost">
                  {photoUrl ? t('createProfile.photo.change') : t('createProfile.photo.add')}
                </label>
                <p className="field__hint">{t('createProfile.photo.hint')}</p>
                {photoError && <p className="field__error">{photoError}</p>}
              </div>
            </div>

            <div className="form-row">
              <TextField
                label={t('createProfile.about.firstName')}
                autoComplete="given-name"
                value={values.firstName}
                onChange={(event) => update('firstName', event.target.value)}
                error={err('firstName')}
              />
              <TextField
                label={t('createProfile.about.lastName')}
                autoComplete="family-name"
                value={values.lastName}
                onChange={(event) => update('lastName', event.target.value)}
                error={err('lastName')}
              />
            </div>

            <div className="form-row">
              <SelectField
                label={t('createProfile.about.gender')}
                value={values.gender}
                onChange={(value) => update('gender', value)}
                options={[
                  ...GENDERS.map((gender) => ({ value: gender, label: t(`gender.${gender}`) })),
                  { value: PREFER_NOT_TO_SAY, label: t('createProfile.preferNotToSay') },
                ]}
                error={err('gender')}
              />
              <div className="field-stack">
                <SelectField
                  label={t('createProfile.about.pronouns')}
                  value={values.pronouns}
                  onChange={(value) => {
                    update('pronouns', value);
                    // The extra field appears now: put the cursor in it.
                    if (value === CUSTOM_PRONOUNS) window.setTimeout(() => customPronounsRef.current?.focus(), 0);
                  }}
                  options={[
                    ...PRONOUNS.map((pronoun) => ({ value: pronoun, label: t(`pronouns.${pronoun}`) })),
                    { value: CUSTOM_PRONOUNS, label: t('createProfile.about.customPronouns') },
                    { value: PREFER_NOT_TO_SAY, label: t('createProfile.preferNotToSay') },
                  ]}
                  error={err('pronouns')}
                />
                {values.pronouns === CUSTOM_PRONOUNS && (
                  <TextField
                    ref={customPronounsRef}
                    label={t('createProfile.about.yourPronouns')}
                    placeholder={t('createProfile.about.yourPronounsPlaceholder')}
                    maxLength={MAX_PRONOUNS_LENGTH}
                    value={values.customPronouns}
                    onChange={(event) => update('customPronouns', event.target.value)}
                    error={err('customPronouns')}
                  />
                )}
              </div>
            </div>

            <div className={`field${errors.about ? ' field--invalid' : ''}`}>
              <label htmlFor={aboutId} className="field__label">
                {t('createProfile.about.about')}
              </label>
              <textarea
                id={aboutId}
                className="field__input field__textarea"
                rows={10}
                maxLength={MAX_ABOUT_LENGTH}
                value={values.about}
                placeholder={t('createProfile.about.aboutPlaceholder')}
                aria-invalid={errors.about ? true : undefined}
                aria-describedby={`${aboutId}-count`}
                onChange={(event) => update('about', event.target.value)}
              />
              <div className="field__counter" id={`${aboutId}-count`}>
                <span className={errors.about ? 'field__error' : 'field__hint'}>
                  {err('about') ?? t('createProfile.about.aboutHint', { min: MIN_ABOUT_WORDS, max: MAX_ABOUT_WORDS })}
                </span>
                <span className={wordCountClass}>
                  {t('createProfile.about.words', { count: words, max: MAX_ABOUT_WORDS })}
                </span>
              </div>
            </div>

            <LanguagesInput
              label={t('createProfile.about.languages')}
              value={values.languages}
              onChange={(languages) => update('languages', languages)}
              error={err('languages')}
            />
          </Section>

          <Section id="section-hosting" title={t('createProfile.hosting.title')} text={t('createProfile.hosting.text')}>
            <ChoiceGroup<HostingStatus>
              name="hostingStatus"
              legend={t('createProfile.hosting.canHost')}
              value={values.hostingStatus}
              choices={HOSTING_CHOICES}
              labelKey={(choice) => ({
                title: t(`createProfile.hosting.options.${choice}.title`),
                text: t(`createProfile.hosting.options.${choice}.text`),
              })}
              onChange={(value) => update('hostingStatus', value)}
              error={err('hostingStatus')}
            />
            <ChoiceGroup<MeetingStatus>
              name="meetingStatus"
              legend={t('createProfile.hosting.wantsToMeet')}
              value={values.meetingStatus}
              choices={MEETING_CHOICES}
              labelKey={(choice) => ({
                title: t(`createProfile.meeting.options.${choice}.title`),
                text: t(`createProfile.meeting.options.${choice}.text`),
              })}
              onChange={(value) => update('meetingStatus', value)}
              error={err('meetingStatus')}
            />
          </Section>

          <Section id="section-location" title={t('createProfile.location.title')} text={t('createProfile.location.text')}>
            <div className="location-step">
              <div className="location-step__fields">
                <LocationSearch onSelect={choosePlace} invalid={!!errors.place} describedBy={errors.place ? placeErrorId : undefined} />
                {errors.place && (
                  <p id={placeErrorId} className="field__error">
                    {err('place')}
                  </p>
                )}

                {values.place && (
                  <div className="location-step__chosen">
                    <TextField
                      label={t('createProfile.location.city')}
                      value={values.city}
                      onChange={(event) => update('city', event.target.value)}
                      error={err('city')}
                    />
                    <TextField
                      label={t('createProfile.location.district')}
                      value={values.district}
                      onChange={(event) => update('district', event.target.value)}
                    />
                    <p className="location-step__country">
                      {t('createProfile.location.country')}: <strong>{values.place.country}</strong>
                    </p>
                  </div>
                )}
                <p className="field__hint">{mapNote ?? t('createProfile.location.mapHint')}</p>
              </div>

              <Suspense fallback={<div className="location-map" />}>
                <LocationMap point={point} onPick={(picked) => void pickOnMap(picked)} />
              </Suspense>
            </div>
          </Section>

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
            photoUrl={photoUrl}
          />
        </aside>
      </div>
    </div>
  );
}
