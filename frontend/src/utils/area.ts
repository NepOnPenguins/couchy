/** A rectangle on the map, in degrees. */
export interface Area {
  west: number;
  south: number;
  east: number;
  north: number;
}

const KM_PER_DEGREE = 111;

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/** The square that reaches this far from a point in every direction. */
export function areaAround(latitude: number, longitude: number, radiusKm: number): Area {
  const height = radiusKm / KM_PER_DEGREE;
  // Degrees of longitude get narrower away from the equator.
  const width = height / Math.max(Math.cos((latitude * Math.PI) / 180), 0.1);
  return {
    west: clamp(longitude - width, 180),
    south: clamp(latitude - height, 90),
    east: clamp(longitude + width, 180),
    north: clamp(latitude + height, 90),
  };
}

/** "west,south,east,north", as in the search page's address and the API. */
export function formatArea({ west, south, east, north }: Area): string {
  return [west, south, east, north].map((n) => Number(n.toFixed(3))).join(',');
}

/** Reads formatArea's text; null when it is missing or not an area. */
export function parseArea(text: string | null): Area | null {
  const parts = text?.split(',') ?? [];
  const [west, south, east, north] = parts.map((part) => (part.trim() ? Number(part) : NaN));
  if (parts.length !== 4 || ![west, south, east, north].every(Number.isFinite)) return null;
  return west <= east && south <= north ? { west, south, east, north } : null;
}
