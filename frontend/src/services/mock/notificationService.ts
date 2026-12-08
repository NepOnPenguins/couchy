/*
 * [mock] Notifications. The backend has none yet, so this returns a few fixed ones and keeps
 * "read" in this browser. A real service (REST or SignalR) can implement the same interface.
 */

export type NotificationKind = 'welcome' | 'completeProfile' | 'addHome';

export interface AppNotification {
  id: string;
  /** The text comes from the translations: notifications.<kind>.title / .text */
  kind: NotificationKind;
  createdAt: Date;
  read: boolean;
}

export interface NotificationService {
  list(username: string): Promise<AppNotification[]>;
  markAllRead(username: string): Promise<void>;
}

const readKey = (username: string) => `couchy.notificationsRead.${username}`;

function isRead(username: string): boolean {
  try {
    return localStorage.getItem(readKey(username)) === 'true';
  } catch {
    return false;
  }
}

export const notificationService: NotificationService = {
  async list(username) {
    const read = isRead(username);
    const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);
    return [
      { id: 'complete-profile', kind: 'completeProfile', createdAt: hoursAgo(1), read },
      { id: 'add-home', kind: 'addHome', createdAt: hoursAgo(2), read },
      { id: 'welcome', kind: 'welcome', createdAt: hoursAgo(3), read },
    ];
  },

  async markAllRead(username) {
    try {
      localStorage.setItem(readKey(username), 'true');
    } catch {
      // Storage blocked: they show as unread again next time.
    }
  },
};
