import { useTranslation } from 'react-i18next';
import { useNow } from '../../hooks/useNow';
import { formatLocalTime } from '../../utils/dates';

interface ProfilePreviewCardProps {
  firstName: string;
  lastName: string;
  username: string;
  /** As typed or chosen; empty when not given. */
  pronouns: string;
  city: string;
  district: string;
  languages: string[];
  about: string;
  /** A picked photo (shown only here; photos are not uploaded yet). */
  photoUrl: string | null;
}

/** The card shows the start of a long about text; the full text is on the profile page. */
const ABOUT_PREVIEW_WORDS = 40;

function excerpt(text: string, maxWords: number): string {
  const words = text.split(/\s+/).filter(Boolean);
  return words.length > maxWords ? `${words.slice(0, maxWords).join(' ')}…` : words.join(' ');
}

/** "How others will see you": the profile card, updated as the form is filled in. */
export function ProfilePreviewCard({
  firstName,
  lastName,
  username,
  pronouns,
  city,
  district,
  languages,
  about,
  photoUrl,
}: ProfilePreviewCardProps) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const { time, zone } = formatLocalTime(now, i18n.language);
  const name = [firstName.trim(), lastName.trim()].filter(Boolean).join(' ');
  const initials =
    [firstName, lastName]
      .map((part) => part.trim().charAt(0).toLocaleUpperCase())
      .join('') || username.charAt(0).toLocaleUpperCase();

  return (
    <article className="pass-card" aria-label={t('createProfile.preview.title')}>
      <div className="pass-card__band">
        {/* [mock] There is no "last online" yet; while editing, you are online. */}
        <span className="pass-card__online">
          <span className="pass-card__online-dot" aria-hidden="true" />
          {t('createProfile.preview.onlineNow')}
        </span>
      </div>

      <div className="pass-card__who">
        <span className="pass-card__avatar" aria-hidden="true">
          {photoUrl ? <img src={photoUrl} alt="" /> : initials}
        </span>
        <div className="pass-card__names">
          <h3 className={name ? 'pass-card__name' : 'pass-card__name pass-card__name--empty'}>
            {name || t('createProfile.preview.yourName')}
          </h3>
          <span className="pass-card__handle">
            @{username}
            {pronouns && <span className="pass-card__pronouns">{pronouns}</span>}
          </span>
        </div>
      </div>

      <dl className="pass-card__facts">
        <div>
          <dt>{t('createProfile.preview.livesIn')}</dt>
          <dd>
            <strong>{city.trim() || '—'}</strong>
            <span>{district.trim()}</span>
          </dd>
        </div>
        <div>
          <dt>{t('createProfile.preview.localTime')}</dt>
          <dd>
            <strong>{time}</strong>
            <span>{zone}</span>
          </dd>
        </div>
        <div>
          <dt>{t('createProfile.preview.lastOnline')}</dt>
          <dd className="pass-card__live">
            <strong>{t('createProfile.preview.now')}</strong>
            <span>{t('createProfile.preview.nowDetail')}</span>
          </dd>
        </div>
      </dl>

      <div className="pass-card__strip">
        <span className="pass-card__label">{t('createProfile.preview.speaks')}</span>
        {languages.length ? (
          <ul>
            {languages.map((language) => (
              <li key={language}>{language}</li>
            ))}
          </ul>
        ) : (
          <span className="pass-card__placeholder">{t('createProfile.preview.noLanguages')}</span>
        )}
      </div>

      <div className="pass-card__about">
        <span className="pass-card__label">{t('createProfile.preview.about')}</span>
        <p>{about.trim() ? `“${excerpt(about, ABOUT_PREVIEW_WORDS)}”` : t('createProfile.preview.noAbout')}</p>
      </div>
    </article>
  );
}
