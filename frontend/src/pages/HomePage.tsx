import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ProfileResponse } from '../api/types';
import { SearchBar } from '../components/SearchBar';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { profileService } from '../services/profileService';
import { DEMO_HOSTS, demoHostsEnabled } from './home/demoHosts';
import { pinsFromProfiles, summarizeHosts } from './home/hostStats';

// Leaflet is the biggest dependency; load it after the rest of the page.
const HostMap = lazy(() => import('./home/HostMap'));

export default function HomePage() {
  const { t } = useTranslation();
  useDocumentTitle();

  // null while loading or if the request failed: the stats are hidden and the map shows no pins.
  const [profiles, setProfiles] = useState<ProfileResponse[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    profileService
      .search({}, controller.signal)
      .then((result) => setProfiles(Array.isArray(result) ? result : null))
      .catch(() => {
        // The start page works without them.
      });
    return () => controller.abort();
  }, []);

  // Real members first, then the sample hosts (start page only, see demoHosts.ts).
  const showDemo = demoHostsEnabled();
  const pins = useMemo(
    () => [...pinsFromProfiles(profiles ?? []), ...(showDemo ? DEMO_HOSTS : [])],
    [profiles, showDemo],
  );
  // With sample hosts there is always something to count; without them, wait for the real data.
  const stats = profiles || showDemo ? summarizeHosts(pins) : null;

  return (
    <div className="home">
      <section className="home__panel" aria-labelledby="home-title">
        <div className="home__ring" aria-hidden="true" />
        <div className="home__content">
          <h1 id="home-title" className="home__title">
            {t('home.titleLine1')} <span className="home__title-accent">{t('home.titleLine2')}</span>
          </h1>
          <p className="home__subtitle">{t('home.subtitle')}</p>

          <SearchBar variant="panel" />

          {stats && stats.hosts > 0 && (
            <ul className="home__stats">
              <li>
                <span className="home__stat-value">{stats.hosts.toLocaleString()}</span>
                <span className="home__stat-label">{t('home.stats.hosts', { count: stats.hosts })}</span>
              </li>
              <li>
                <span className="home__stat-value">{stats.cities.toLocaleString()}</span>
                <span className="home__stat-label">{t('home.stats.cities', { count: stats.cities })}</span>
              </li>
            </ul>
          )}
        </div>
      </section>

      <section className="home__map">
        <Suspense fallback={null}>
          <HostMap pins={pins} />
        </Suspense>
      </section>
    </div>
  );
}
