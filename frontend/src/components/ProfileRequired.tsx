import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** Shown instead of a page when the signed-in user has no profile yet (or the check failed). */
export function ProfileRequired() {
  const { t } = useTranslation();
  const { profileStatus, refreshProfileStatus } = useAuth();
  useDocumentTitle(t('profileGate.title'));

  if (profileStatus === 'error') {
    return (
      <section className="page page--narrow">
        <div className="card notice">
          <p className="alert alert--error" role="alert">
            {t('profileGate.loadError')} {t('errors.unexpected')}
          </p>
          <button type="button" className="btn btn--primary" onClick={refreshProfileStatus}>
            {t('common.retry')}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="page page--narrow" aria-labelledby="profile-gate-title">
      <div className="card notice">
        <h1 id="profile-gate-title">{t('profileGate.title')}</h1>
        <p className="muted">{t('profileGate.text')}</p>
        <Link to="/profile/create" className="btn btn--primary btn--lg">
          {t('profileGate.action')}
        </Link>
      </div>
    </section>
  );
}
