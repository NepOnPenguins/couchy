import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ProfileResponse } from '../api/types';
import { jsonResponse, mockFetch, renderApp } from '../test/utils';
import { DEMO_HOSTS } from './home/demoHosts';
import { clusterLabel, pinsFromProfiles, summarizeHosts } from './home/hostStats';

function profile(overrides: Partial<ProfileResponse> & { profileId: number }): ProfileResponse {
  return {
    username: `user${overrides.profileId}`,
    firstName: `Name${overrides.profileId}`,
    lastName: null,
    about: null,
    location: null,
    homeDetails: null,
    gender: null,
    pronouns: null,
    languages: null,
    hostingStatus: 'CAN_HOST',
    meetingStatus: 'MAY_MEET',
    avatarUrl: null,
    photos: [],
    ...overrides,
  };
}

const at = (city: string, latitude: number, longitude: number) => ({
  city,
  district: null,
  country: 'Türkiye',
  latitude,
  longitude,
  approxRadiusMeters: 3000,
});

const PROFILES: ProfileResponse[] = [
  profile({ profileId: 1, firstName: 'Elif', location: at('İstanbul', 40.99, 29.03) }),
  profile({ profileId: 2, firstName: 'Mert', hostingStatus: 'MAY_HOST', location: at('istanbul', 41.04, 29.0) }),
  profile({ profileId: 3, firstName: 'Zeynep', hostingStatus: 'CANT_HOST', location: at('İzmir', 38.42, 27.14) }),
  profile({ profileId: 4, firstName: 'Can', location: null }),
];

describe('host stats', () => {
  it('counts people who can or may host, and their distinct cities', () => {
    // Can has no location, Zeynep is not hosting; İstanbul is written two ways but is one city.
    expect(summarizeHosts(pinsFromProfiles(PROFILES))).toEqual({ hosts: 2, cities: 1 });
  });

  it('treats accents as the same city but keeps cities in different countries apart', () => {
    const place = (city: string, country: string) => ({ ...at(city, 0, 0), country });
    const pins = pinsFromProfiles([
      profile({ profileId: 1, location: place('São Paulo', 'Brazil') }),
      profile({ profileId: 2, location: place('Sao Paulo', 'Brasil') }),
      profile({ profileId: 3, location: place('Sao Paulo', 'Brazil') }),
      profile({ profileId: 4, location: place('Valencia', 'Spain') }),
      profile({ profileId: 5, location: place('Valencia', 'Venezuela') }),
      profile({ profileId: 6, location: place('Istanbul', 'Türkiye') }),
      profile({ profileId: 7, location: place('İstanbul', 'Turkiye') }),
    ]);
    // São Paulo in "Brasil" is spelled differently, so it counts separately: 2 + 2 + 1.
    expect(summarizeHosts(pins)).toEqual({ hosts: 7, cities: 5 });
  });

  it('pins only people with a location', () => {
    expect(pinsFromProfiles(PROFILES).map((p) => p.name)).toEqual(['Elif', 'Mert', 'Zeynep']);
  });

  it('labels merged pins with exact numbers up to 9, then rounded down', () => {
    expect([1, 9, 10, 19, 50, 57, 99, 100, 312].map(clusterLabel)).toEqual(
      ['1', '9', '10+', '10+', '50+', '50+', '90+', '100+', '300+'],
    );
  });
});

describe('sample hosts', () => {
  it('has about 300 people around the world, with photos and unique ids', () => {
    expect(DEMO_HOSTS.length).toBeGreaterThanOrEqual(280);
    expect(DEMO_HOSTS.length).toBeLessThanOrEqual(320);
    expect(new Set(DEMO_HOSTS.map((p) => p.id)).size).toBe(DEMO_HOSTS.length);
    expect(new Set(DEMO_HOSTS.map((p) => p.country)).size).toBeGreaterThanOrEqual(40);
    for (const pin of DEMO_HOSTS) {
      expect(pin.photoUrl).toMatch(/^https:\/\/randomuser\.me\/api\/portraits\/(women|men)\/\d{1,2}\.jpg$/);
      expect(Math.abs(pin.latitude)).toBeLessThanOrEqual(90);
      expect(Math.abs(pin.longitude)).toBeLessThanOrEqual(180);
    }
  });

  it('are shown on the start page map and counted, next to real members', async () => {
    vi.stubEnv('VITE_DEMO_HOSTS', 'true');
    mockFetch((path) => (path === '/api/v1/profiles/search' ? jsonResponse(200, PROFILES) : jsonResponse(500)));
    renderApp('/');

    const map = await screen.findByTestId('host-map');
    await waitFor(() => expect(within(map).getAllByRole('listitem')).toHaveLength(DEMO_HOSTS.length + 3));
    expect(within(map).getAllByRole('listitem')[0]).toHaveTextContent('Elif');
  });
});

describe('Start page', () => {
  it('shows real host numbers and pins from the public search', async () => {
    mockFetch((path) => (path === '/api/v1/profiles/search' ? jsonResponse(200, PROFILES) : jsonResponse(500)));
    renderApp('/');

    expect(await screen.findByText('hosts')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('city')).toBeInTheDocument();

    const map = await screen.findByTestId('host-map');
    expect(within(map).getAllByRole('listitem')).toHaveLength(3);
  });

  it('hides the numbers when the search fails', async () => {
    mockFetch(() => jsonResponse(500));
    renderApp('/');

    expect(await screen.findByTestId('host-map')).toBeEmptyDOMElement();
    expect(screen.queryByText('hosts')).not.toBeInTheDocument();
  });

  it('has the headline and a city search that opens the search page', async () => {
    mockFetch(() => jsonResponse(200, []));
    const user = userEvent.setup();
    const { router } = renderApp('/');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Find a couch, meet a local.');
    await user.type(screen.getByRole('searchbox', { name: 'Where are you going?' }), 'İzmir');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(router.state.location.pathname).toBe('/search');
    expect(router.state.location.search).toBe('?city=%C4%B0zmir');
  });
});
