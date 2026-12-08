import { lazy, Suspense, useId, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { HostingStatus, MeetingStatus } from '../../api/types';
import { TextField } from '../../components/TextField';
import { LanguagesInput } from './LanguagesInput';
import { LocationSearch } from './LocationSearch';
import {
  countWords,
  CUSTOM_PRONOUNS,
  GENDERS,
  HOSTING_CHOICES,
  MAX_ABOUT_LENGTH,
  MAX_ABOUT_WORDS,
  MAX_PHOTOS,
  MAX_PRONOUNS_LENGTH,
  MEETING_CHOICES,
  MIN_ABOUT_WORDS,
  MIN_PHOTOS,
  PHOTO_TYPES,
  PREFER_NOT_TO_SAY,
  PRONOUNS,
  SAVED_PLACE_ID,
} from './profileForm';
import type { ProfileForm } from './useProfileForm';
import type { AvatarPhoto, PhotoGallery } from './usePhotos';

// Leaflet is big; load the map only when a page with it opens.
const LocationMap = lazy(() => import('./LocationMap'));

export function Section({ id, title, text, children }: { id: string; title: string; text: string; children: ReactNode }) {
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
  choices: readonly T[];
  labelKey: (choice: T) => { title: string; text: string };
  onChange: (value: T) => void;
  error?: string;
}

/** Radio buttons drawn as cards. */
export function ChoiceGroup<T extends string>({ name, legend, value, choices, labelKey, onChange, error }: ChoiceGroupProps<T>) {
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

interface PhotoGalleryFieldProps {
  gallery: PhotoGallery;
  /** True after a save was tried with too few photos: the message turns into an error. */
  invalid: boolean;
}

/** The 3 to 6 photos: six small slots in a box, with a "+" on each empty one. */
function PhotoGalleryField({ gallery, invalid }: PhotoGalleryFieldProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const statusId = useId();
  const count = gallery.items.length;
  const enough = count >= MIN_PHOTOS;
  const slots = Array.from({ length: MAX_PHOTOS }, (_, index) => gallery.items[index] ?? null);

  return (
    <div
      className={`photo-gallery${invalid && !enough ? ' photo-gallery--invalid' : ''}`}
      role="group"
      aria-labelledby={titleId}
      aria-describedby={statusId}
    >
      <div className="photo-gallery__head">
        <span id={titleId} className="field__label">
          {t('createProfile.photos.title')}
        </span>
        <span className={enough ? 'field__count field__count--ok' : 'field__count'}>
          {t('createProfile.photos.count', { count, max: MAX_PHOTOS })}
        </span>
      </div>

      {/* Opened by the "+" buttons; several files can be picked at once. */}
      <input
        ref={inputRef}
        type="file"
        accept={PHOTO_TYPES.join(',')}
        multiple
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="gallery-input"
        onChange={(event) => {
          gallery.add(event.target.files);
          // The same file can be picked again after it was removed.
          event.target.value = '';
        }}
      />
      <ul className="photo-gallery__slots">
        {slots.map((item, index) => (
          <li key={item?.key ?? `empty-${index}`} className="photo-gallery__slot">
            {item ? (
              <>
                <img src={item.url} alt={t('createProfile.photos.photo', { n: index + 1 })} />
                <button
                  type="button"
                  className="photo-gallery__remove"
                  aria-label={t('createProfile.photos.remove', { n: index + 1 })}
                  onClick={() => gallery.remove(item.key)}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                className="photo-gallery__add"
                aria-label={t('createProfile.photos.add')}
                onClick={() => inputRef.current?.click()}
              >
                <span aria-hidden="true">+</span>
              </button>
            )}
          </li>
        ))}
      </ul>

      <div id={statusId}>
        {!enough && (
          <p className={invalid ? 'field__error' : 'photo-gallery__need'}>
            {t('createProfile.photos.needMore', { min: MIN_PHOTOS, max: MAX_PHOTOS, count })}
          </p>
        )}
        <p className="field__hint">{t('createProfile.photos.hint', { max: MAX_PHOTOS })}</p>
      </div>
      {gallery.problem && (
        <p className="field__error" role="alert">
          {gallery.problem}
        </p>
      )}
    </div>
  );
}

interface AboutFieldsProps {
  form: ProfileForm;
  photo: AvatarPhoto;
  gallery: PhotoGallery;
  /** True after a save was tried with fewer than 3 photos. */
  photosInvalid: boolean;
}

/** Profile picture, names, gender, pronouns, about text, languages and the 3 to 6 photos. */
export function AboutFields({ form, photo, gallery, photosInvalid }: AboutFieldsProps) {
  const { t } = useTranslation();
  const { values, errors, update, err } = form;
  const aboutId = useId();
  const photoId = useId();
  const customPronounsRef = useRef<HTMLInputElement>(null);

  const words = countWords(values.about);
  const wordCountClass =
    words > MAX_ABOUT_WORDS
      ? 'field__count field__count--over'
      : words >= MIN_ABOUT_WORDS
        ? 'field__count field__count--ok'
        : 'field__count';

  return (
    <Section id="section-about" title={t('createProfile.about.title')} text={t('createProfile.about.text')}>
      <div className="photo-picker">
        <span className="photo-picker__preview" aria-hidden="true">
          {photo.photoUrl ? (
            <img src={photo.photoUrl} alt="" />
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
            accept={PHOTO_TYPES.join(',')}
            className="visually-hidden"
            onChange={(event) => {
              photo.choosePhoto(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          <label htmlFor={photoId} className="btn btn--ghost">
            {photo.photoUrl ? t('createProfile.photo.change') : t('createProfile.photo.add')}
          </label>
          <p className="field__hint">{t('createProfile.photo.hint')}</p>
          {photo.photoError && <p className="field__error">{photo.photoError}</p>}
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
          <span className={wordCountClass}>{t('createProfile.about.words', { count: words, max: MAX_ABOUT_WORDS })}</span>
        </div>
      </div>

      <LanguagesInput
        label={t('createProfile.about.languages')}
        value={values.languages}
        onChange={(languages) => update('languages', languages)}
        error={err('languages')}
      />

      <PhotoGalleryField gallery={gallery} invalid={photosInvalid} />
    </Section>
  );
}

/** "Can you host travelers?" and "Want to meet up?" */
export function HostingFields({ form }: { form: ProfileForm }) {
  const { t } = useTranslation();
  const { values, update, err } = form;
  return (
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
  );
}

/** Place search, editable city and district names, and the map with the approximate area. */
export function LocationFields({ form }: { form: ProfileForm }) {
  const { t } = useTranslation();
  const { values, errors, update, err, choosePlace, pickOnMap, mapNote } = form;
  const placeErrorId = useId();
  const point = values.place ? { latitude: values.place.latitude, longitude: values.place.longitude } : null;
  const saved = values.place?.id === SAVED_PLACE_ID;

  return (
    <Section id="section-location" title={t('createProfile.location.title')} text={t('createProfile.location.text')}>
      <div className="location-step">
        <div className="location-step__fields">
          <LocationSearch onSelect={choosePlace} invalid={!!errors.place} describedBy={errors.place ? placeErrorId : undefined} />
          {errors.place && (
            <p id={placeErrorId} className="field__error">
              {err('place')}
            </p>
          )}

          {values.place && saved && (
            <p className="location-step__country">
              {t('editProfile.currentPlace')}:{' '}
              <strong>{[values.district, values.city, values.place.country].filter(Boolean).join(', ')}</strong>
            </p>
          )}
          {values.place && !saved && (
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
  );
}
