import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useSearchParams } from 'react-router';
import { ApiError } from '../../api/client';
import { genericErrorKey } from '../../api/errors';
import { photoSrc } from '../../api/photos';
import type { ProfileResponse, UpdateHomeRequest } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { Spinner } from '../../components/Spinner';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { profileService } from '../../services/profileService';
import { HomeDetailsFields } from './HomeDetailsFields';
import { fromHomeDetails, toHomeDetailsRequest, validateHome, type HomeErrors, type HomeFormValues } from './homeForm';
import { LoadFailed } from './LoadFailed';
import { AboutFields, HostingFields, LocationFields } from './ProfileFields';
import { ProfilePreviewCard } from './ProfilePreviewCard';
import {
  chosenPronouns,
  MIN_PHOTOS,
  pickErrors,
  profileToFormValues,
  SAVED_PLACE_ID,
  toAboutUpdate,
  toLocationRequest,
  validateProfile,
} from './profileForm';
import { useProfileForm } from './useProfileForm';
import { useMyProfile } from './useMyProfile';
import { useAvatar, usePhotoGallery } from './usePhotos';

/** Router state the create page sends when the profile was saved but its photos were not. */
export interface EditLocationState {
  photosFailed?: boolean;
}

type Tab = 'about' | 'home';
const TABS: Tab[] = ['about', 'home'];

export default function EditProfilePage() {
  const { t } = useTranslation();
  useDocumentTitle(t('editProfile.title'));
  const { profile, error, retry } = useMyProfile();

  if (error) return <LoadFailed error={error} onRetry={retry} />;
  if (!profile) return <Spinner />;
  return <EditProfileForm profile={profile} />;
}

/** A message under a tab's form: saved, or why it was not. */
interface Notice {
  tab: Tab;
  kind: 'saved' | 'error';
  text: string;
}

function EditProfileForm({ profile }: { profile: ProfileResponse }) {
  const { t } = useTranslation();
  const { username, setAvatarUrl } = useAuth();
  const [params, setParams] = useSearchParams();
  const photosFailed = (useLocation().state as EditLocationState | null)?.photosFailed === true;
  // ?tab=home opens the second tab (the dashboard's "Add home details" links there).
  const tab: Tab = params.get('tab') === 'home' || params.get('section') === 'home' ? 'home' : 'about';
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ about: null, home: null });
  const noticeRef = useRef<HTMLParagraphElement>(null);

  const [notice, setNotice] = useState<Notice | null>(() =>
    photosFailed ? { tab: 'about', kind: 'error', text: t('createProfile.photos.uploadFailed') } : null,
  );
  const [saving, setSaving] = useState<Tab | null>(null);
  const form = useProfileForm(profileToFormValues(profile), () => setNotice(null));
  const photo = useAvatar(profile.avatarUrl, () => setNotice(null));
  const gallery = usePhotoGallery(profile.photos, () => setNotice(null));
  const [photosInvalid, setPhotosInvalid] = useState(photosFailed);
  const [home, setHome] = useState<HomeFormValues>(() => fromHomeDetails(profile.homeDetails));
  const [homeErrors, setHomeErrors] = useState<HomeErrors>({});
  const { values } = form;
  const hosts = values.hostingStatus !== 'CANT_HOST';

  function selectTab(next: Tab, focus = false) {
    setParams(next === 'home' ? { tab: 'home' } : {}, { replace: true });
    if (focus) tabRefs.current[next]?.focus();
  }

  /** Left and right arrows (and Home/End) move between the tabs, as in any tab list. */
  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    const index = TABS.indexOf(tab);
    const target =
      event.key === 'ArrowRight' ? TABS[(index + 1) % TABS.length]
      : event.key === 'ArrowLeft' ? TABS[(index - 1 + TABS.length) % TABS.length]
      : event.key === 'Home' ? TABS[0]
      : event.key === 'End' ? TABS[TABS.length - 1]
      : null;
    if (!target) return;
    event.preventDefault();
    selectTab(target, true);
  }

  function changeHome<K extends keyof HomeFormValues>(field: K, value: HomeFormValues[K]) {
    setHome((current) => ({ ...current, [field]: value }));
    setHomeErrors((current) => ({ ...current, [field]: undefined }));
    setNotice(null);
  }

  const show = setNotice;

  // An error moves focus to its message at the top, so it is read out and scrolled into view.
  // "Saved" is shown next to the button that was pressed, where the user is looking.
  useEffect(() => {
    if (notice?.kind === 'error') noticeRef.current?.focus();
  }, [notice]);

  function failed(part: Tab, error: unknown) {
    show({
      tab: part,
      kind: 'error',
      text:
        error instanceof ApiError && error.status === 400
          ? t('editProfile.rejected', { message: error.serverMessage ?? '' })
          : t(genericErrorKey(error)),
    });
  }

  async function saveAbout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const errors = pickErrors(validateProfile(values), 'about');
    const tooFewPhotos = gallery.items.length < MIN_PHOTOS;
    form.setErrors(errors);
    setPhotosInvalid(tooFewPhotos);
    if (Object.keys(errors).length > 0 || tooFewPhotos) {
      show({ tab: 'about', kind: 'error', text: t('createProfile.errors.checkFields') });
      return;
    }
    setSaving('about');
    try {
      await profileService.updateAbout(toAboutUpdate(values));
      if (gallery.changed) gallery.markSaved(await profileService.replacePhotos(gallery.keepIds, gallery.newFiles));
      if (photo.file) {
        const avatar = await profileService.setAvatar(photo.file);
        photo.markSaved(avatar.url);
        setAvatarUrl(photoSrc(avatar.url));
      }
      show({ tab: 'about', kind: 'saved', text: t('editProfile.saved') });
    } catch (error) {
      failed('about', error);
    } finally {
      setSaving(null);
    }
  }

  async function saveHome(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const errors = pickErrors(validateProfile(values), 'home');
    const nextHomeErrors = hosts ? validateHome(home) : {};
    form.setErrors(errors);
    setHomeErrors(nextHomeErrors);
    if (Object.keys(errors).length > 0 || Object.keys(nextHomeErrors).length > 0) {
      show({ tab: 'home', kind: 'error', text: t('createProfile.errors.checkFields') });
      return;
    }

    const placeChanged = values.place != null && values.place.id !== SAVED_PLACE_ID;
    const request: UpdateHomeRequest = {
      // Only a newly picked place: the stored one is already shifted and would move again.
      location: placeChanged ? toLocationRequest(values) : undefined,
      // Home details only matter to people who host; the saved ones are kept otherwise.
      homeDetails: hosts ? toHomeDetailsRequest(home) : undefined,
    };
    setSaving('home');
    try {
      await profileService.updateHome(request);
      if (placeChanged) {
        form.setValues((current) => (current.place ? { ...current, place: { ...current.place, id: SAVED_PLACE_ID } } : current));
      }
      show({ tab: 'home', kind: 'saved', text: t('editProfile.saved') });
    } catch (error) {
      failed('home', error);
    } finally {
      setSaving(null);
    }
  }

  function noticeFor(part: Tab) {
    if (notice?.tab !== part || notice.kind !== 'error') return null;
    return (
      <p ref={noticeRef} className="alert alert--error" role="alert" tabIndex={-1}>
        {notice.text}
      </p>
    );
  }

  function submitRow(part: Tab) {
    return (
      <div className="create-profile__submit">
        <Link to="/dashboard" className="btn btn--ghost">
          {t('editProfile.back')}
        </Link>
        <div className="edit-profile__save">
          <p className="edit-profile__saved" role="status">
            {notice?.tab === part && notice.kind === 'saved' ? notice.text : ''}
          </p>
          <button type="submit" className="btn btn--primary btn--lg" disabled={saving !== null}>
            {saving === part ? t('editProfile.saving') : t(part === 'about' ? 'editProfile.saveAbout' : 'editProfile.saveHome')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="create-profile edit-profile">
      <header className="create-profile__header">
        <div>
          <h1>{t('editProfile.title')}</h1>
          <p className="muted">{t('editProfile.subtitle')}</p>
        </div>
      </header>

      <div className="tabs" role="tablist" aria-label={t('editProfile.tabsLabel')}>
        {TABS.map((part) => (
          <button
            key={part}
            ref={(element) => {
              tabRefs.current[part] = element;
            }}
            type="button"
            role="tab"
            id={`tab-${part}`}
            aria-selected={tab === part}
            aria-controls={`panel-${part}`}
            tabIndex={tab === part ? 0 : -1}
            className={tab === part ? 'tabs__tab tabs__tab--active' : 'tabs__tab'}
            onClick={() => selectTab(part)}
            onKeyDown={onTabKey}
          >
            {t(part === 'about' ? 'editProfile.tabs.about' : 'editProfile.tabs.home')}
          </button>
        ))}
      </div>

      <div className="create-profile__grid">
        {/*
          Only the open tab is drawn (the map cannot start in a hidden panel). What was typed is
          kept anyway: the values live in this component, not in the fields.
        */}
        <div role="tabpanel" id="panel-about" aria-labelledby="tab-about" hidden={tab !== 'about'}>
          {tab === 'about' && (
            <form className="create-profile__form" onSubmit={saveAbout} noValidate>
              {noticeFor('about')}
              <AboutFields form={form} photo={photo} gallery={gallery} photosInvalid={photosInvalid} />
              <HostingFields form={form} />
              {submitRow('about')}
            </form>
          )}
        </div>

        <div role="tabpanel" id="panel-home" aria-labelledby="tab-home" hidden={tab !== 'home'}>
          {tab === 'home' && (
            <form className="create-profile__form" onSubmit={saveHome} noValidate>
              {noticeFor('home')}
              <LocationFields form={form} />
              {hosts ? (
                <HomeDetailsFields values={home} onChange={changeHome} errors={homeErrors} />
              ) : (
                <p className="dash-card notice muted">{t('homeDetails.notHosting')}</p>
              )}
              {submitRow('home')}
            </form>
          )}
        </div>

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
