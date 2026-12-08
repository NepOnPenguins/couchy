import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ProfileResponse } from '../../api/types';
import { needsHomeDetails, profileProgress } from './dashboardData';

/** "Complete your profile" and "Add your My Home details", each shown only while it is not done. */
export function OnboardingCards({ profile }: { profile: ProfileResponse }) {
  const { t } = useTranslation();
  const progress = profileProgress(profile);
  const showProfile = progress.percent < 100;
  // Only people who host need to describe their home.
  const showHome = profile.hostingStatus !== 'CANT_HOST' && needsHomeDetails(profile);

  if (!showProfile && !showHome) return null;

  return (
    <div className="onboarding">
      {showProfile && (
        <section className="dash-card onboarding__card" aria-labelledby="onboarding-profile">
          <span className="onboarding__badge" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </svg>
          </span>
          <div className="onboarding__body">
            <h2 id="onboarding-profile">{t('dashboard.onboarding.profile.title')}</h2>
            <p>{t('dashboard.onboarding.profile.text')}</p>
            <div className="progress">
              <div className="progress__label">
                <span>{t('dashboard.onboarding.profile.progress')}</span>
                <span>{progress.percent}%</span>
              </div>
              <div
                className="progress__bar"
                role="progressbar"
                aria-valuenow={progress.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={t('dashboard.onboarding.profile.progress')}
              >
                <span style={{ width: `${progress.percent}%` }} />
              </div>
            </div>
            <Link to="/profile/edit" className="btn btn--ghost">
              {t('dashboard.onboarding.profile.action')}
            </Link>
          </div>
        </section>
      )}

      {showHome && (
        <section className="dash-card onboarding__card" aria-labelledby="onboarding-home">
          <span className="onboarding__badge onboarding__badge--warm" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
              <path d="M9 21v-6h6v6" />
            </svg>
          </span>
          <div className="onboarding__body">
            <h2 id="onboarding-home">{t('dashboard.onboarding.home.title')}</h2>
            <p>{t('dashboard.onboarding.home.text')}</p>
            <Link to="/profile/edit?tab=home" className="btn btn--warm">
              {t('dashboard.onboarding.home.action')}
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
