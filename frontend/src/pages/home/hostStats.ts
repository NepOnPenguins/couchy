import type { HostingStatus, ProfileResponse } from '../../api/types';

/** One person on the start page map: a real profile, or one of the sample hosts. */
export interface MapPin {
  id: string;
  name: string;
  city: string | null;
  district: string | null;
  country: string | null;
  hostingStatus: HostingStatus;
  /** https address of a small photo, or null to show the first letter of the name. */
  photoUrl: string | null;
  latitude: number;
  longitude: number;
}

export function isHost(pin: Pick<MapPin, 'hostingStatus'>): boolean {
  return pin.hostingStatus === 'CAN_HOST' || pin.hostingStatus === 'MAY_HOST';
}

/**
 * Folds the ways people type the same name: "İstanbul", "Istanbul" and "istanbul", or
 * "São Paulo" and "Sao Paulo", all give the same key. Works the same in every language.
 */
function placeKey(name: string): string {
  return name
    .trim()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ı/g, 'i');
}

/** Number of people who host, and the number of different cities they are in. */
export function summarizeHosts(pins: MapPin[]): { hosts: number; cities: number } {
  const hosts = pins.filter(isHost);
  const cities = new Set(
    hosts.flatMap((p) =>
      // The country is part of the key: Valencia in Spain and Valencia in Venezuela are two cities.
      p.city?.trim() ? [`${placeKey(p.city)}|${placeKey(p.country ?? '')}`] : [],
    ),
  );
  return { hosts: hosts.length, cities: cities.size };
}

/** Real profiles that have a (approximate) location, as map pins. */
export function pinsFromProfiles(profiles: ProfileResponse[]): MapPin[] {
  return profiles.flatMap((profile) => {
    const latitude = profile.location?.latitude;
    const longitude = profile.location?.longitude;
    if (typeof latitude !== 'number' || typeof longitude !== 'number') return [];
    return [
      {
        id: `profile-${profile.profileId}`,
        name: profile.firstName ?? profile.username ?? '',
        city: profile.location?.city ?? null,
        district: profile.location?.district ?? null,
        country: profile.location?.country ?? null,
        hostingStatus: profile.hostingStatus,
        photoUrl: null,
        latitude,
        longitude,
      },
    ];
  });
}

/** Text on a merged pin: the exact number up to 9, then "10+", "50+", "100+", "200+"... */
export function clusterLabel(count: number): string {
  if (count < 10) return String(count);
  const step = count < 100 ? 10 : 100;
  return `${Math.floor(count / step) * step}+`;
}

/** Bigger groups get bigger pins. */
export function clusterSize(count: number): 's' | 'm' | 'l' | 'xl' {
  if (count < 10) return 's';
  if (count < 50) return 'm';
  if (count < 100) return 'l';
  return 'xl';
}
