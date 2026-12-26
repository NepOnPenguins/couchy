import { describe, expect, it } from 'vitest';
import { jsonResponse, mockFetch } from '../test/utils';
import { geocodingService, placeFromPhoton } from './geocodingService';

const place = (properties: Record<string, string>) => placeFromPhoton({ geometry: { coordinates: [1, 2] }, properties });

// Real answers from photon.komoot.io, without the parts that are not used.
describe('placeFromPhoton', () => {
  const turkey = { country: 'Turkey', countrycode: 'TR' };

  it.each([
    ['İzmir', 'Izmir', 'Konak'],
    ['Istanbul', 'Istanbul', 'Fatih'],
    ['Ankara', 'Ankara', 'Çankaya'],
  ])('saves %s as the city, not as a district of its center', (name, state, city) => {
    expect(place({ ...turkey, type: 'district', osm_value: 'city', name, state, city })).toMatchObject({
      name,
      city: state,
      district: null,
      detail: 'Turkey',
    });
  });

  it('puts Turkish towns in their province', () => {
    expect(place({ ...turkey, type: 'city', osm_value: 'town', name: 'Kadıköy', state: 'Istanbul' })).toMatchObject({
      city: 'Istanbul',
      district: 'Kadıköy',
      detail: 'Istanbul, Turkey',
    });
    expect(place({ ...turkey, type: 'district', osm_value: 'suburb', name: 'Caferağa', city: 'Kadıköy', state: 'Istanbul' })).toMatchObject({
      name: 'Caferağa',
      city: 'Istanbul',
      district: 'Kadıköy',
      detail: 'Kadıköy, Istanbul, Turkey',
    });
  });

  it('finds the city and town around a clicked building in Turkey', () => {
    expect(place({ ...turkey, type: 'house', name: 'Dünya Heykeli', district: 'Mimar Sinan', city: 'Konak', state: 'İzmir' })).toMatchObject({
      name: 'Konak',
      city: 'İzmir',
      district: 'Konak',
    });
  });

  it('keeps cities and districts elsewhere as they are', () => {
    expect(place({ type: 'city', osm_value: 'city', name: 'London', state: 'England', country: 'United Kingdom', countrycode: 'GB' })).toMatchObject({
      city: 'London',
      district: null,
      detail: 'England, United Kingdom',
    });
    expect(place({ type: 'district', osm_value: 'suburb', name: 'Kreuzberg', city: 'Berlin', country: 'Germany', countrycode: 'DE' })).toMatchObject({
      city: 'Berlin',
      district: 'Kreuzberg',
      detail: 'Berlin, Germany',
    });
  });
});

describe('geocodingService.search', () => {
  const feature = (coordinates: [number, number], properties: Record<string, unknown>) => ({ geometry: { coordinates }, properties });
  const turkey = { country: 'Turkey', countrycode: 'TR' };

  it('puts cities before villages, and lists a well-known city once', async () => {
    // What Photon answers for "ist", in its order.
    mockFetch(() =>
      jsonResponse(200, {
        features: [
          feature([14.7, 44.3], { osm_id: 1, type: 'city', osm_value: 'village', name: 'Ist', country: 'Croatia' }),
          feature([4.9, 43.5], { osm_id: 2, type: 'city', osm_value: 'town', name: 'Istres', country: 'France' }),
          feature([28.95, 41.01], { ...turkey, osm_id: 3, type: 'district', osm_value: 'city', name: 'Istanbul', city: 'Fatih', state: 'Istanbul' }),
        ],
      }),
    );
    const places = await geocodingService.search('ist', 'en');
    expect(places.map((p) => `${p.name}, ${p.detail}`)).toEqual(['Istanbul, Turkey', 'Istres, France', 'Ist, Croatia']);
    // Kadıköy (29.03, 40.99) is part of it.
    expect(places[0].area.west).toBeLessThan(28.9);
    expect(places[0].area.east).toBeGreaterThan(29.1);
  });

  it('knows big cities by their Turkish names, and fails only without any match', async () => {
    mockFetch(() => jsonResponse(503));
    expect((await geocodingService.search('Londra', 'tr')).map((p) => p.name)).toEqual(['London']);
    await expect(geocodingService.search('xyz', 'en')).rejects.toThrow();
  });
});
