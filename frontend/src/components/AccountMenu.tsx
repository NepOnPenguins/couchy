import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { Avatar } from './Avatar';
import { Dropdown } from './Dropdown';

/** The account button in the top bar: account settings and log out. */
export function AccountMenu({ onLogout }: { onLogout: () => void }) {
  const { t } = useTranslation();
  const { username, avatarUrl } = useAuth();
  const name = username ?? '';

  return (
    <Dropdown
      label={t('account.label')}
      triggerClassName="account-btn"
      panelClassName="menu"
      trigger={<Avatar name={name} photoUrl={avatarUrl} size="sm" />}
    >
      {(close) => (
        <>
          <div className="menu__account">
            <Avatar name={name} photoUrl={avatarUrl} size="sm" />
            <span>
              <span className="menu__muted">{t('account.signedInAs')}</span>
              <span className="menu__strong">{name}</span>
            </span>
          </div>
          <ul className="menu__list">
            <li>
              <Link to="/settings" className="menu__item" onClick={close}>
                {t('account.settings')}
              </Link>
            </li>
            <li>
              <button
                type="button"
                className="menu__item"
                onClick={() => {
                  close();
                  onLogout();
                }}
              >
                {t('nav.logout')}
              </button>
            </li>
          </ul>
        </>
      )}
    </Dropdown>
  );
}
