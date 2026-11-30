import { useTranslation } from 'react-i18next';
import { Link, NavLink, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { LanguageSwitch } from './LanguageSwitch';
import { ThemeToggle } from './ThemeToggle';
import { Wordmark } from './Wordmark';

const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'nav__link nav__link--active' : 'nav__link');

interface NavBarProps {
  /** Start page: drawn over the purple panel and the map instead of as a bar. */
  overlay?: boolean;
}

export function NavBar({ overlay = false }: NavBarProps) {
  const { t } = useTranslation();
  const { isAuthenticated, username, signOut } = useAuth();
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

        <div className="nav__actions">
          <nav className="nav__links" aria-label={t('nav.primaryLabel')}>
            <NavLink to="/about" className={linkClass}>
              {t('nav.about')}
            </NavLink>
          </nav>

          <div className="nav__auth">
            {isAuthenticated ? (
              <>
                {username && (
                  <span className="nav__user" title={t('nav.signedInAs', { username })}>
                    {username}
                  </span>
                )}
                <button type="button" className="btn btn--ghost" onClick={() => void handleLogout()}>
                  {t('nav.logout')}
                </button>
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
