import { useTranslation } from 'react-i18next';
import type { genericErrorKey } from '../../api/errors';

/** Shown when the profile could not be loaded, with a button to try again. */
export function LoadFailed({ error, onRetry }: { error: ReturnType<typeof genericErrorKey>; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <section className="page page--narrow">
      <div className="dash-card notice">
        <p className="alert alert--error" role="alert">
          {t(error)}
        </p>
        <button type="button" className="btn btn--primary" onClick={onRetry}>
          {t('common.retry')}
        </button>
      </div>
    </section>
  );
}
