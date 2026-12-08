import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { setUnauthorizedHandler } from '../api/client';
import { photoSrc } from '../api/photos';
import { profileService } from '../services/profileService';
import { AuthContext, type AuthContextValue, type ProfileStatus } from './AuthContext';
import type { LoginLocationState } from './redirect';
import { decodeToken, getStoredValidToken, msUntilExpiry, tokenStorage } from './tokenStorage';

// setTimeout cannot wait longer than this (about 24.8 days).
const MAX_TIMEOUT_MS = 2_147_483_647;

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [token, setToken] = useState<string | null>(getStoredValidToken);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>(() => (token ? 'loading' : 'idle'));
  const [profileCheck, setProfileCheck] = useState(0);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  // The redirect after a 401 needs the current location, without re-registering the handler on every navigation.
  const locationRef = useRef(location);
  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  const signIn = useCallback((newToken: string) => {
    tokenStorage.set(newToken);
    setToken(newToken);
    setSessionExpired(false);
    setProfileStatus('loading');
    setProfileCheck((n) => n + 1);
  }, []);

  const clearSession = useCallback(() => {
    tokenStorage.clear();
    setToken(null);
    setProfileStatus('idle');
    setAvatarUrl(null);
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    setSessionExpired(false);
  }, [clearSession]);

  // The "session expired" notice lives in this state rather than in the router state:
  // a protected page may redirect to Login on its own (RequireAuth) before this navigation runs.
  const expireSession = useCallback(() => {
    clearSession();
    setSessionExpired(true);
    const state: LoginLocationState = { from: locationRef.current };
    navigate('/login', { replace: true, state });
  }, [clearSession, navigate]);

  const refreshProfileStatus = useCallback(() => {
    setProfileStatus('loading');
    setProfileCheck((n) => n + 1);
  }, []);

  // Any API call that gets 401 with our token ends the session.
  useEffect(() => {
    setUnauthorizedHandler(expireSession);
    return () => setUnauthorizedHandler(null);
  }, [expireSession]);

  // Sign out when the token expires, even if no request is made.
  useEffect(() => {
    if (!token) return;
    const remaining = msUntilExpiry(token);
    if (remaining === null || remaining > MAX_TIMEOUT_MS) return;
    const id = window.setTimeout(expireSession, Math.max(remaining, 0));
    return () => window.clearTimeout(id);
  }, [token, expireSession]);

  // Keep tabs in sync: signing in or out in one tab applies to the others.
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key !== tokenStorage.key) return;
      const next = getStoredValidToken();
      setToken(next);
      setProfileStatus(next ? 'loading' : 'idle');
      setProfileCheck((n) => n + 1);
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Does the signed-in user have a profile? Nothing else is allowed until they do.
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();

    profileService
      .getMyProfile(controller.signal)
      .then((profile) => {
        setProfileStatus(profile ? 'exists' : 'missing');
        setAvatarUrl(photoSrc(profile?.avatarUrl));
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        // After a 401 the user is already signed out (status 'idle') by expireSession.
        setProfileStatus((current) => (current === 'idle' ? 'idle' : 'error'));
      });

    return () => controller.abort();
  }, [token, profileCheck]);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      username: token ? (decodeToken(token)?.sub ?? null) : null,
      isAuthenticated: token !== null,
      profileStatus,
      avatarUrl,
      setAvatarUrl,
      sessionExpired,
      signIn,
      signOut,
      refreshProfileStatus,
    }),
    [token, profileStatus, avatarUrl, sessionExpired, signIn, signOut, refreshProfileStatus],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
