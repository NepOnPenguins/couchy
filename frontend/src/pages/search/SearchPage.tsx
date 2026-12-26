import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { genericErrorKey } from '../../api/errors';
import type { HostingStatus, ProfileResponse } from '../../api/types';
import { SearchBar } from '../../components/SearchBar';
import { Spinner } from '../../components/Spinner';
import { findBigCity } from '../../data/bigCities';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { profileService } from '../../services/profileService';
import { formatArea, parseArea } from '../../utils/area';
import { pinsFromProfiles } from '../home/hostStats';
import { MemberCard } from './MemberCard';

// Leaflet is the biggest dependency; load it after the rest of the page.
const HostMap = lazy(() => import('../home/HostMap'));

const PAGE_SIZE = 24;

/** People who can host come first. */
const HOSTING_ORDER: Record<HostingStatus, number> = { CAN_HOST: 0, MAY_HOST: 1, CANT_HOST: 2 };

type Results =
  | { status: 'loading' }
  | { status: 'failed'; error: ReturnType<typeof genericErrorKey> }
  | { status: 'done'; profiles: ProfileResponse[] };

/**
 * /search?city=...: people in that city or district as cards, next to a map of every member that
 * opens on the results. Without a city it lists everyone. The area (from a suggestion, or known for
 * a big city) also finds people whose profile names only a district.
 */
export default function SearchPage() {
  const [params] = useSearchParams();
  const city = params.get('city')?.trim() ?? '';
  const area = city ? (parseArea(params.get('area')) ?? findBigCity(city)?.area) : undefined;
  const areaText = area ? formatArea(area) : '';
  const key = `${city} ${areaText}`;
  // key: a new search starts with a fresh list, and the search field shows the new city.
  return (
    <section className="search-page" aria-labelledby="search-title">
      <SearchBar key={key} variant="wide" initialCity={city} autoFocus={!city} />
      <SearchResults key={`results-${key}`} city={city} areaText={areaText} />
    </section>
  );
}

function SearchResults({ city, areaText }: { city: string; areaText: string }) {
  const { t } = useTranslation();
  const title = city ? t('search.resultsFor', { city }) : t('search.title');
  useDocumentTitle(title);

  const [results, setResults] = useState<Results>({ status: 'loading' });
  const [everyone, setEveryone] = useState<ProfileResponse[]>([]);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const all = profileService.search({}, signal);

    all.then(setEveryone).catch(() => {
      // The map still shows the results.
    });

    (city ? profileService.search({ city, area: parseArea(areaText) ?? undefined }, signal) : all)
      .then((profiles) => {
        const sorted = [...profiles].sort((a, b) => HOSTING_ORDER[a.hostingStatus] - HOSTING_ORDER[b.hostingStatus]);
        setResults({ status: 'done', profiles: sorted });
      })
      .catch((error: unknown) => {
        if (!signal.aborted) setResults({ status: 'failed', error: genericErrorKey(error) });
      });

    return () => controller.abort();
  }, [city, areaText, attempt]);

  const found = useMemo(() => (results.status === 'done' ? pinsFromProfiles(results.profiles) : []), [results]);
  const pins = useMemo(() => (everyone.length > 0 ? pinsFromProfiles(everyone) : found), [everyone, found]);

  return (
    <div className="search-page__grid">
      <div className="search-page__list">
        <h1 id="search-title">{title}</h1>

        {results.status === 'loading' && <Spinner />}

        {results.status === 'failed' && (
          <div className="dash-card notice">
            <p className="alert alert--error" role="alert">
              {t(results.error)}
            </p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                setResults({ status: 'loading' });
                setAttempt((n) => n + 1);
              }}
            >
              {t('common.retry')}
            </button>
          </div>
        )}

        {results.status === 'done' && results.profiles.length === 0 && (
          <div className="dash-card search-page__empty" role="status">
            <p className="search-page__empty-title">{city ? t('search.emptyCity', { city }) : t('search.emptyAll')}</p>
            {city && <p className="muted">{t('search.emptyHint')}</p>}
          </div>
        )}

        {results.status === 'done' && results.profiles.length > 0 && (
          <>
            <p className="muted" role="status">
              {t('search.count', { count: results.profiles.length })}
            </p>
            <ul className="search-page__cards">
              {results.profiles.slice(0, shown).map((profile) => (
                <li key={profile.profileId}>
                  <MemberCard profile={profile} />
                </li>
              ))}
            </ul>
            {results.profiles.length > shown && (
              <button type="button" className="btn btn--ghost btn--block" onClick={() => setShown((n) => n + PAGE_SIZE)}>
                {t('search.showMore')}
              </button>
            )}
          </>
        )}
      </div>

      <div className="search-page__map">
        <Suspense fallback={null}>
          <HostMap pins={pins} focus={found} />
        </Suspense>
      </div>
    </div>
  );
}
