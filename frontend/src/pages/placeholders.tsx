// Pages that later parts of the frontend will fill in. They exist now so that the
// navigation, the login redirects and the "create your profile first" gate work end to end.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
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

export function MessagesPage() {
  const { t } = useTranslation();
  return <ComingSoon title={t('nav.messages')} />;
}

export function UserProfilePage() {
  const { t } = useTranslation();
  return <ComingSoon title={t('userProfile.title')} />;
}

export function SettingsPage() {
  const { t } = useTranslation();
  return <ComingSoon title={t('account.settings')} />;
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
