import { useTranslation } from 'react-i18next';
import { photoSrc } from '../../api/photos';
import { Link } from 'react-router';
import type { ProfileResponse } from '../../api/types';
import { Avatar } from '../../components/Avatar';
import { useNow } from '../../hooks/useNow';
import { formatLocalTime, formatMonthYear } from '../../utils/dates';
import { displayName, placeName } from './dashboardData';
import { profilePath } from '../../utils/profilePath';

const icon = {
  place: (
    <>
      <path d="M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  time: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  since: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
};

function Fact({ name, children }: { name: keyof typeof icon; children: string }) {
  return (
    <li>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
        {icon[name]}
      </svg>
      {children}
    </li>
  );
}

interface ProfileCardProps {
  profile: ProfileResponse;
  username: string;
  memberSince: Date | null;
}

/** The green card on the left: who you are, in short. */
export function ProfileCard({ profile, username, memberSince }: ProfileCardProps) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const name = displayName(profile, username);
  const place = placeName(profile);
  const { time, zone } = formatLocalTime(now, i18n.language);

  return (
    <aside className="profile-card" aria-labelledby="profile-card-name">
      <Avatar name={name} photoUrl={photoSrc(profile.avatarUrl)} size="lg" className="profile-card__avatar" />
      <h2 id="profile-card-name" className="profile-card__name">
        {name}
      </h2>
      <p className="profile-card__handle">@{profile.username ?? username}</p>
      <ul className="profile-card__statuses">
        <li className={`profile-card__status profile-card__status--${profile.hostingStatus.toLowerCase()}`}>
          <span aria-hidden="true" className="profile-card__status-dot" />
          {t(`hostingStatus.${profile.hostingStatus}`)}
        </li>
        <li className={`profile-card__status profile-card__status--${profile.meetingStatus.toLowerCase()}`}>
          <span aria-hidden="true" className="profile-card__status-dot" />
          {t(`meetingStatus.${profile.meetingStatus}`)}
        </li>
      </ul>

      <ul className="profile-card__facts">
        <Fact name="place">{place || t('dashboard.profile.noLocation')}</Fact>
        <Fact name="time">{t('dashboard.profile.localTime', { time, zone })}</Fact>
        {memberSince && (
          <Fact name="since">{t('dashboard.profile.memberSince', { date: formatMonthYear(memberSince, i18n.language) })}</Fact>
        )}
      </ul>

      <div className="profile-card__actions">
        <Link to="/profile/edit" className="btn btn--lg profile-card__edit">
          {t('dashboard.profile.edit')}
        </Link>
        <Link to={profilePath(profile.username)} className="btn btn--lg profile-card__view">
          {t('dashboard.profile.view')}
        </Link>
      </div>
    </aside>
  );
}
