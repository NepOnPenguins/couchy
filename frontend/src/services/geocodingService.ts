import { GEOCODER_URL } from '../config';
import { findBigCity, matchBigCities, type BigCity } from '../data/bigCities';
import { areaAround, type Area } from '../utils/area';
import { placeKey } from '../utils/placeKey';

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

/** A place from the search, with the part of the map it covers: everyone living there is found. */
export interface FoundPlace extends Place {
  area: Area;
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
  countrycode?: string;
  /** West, north, east, south. */
  extent?: number[];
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

/** The city and district a Photon result is in, or null when it is not in a city. */
function cityOf(p: PhotonProperties): { city: string; district: string | null } | null {
  const isSettlement = SEARCH_TYPES.has(p.type ?? '');
  // Photon lists the centers of İstanbul, İzmir and Ankara as a "district" of a smaller
  // municipality (Fatih, Konak, Çankaya); osm_value still says that they are cities.
  const isCity = p.type === 'city' || (isSettlement && p.osm_value === 'city');

  // In Turkey people name the province as the city and the town as the district: "Kadıköy,
  // İstanbul", "Bodrum, Muğla". Photon has the province as the state.
  if (p.countrycode === 'TR' && p.state) {
    const town = isCity ? p.name : (p.city ?? p.county ?? (isSettlement ? p.name : p.district));
    return { city: p.state, district: town ?? null };
  }

  if (isCity && p.name) return { city: p.name, district: null };

  const city = p.city ?? p.county ?? p.state;
  // Reverse lookups land on streets and buildings: use the area they are in.
  const district = isSettlement ? p.name : (p.district ?? p.locality);
  return city ? { city, district: district ?? null } : null;
}

/**
 * Photon results are not consistent about what is a city and what is a district, so this is a
 * best guess; the form lets the user correct both names.
 */
export function placeFromPhoton(feature: PhotonFeature): FoundPlace | null {
  const p = feature.properties ?? {};
  const [longitude, latitude] = feature.geometry?.coordinates ?? [];
  if (typeof latitude !== 'number' || typeof longitude !== 'number' || !p.country || !p.name) return null;

  const area = cityOf(p);
  if (!area) return null;
  const { city } = area;
  const district = area.district && placeKey(area.district) !== placeKey(city) ? area.district : null;

  // What the user looks for in the list: the place itself, or the area around a building.
  const name = SEARCH_TYPES.has(p.type ?? '') ? p.name : (district ?? city);
  const seen = new Set([placeKey(name)]);
  const detail = [district, city, p.state, p.country].filter((part): part is string => {
    if (!part || seen.has(placeKey(part))) return false;
    seen.add(placeKey(part));
    return true;
  });

  return {
    id: `${p.osm_type ?? ''}${p.osm_id ?? `${latitude},${longitude}`}`,
    name,
    detail: detail.join(', '),
    city,
    district,
    country: p.country,
    latitude,
    longitude,
    area: areaOf(p, latitude, longitude),
  };
}

/** The outline Photon gives, or a square around the center: it has none for İstanbul, for example. */
function areaOf(p: PhotonProperties, latitude: number, longitude: number): Area {
  const known = bigCityAt(p.name ?? '', latitude, longitude);
  if (known) return known.area;
  if (p.extent?.length === 4) {
    const [west, north, east, south] = p.extent;
    return { west, south, east, north };
  }
  return areaAround(latitude, longitude, p.osm_value === 'city' ? 25 : 5);
}

/** The well-known city with this name, if it is the one at this point (not Paris in Texas). */
function bigCityAt(name: string, latitude: number, longitude: number): BigCity | undefined {
  const city = findBigCity(name);
  const near = city && Math.abs(city.latitude - latitude) < 0.5 && Math.abs(city.longitude - longitude) < 0.5;
  return near ? city : undefined;
}

function placeFromBigCity(city: BigCity, language: string): FoundPlace {
  const country = new Intl.DisplayNames([language], { type: 'region' }).of(city.countryCode) ?? city.country;
  return {
    id: `city-${placeKey(city.name)}`,
    name: city.name,
    detail: country,
    city: city.name,
    district: null,
    country,
    latitude: city.latitude,
    longitude: city.longitude,
    area: city.area,
  };
}

/** Lower comes first: names that start with the query before others, cities before towns before villages. */
function rank(p: PhotonProperties, query: string): number {
  const size = p.osm_value === 'city' ? 0 : ['town', 'borough', 'suburb'].includes(p.osm_value ?? '') ? 1 : 2;
  return size + (placeKey(p.name ?? '').startsWith(placeKey(query)) ? 0 : 2);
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

const MAX_WELL_KNOWN = 3;
const MAX_PLACES = 6;

export const geocodingService = {
  /** The well-known cities that match, without asking the service. */
  wellKnown(query: string, language: string): FoundPlace[] {
    return matchBigCities(query, MAX_WELL_KNOWN).map((city) => placeFromBigCity(city, language));
  },

  /**
   * Cities and districts matching what the user typed ("new y" → New York), well-known cities
   * first. When the service fails, those are all there is; it throws only if there are none.
   */
  async search(query: string, language: string, signal?: AbortSignal): Promise<FoundPlace[]> {
    const places = this.wellKnown(query, language);
    const params = new URLSearchParams({ q: query, limit: '20', lang: photonLanguage(language) });
    for (const type of SEARCH_TYPES) params.append('layer', type);

    let features: PhotonFeature[];
    try {
      features = (await getJson(`${GEOCODER_URL}/api/?${params.toString()}`, signal)).features ?? [];
    } catch (error) {
      if (signal?.aborted || places.length === 0) throw error;
      return places;
    }

    const found = features
      .filter((feature) => SEARCH_TYPES.has(feature.properties?.type ?? ''))
      .sort((a, b) => rank(a.properties ?? {}, query) - rank(b.properties ?? {}, query));
    const seen = new Set<string>();
    for (const feature of found) {
      const place = placeFromPhoton(feature);
      const key = place && `${place.name}|${place.detail}`;
      if (!place || !key || seen.has(key)) continue;
      seen.add(key);

      // A well-known city that is already listed keeps its position, with the name in this language.
      const known = bigCityAt(place.name, place.latitude, place.longitude);
      const listed = known ? places.findIndex((other) => other.area === known.area) : -1;
      if (listed < 0) places.push(place);
      else if (places[listed].id.startsWith('city-')) places[listed] = place;
    }
    return places.slice(0, MAX_PLACES);
  },

  /** The area around a point the user clicked on the map, or null if it is not in a city. */
  async reverse(latitude: number, longitude: number, language: string, signal?: AbortSignal): Promise<FoundPlace | null> {
    const params = new URLSearchParams({ lat: String(latitude), lon: String(longitude), lang: photonLanguage(language) });
    const data = await getJson(`${GEOCODER_URL}/reverse?${params.toString()}`, signal);
    const place = data.features?.[0] ? placeFromPhoton(data.features[0]) : null;
    // Keep the point that was clicked, not the building Photon found near it.
    return place && { ...place, latitude, longitude };
  },
};
