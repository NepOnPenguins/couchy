import type { ProfileResponse, StayRequestResponse } from '../../api/types';

/** "Deniz Aydın", or the username when the name is empty. */
export function displayName(profile: Pick<ProfileResponse, 'firstName' | 'lastName' | 'username'> | null | undefined, fallback = ''): string {
  const name = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ').trim();
  return name || profile?.username || fallback;
}

/** "Kadıköy, İstanbul, Türkiye", skipping the parts that are empty. */
export function placeName(profile: Pick<ProfileResponse, 'location'> | null | undefined): string {
  const location = profile?.location;
  return [location?.district, location?.city, location?.country].filter(Boolean).join(', ');
}

export type ProfileStep = 'about' | 'languages' | 'location' | 'photo';

/**
 * How complete the profile is, for the "Complete your profile" card.
 * Photos cannot be uploaded yet (no backend), so `photo` is always missing for now.
 */
export function profileProgress(profile: ProfileResponse, hasPhoto = false): { percent: number; missing: ProfileStep[] } {
  const checks: Record<ProfileStep, boolean> = {
    about: !!profile.about?.trim(),
    languages: !!profile.languages?.trim(),
    location: profile.location?.latitude != null && profile.location?.longitude != null,
    photo: hasPhoto,
  };
  const steps = Object.keys(checks) as ProfileStep[];
  const missing = steps.filter((step) => !checks[step]);
  return { percent: Math.round(((steps.length - missing.length) / steps.length) * 100), missing };
}

/** The "My Home" card stays until the sleeping arrangement and house rules are filled in. */
export function needsHomeDetails(profile: ProfileResponse): boolean {
  const home = profile.homeDetails;
  return !home?.sleepingArrangement?.trim() || !home?.houseRules?.trim();
}

/** Pending and accepted requests, newest first. Rejected ones are not upcoming. */
export function upcoming(requests: StayRequestResponse[], limit = 3): StayRequestResponse[] {
  return requests
    .filter((request) => request.status !== 'REJECTED')
    .sort((a, b) => b.id - a.id)
    .slice(0, limit);
}
