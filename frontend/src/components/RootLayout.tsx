import { useTranslation } from 'react-i18next';
import { Outlet, useMatch } from 'react-router';
import { AuthProvider } from '../auth/AuthProvider';
import { NavBar } from './NavBar';

export function RootLayout() {
  const { t } = useTranslation();
  const isStartPage = useMatch('/') !== null;

  return (
    <AuthProvider>
      <a href="#main" className="skip-link">
        {t('app.skipToContent')}
      </a>
      <NavBar overlay={isStartPage} />
      <main id="main" className="main" tabIndex={-1}>
        <Outlet />
      </main>
    </AuthProvider>
  );
}
