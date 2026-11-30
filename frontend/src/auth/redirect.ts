import type { Location } from 'react-router';

/** Router state passed to /login: the page to go back to after signing in. */
export interface LoginLocationState {
  from?: Pick<Location, 'pathname' | 'search' | 'hash'>;
}

const DEFAULT_AFTER_LOGIN = '/dashboard';
const AUTH_PAGES = ['/login', '/register'];

/** Where to send the user after they sign in: back to the page they wanted, or the dashboard. */
export function afterLoginPath(state: unknown): string {
  const from = (state as LoginLocationState | null)?.from;
  if (!from?.pathname || AUTH_PAGES.includes(from.pathname)) return DEFAULT_AFTER_LOGIN;
  return `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`;
}
