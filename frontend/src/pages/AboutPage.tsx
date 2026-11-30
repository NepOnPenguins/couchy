import { useTranslation } from 'react-i18next';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function AboutPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('about.title'));

  return (
    <section className="page page--narrow" aria-labelledby="about-title">
      <h1 id="about-title">{t('about.title')}</h1>
      <p className="lead">{t('about.mission')}</p>
    </section>
  );
}
