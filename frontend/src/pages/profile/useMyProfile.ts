import { useEffect, useState } from 'react';
import { genericErrorKey } from '../../api/errors';
import type { ProfileResponse } from '../../api/types';
import { profileService } from '../../services/profileService';

type LoadError = ReturnType<typeof genericErrorKey>;

/** Loads the signed-in user's profile once; `retry` loads it again after an error. */
export function useMyProfile() {
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [error, setError] = useState<LoadError | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    profileService
      .getMyProfile(controller.signal)
      .then((loaded) => {
        if (loaded) setProfile(loaded);
        // The pages using this are behind RequireProfile, so a missing profile is unexpected.
        else setError('errors.unexpected');
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(genericErrorKey(reason));
      });
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setError(null);
    setAttempt((count) => count + 1);
  }

  return { profile, error, retry };
}
