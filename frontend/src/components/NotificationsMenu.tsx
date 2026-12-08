import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/AuthContext';
import { notificationService, type AppNotification } from '../services/mock/notificationService';
import { formatRelativeTime } from '../utils/dates';
import { Dropdown } from './Dropdown';

/** [mock] The bell in the top bar and its list. */
export function NotificationsMenu() {
  const { t, i18n } = useTranslation();
  const { username } = useAuth();
  const [items, setItems] = useState<AppNotification[]>([]);

  useEffect(() => {
    if (!username) return;
    let active = true;
    void notificationService.list(username).then((list) => {
      if (active) setItems(list);
    });
    return () => {
      active = false;
    };
  }, [username]);

  const unread = items.filter((item) => !item.read).length;

  async function markAllRead() {
    if (!username) return;
    await notificationService.markAllRead(username);
    setItems((list) => list.map((item) => ({ ...item, read: true })));
  }

  return (
    <Dropdown
      label={unread > 0 ? t('notifications.labelUnread', { count: unread }) : t('notifications.label')}
      triggerClassName="icon-btn"
      panelClassName="menu menu--wide"
      trigger={
        <>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
            <path
              d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M10 20a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          {unread > 0 && <span className="icon-btn__dot" />}
        </>
      }
    >
      {() => (
        <>
          <div className="menu__header">
            <span className="menu__title">{t('notifications.title')}</span>
            {unread > 0 && (
              <button type="button" className="menu__link" onClick={() => void markAllRead()}>
                {t('notifications.markAllRead')}
              </button>
            )}
          </div>
          <ul className="menu__list">
            {items.map((item) => (
              <li key={item.id} className={item.read ? 'notification' : 'notification notification--unread'}>
                <span className="notification__title">{t(`notifications.${item.kind}.title`)}</span>
                <span className="notification__text">{t(`notifications.${item.kind}.text`)}</span>
                <span className="notification__time">{formatRelativeTime(item.createdAt, i18n.language)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dropdown>
  );
}
