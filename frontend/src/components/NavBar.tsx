import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { AccountMenu } from './AccountMenu';
import { LanguageSwitch } from './LanguageSwitch';
import { NotificationsMenu } from './NotificationsMenu';
import { ThemeToggle } from './ThemeToggle';
import { Wordmark } from './Wordmark';

const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'nav__link nav__link--active' : 'nav__link');

const ICONS: Record<'dashboard' | 'messages' | 'search', ReactNode> = {
  dashboard: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  messages: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </>
  ),
};

function NavIcon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  );
}

interface NavBarProps {
  /** Start page: drawn over the green panel and the map instead of as a bar. */
  overlay?: boolean;
}

export function NavBar({ overlay = false }: NavBarProps) {
  const { t } = useTranslation();
  const { isAuthenticated, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    // Leave the (possibly protected) page first: signing out while it is still on screen would
    // make RequireAuth send the user to Login. flushSync commits the start page before signOut runs.
    await navigate('/', { replace: true, flushSync: true });
    signOut();
  }

  return (
    <header className={overlay ? 'nav nav--overlay' : 'nav'}>
      <div className="nav__inner">
        {/* Visitors go to the start page; signed-in users to their dashboard. */}
        <Link to={isAuthenticated ? '/dashboard' : '/'} className="nav__brand">
          <Wordmark />
        </Link>

        {isAuthenticated && (
          <nav className="nav__primary" aria-label={t('nav.appLabel')}>
            <NavLink to="/dashboard" className={linkClass}>
              <NavIcon name="dashboard" />
              <span className="nav__link-text">{t('nav.dashboard')}</span>
            </NavLink>
            <NavLink to="/messages" className={linkClass}>
              <NavIcon name="messages" />
              <span className="nav__link-text">{t('nav.messages')}</span>
            </NavLink>
            <NavLink to="/search" className={linkClass}>
              <NavIcon name="search" />
              <span className="nav__link-text">{t('nav.search')}</span>
            </NavLink>
          </nav>
        )}

        <div className="nav__actions">
          <nav className="nav__links" aria-label={t('nav.primaryLabel')}>
            <NavLink to="/about" className={linkClass}>
              {t('nav.about')}
            </NavLink>
          </nav>

          <div className="nav__auth">
            {isAuthenticated ? (
              <>
                <NotificationsMenu />
                <AccountMenu onLogout={() => void handleLogout()} />
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn--ghost">
                  {t('nav.login')}
                </Link>
                <Link to="/register" className="btn btn--primary btn--register">
                  {t('nav.register')}
                </Link>
              </>
            )}
          </div>

          <div className="nav__theme">
            <ThemeToggle />
          </div>

          <div className="nav__lang">
            <LanguageSwitch />
          </div>
        </div>
      </div>
    </header>
  );
}
