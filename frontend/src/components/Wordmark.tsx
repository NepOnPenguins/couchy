import { useTranslation } from 'react-i18next';

/** "couchy." — the name in lowercase with an orange dot. Screen readers hear "Couchy". */
export function Wordmark() {
  const { t } = useTranslation();
  return (
    <span className="wordmark">
      {t('app.name')}
      <span className="wordmark__dot" aria-hidden="true">
        .
      </span>
    </span>
  );
}
