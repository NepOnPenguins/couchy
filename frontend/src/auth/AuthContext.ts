import { createContext, useContext } from 'react';

/**
 * - idle: not signed in
 * - loading: signed in, checking whether the user has a profile
 * - exists / missing: the user has / has not created a profile
 * - error: the check failed (network or server error)
 */
export type ProfileStatus = 'idle' | 'loading' | 'exists' | 'missing' | 'error';

export interface AuthContextValue {
  token: string | null;
  username: string | null;
  isAuthenticated: boolean;
  profileStatus: ProfileStatus;
  /** True after the session ended on its own (expired or rejected token), until the next sign-in. */
  sessionExpired: boolean;
  /** Stores a token returned by login or register and starts the profile check. */
  signIn: (token: string) => void;
  signOut: () => void;
  /** Checks again whether the user has a profile (after an error, or after creating one). */
  refreshProfileStatus: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
