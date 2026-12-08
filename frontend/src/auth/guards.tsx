import { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { ProfileRequired } from '../components/ProfileRequired';
import { Spinner } from '../components/Spinner';
import { useAuth } from './AuthContext';
import { afterLoginPath, type LoginLocationState } from './redirect';

/** Routes inside need a signed-in user; others are sent to Login and brought back afterwards. */
export function RequireAuth() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const state: LoginLocationState = { from: location };
    return <Navigate to="/login" replace state={state} />;
  }
  return <Outlet />;
}

/**
 * Routes inside need a profile. Without one the user sees a prompt to create it
 * instead of the page, so nothing (requests, messages, ...) can be done before that.
 * The dashboard sends them to profile creation directly.
 */
export function RequireProfile() {
  const { profileStatus } = useAuth();
  const location = useLocation();

  if (profileStatus === 'exists') return <Outlet />;
  // The dashboard is where everyone lands after signing in: without a profile, start creating it.
  if (profileStatus === 'missing' && location.pathname === '/dashboard') return <Navigate to="/profile/create" replace />;
  if (profileStatus === 'loading' || profileStatus === 'idle') return <Spinner />;
  return <ProfileRequired />;
}

/**
 * Login and Register: a user who is already signed in when they open these pages goes on to the app.
 * Signing in on the page itself is not handled here: the page decides where to go next
 * (Register goes to profile creation), and redirecting here as well would race with it.
 */
export function GuestOnly() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [signedInOnArrival] = useState(isAuthenticated);

  if (signedInOnArrival) return <Navigate to={afterLoginPath(location.state)} replace />;
  return <Outlet />;
}
