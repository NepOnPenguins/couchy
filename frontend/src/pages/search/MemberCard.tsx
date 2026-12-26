import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { photoSrc } from '../../api/photos';
import type { ProfileResponse } from '../../api/types';
import { Avatar } from '../../components/Avatar';
import { profilePath } from '../../utils/profilePath';
import { displayName, placeName } from '../dashboard/dashboardData';
import { aboutPreview } from './aboutPreview';

/** One person in the search results. The whole card is a link to their profile. */
export function MemberCard({ profile }: { profile: ProfileResponse }) {
  const { t } = useTranslation();
  const name = displayName(profile);
  const place = placeName(profile);
  const about = aboutPreview(profile.about);

  return (
    <article className="member-card">
      <Avatar name={name} photoUrl={photoSrc(profile.avatarUrl)} className="member-card__avatar" />
      <div className="member-card__body">
        <div className="member-card__top">
          <h2 className="member-card__name">
            <Link to={profilePath(profile.username)}>{name}</Link>
          </h2>
          <span className={profile.hostingStatus === 'CANT_HOST' ? 'badge' : 'badge badge--can'}>
            {t(`hostingStatus.${profile.hostingStatus}`)}
          </span>
        </div>
        {place && <p className="member-card__place">{place}</p>}
        {profile.languages && <p className="member-card__languages">{t('search.speaks', { languages: profile.languages })}</p>}
        {about && <p className="member-card__about">{about}</p>}
      </div>
    </article>
  );
}
