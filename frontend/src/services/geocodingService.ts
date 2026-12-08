import { GEOCODER_URL } from '../config';

/** A place the user can pick as "where I live". */
export interface Place {
  id: string;
  /** Main line in the suggestion list: "Kadıköy" */
  name: string;
  /** Second line: "Istanbul, Turkey" */
  detail: string;
  city: string;
  district: string | null;
  country: string;
  latitude: number;
  longitude: number;
}

interface PhotonProperties {
  osm_id?: number;
  osm_type?: string;
  name?: string;
  type?: string;
  osm_value?: string;
  city?: string;
  district?: string;
  locality?: string;
  county?: string;
  state?: string;
  country?: string;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: PhotonProperties;
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

/** Settlements and parts of them. Streets, buildings, states and countries are left out of search. */
const SEARCH_TYPES = new Set(['city', 'district', 'locality', 'county']);

/**
 * Photon results are not consistent about what is a city and what is a district
 * (Kadıköy is a "town" in the province of Istanbul, Kreuzberg a "district" of Berlin),
 * so this is a best guess; the form lets the user correct both names.
 */
export function placeFromPhoton(feature: PhotonFeature): Place | null {
  const p = feature.properties ?? {};
  const [longitude, latitude] = feature.geometry?.coordinates ?? [];
  if (typeof latitude !== 'number' || typeof longitude !== 'number' || !p.country || !p.name) return null;

  const type = p.type ?? '';
  let city: string | undefined;
  let district: string | null = null;

  if (type === 'city') {
    city = p.name;
  } else if (type === 'district' || type === 'locality' || type === 'county') {
    district = p.name;
    city = p.city ?? p.county ?? p.state;
  } else {
    // Reverse lookups land on streets and buildings: use the area they are in.
    district = p.district ?? p.locality ?? null;
    city = p.city ?? p.county ?? p.state;
  }
  if (!city) return null;
  if (district === city) district = null;

  const name = district ?? city;
  const detail = [district ? city : null, p.state && p.state !== city ? p.state : null, p.country]
    .filter(Boolean)
    .join(', ');

  return {
    id: `${p.osm_type ?? ''}${p.osm_id ?? `${latitude},${longitude}`}`,
    name,
    detail,
    city,
    district,
    country: p.country,
    latitude,
    longitude,
  };
}

/** Photon translates names into a few languages only; for the others it uses the local names. */
function photonLanguage(language: string): string {
  const base = language.slice(0, 2);
  return ['en', 'de', 'fr'].includes(base) ? base : 'default';
}

async function getJson(url: string, signal?: AbortSignal): Promise<PhotonResponse> {
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Geocoder responded with ${response.status}`);
  return (await response.json()) as PhotonResponse;
}

export const geocodingService = {
  /** Cities and districts matching what the user typed ("new y" → New York). */
  async search(query: string, language: string, signal?: AbortSignal): Promise<Place[]> {
    const params = new URLSearchParams({ q: query, limit: '10', lang: photonLanguage(language) });
    const data = await getJson(`${GEOCODER_URL}/api/?${params.toString()}`, signal);
    const seen = new Set<string>();
    const places: Place[] = [];
    for (const feature of data.features ?? []) {
      if (!SEARCH_TYPES.has(feature.properties?.type ?? '')) continue;
      const place = placeFromPhoton(feature);
      const key = place && `${place.name}|${place.detail}`;
      if (!place || !key || seen.has(key)) continue;
      seen.add(key);
      places.push(place);
    }
    return places.slice(0, 6);
  },

  /** The area around a point the user clicked on the map, or null if it is not in a city. */
  async reverse(latitude: number, longitude: number, language: string, signal?: AbortSignal): Promise<Place | null> {
    const params = new URLSearchParams({ lat: String(latitude), lon: String(longitude), lang: photonLanguage(language) });
    const data = await getJson(`${GEOCODER_URL}/reverse?${params.toString()}`, signal);
    const place = data.features?.[0] ? placeFromPhoton(data.features[0]) : null;
    // Keep the point that was clicked, not the building Photon found near it.
    return place && { ...place, latitude, longitude };
  },
};
