const STORAGE_KEY = 'couchy.token';

export interface TokenClaims {
  /** Username (the backend puts it in the JWT subject). */
  sub?: string;
  /** Expiry time, in seconds since the epoch. */
  exp?: number;
}

/**
 * Keeps the JWT in localStorage. Every access is wrapped in try/catch because
 * storage can be unavailable (private windows, blocked site data).
 */
export const tokenStorage = {
  key: STORAGE_KEY,

  get(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  },

  set(token: string): void {
    try {
      localStorage.setItem(STORAGE_KEY, token);
    } catch {
      // Storage unavailable: the session lasts until the page is reloaded.
    }
  },

  clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to clear.
    }
  },
};

/** Reads the claims of a JWT without verifying it (the backend does that). */
export function decodeToken(token: string): TokenClaims | null {
  const payload = token.split('.')[1];
  if (!payload) return null;

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof claims === 'object' && claims !== null ? (claims as TokenClaims) : null;
  } catch {
    return null;
  }
}

/** Milliseconds until the token expires, or null if it has no expiry. */
export function msUntilExpiry(token: string, now = Date.now()): number | null {
  const exp = decodeToken(token)?.exp;
  return typeof exp === 'number' ? exp * 1000 - now : null;
}

/** The stored token if it is readable and not expired; otherwise clears it and returns null. */
export function getStoredValidToken(): string | null {
  const token = tokenStorage.get();
  if (!token) return null;

  const remaining = msUntilExpiry(token);
  if (decodeToken(token) === null || (remaining !== null && remaining <= 0)) {
    tokenStorage.clear();
    return null;
  }
  return token;
}
