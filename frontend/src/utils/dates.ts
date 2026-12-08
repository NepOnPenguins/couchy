const DAY_MS = 86_400_000;

/** "5 minutes ago", "yesterday", "3 days ago" in the given language. */
export function formatRelativeTime(date: Date, language: string, now: Date = new Date()): string {
  const format = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return format.format(0, 'second');
  if (abs < 3600) return format.format(Math.round(seconds / 60), 'minute');
  if (abs < 86_400) return format.format(Math.round(seconds / 3600), 'hour');
  return format.format(Math.round(seconds / 86_400), 'day');
}

/**
 * "today", "yesterday", "3 days ago" for a server timestamp like "2026-12-01T14:32:10".
 * The server sends its own local time without a time zone, so only the calendar day is used:
 * the hours could be off by the difference between the server's and the browser's time zone.
 */
export function formatRelativeDay(serverTimestamp: string, language: string, now: Date = new Date()): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(serverTimestamp);
  if (!match) return '';
  const day = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  // Never "tomorrow": a server ahead of the browser's time zone can be a day ahead.
  const days = Math.min(0, Math.round((day - today) / DAY_MS));
  return new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(days, 'day');
}

/** "14:32" and "GMT+3" for the given moment on this device's clock. */
export function formatLocalTime(now: Date, language: string): { time: string; zone: string } {
  const time = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' }).format(now);
  const offset = -now.getTimezoneOffset();
  const hours = Math.trunc(Math.abs(offset) / 60);
  const minutes = Math.abs(offset) % 60;
  const zone = `GMT${offset >= 0 ? '+' : '-'}${hours}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''}`;
  return { time, zone };
}

/** "March 2026" in the given language. */
export function formatMonthYear(date: Date, language: string): string {
  return new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' }).format(date);
}
