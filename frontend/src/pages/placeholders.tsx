// Pages that later parts of the frontend will fill in. They exist now so that the
// navigation, the login redirects and the "create your profile first" gate work end to end.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { SearchBar } from '../components/SearchBar';
import { Spinner } from '../components/Spinner';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

function ComingSoon({ title, children }: { title: string; children?: ReactNode }) {
  useDocumentTitle(title);
  const { t } = useTranslation();
  return (
    <section className="page page--narrow">
      <h1>{title}</h1>
      {children}
      <p className="muted">{t('common.comingSoon')}</p>
    </section>
  );
}

export function DashboardPage() {
  const { t } = useTranslation();
  const { username } = useAuth();
  return (
    <ComingSoon title={t('dashboard.title')}>
      {username && <p className="lead">{t('dashboard.welcome', { username })}</p>}
    </ComingSoon>
  );
}

export function CreateProfilePage() {
  const { t } = useTranslation();
  const { profileStatus } = useAuth();

  if (profileStatus === 'loading') return <Spinner />;
  if (profileStatus === 'exists') return <Navigate to="/dashboard" replace />;
  return <ComingSoon title={t('createProfile.title')} />;
}

export function SearchPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const city = params.get('city')?.trim() ?? '';
  useDocumentTitle(t('search.title'));

  return (
    <section className="page" aria-labelledby="search-title">
      <h1 id="search-title">{city ? t('search.resultsFor', { city }) : t('search.title')}</h1>
      {/* key: a new search from the nav resets the field to the new city */}
      <SearchBar key={city} initialCity={city} autoFocus={!city} />
      <p className="muted">{t('search.comingSoon')}</p>
    </section>
  );
}

export function NotFoundPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('notFound.title'));
  return (
    <section className="page page--narrow">
      <h1>{t('notFound.title')}</h1>
      <p className="muted">{t('notFound.text')}</p>
      <Link to="/" className="btn btn--primary">
        {t('common.backHome')}
      </Link>
    </section>
  );
}
