import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ProfileResponse } from '../../api/types';
import { jsonResponse, mockFetch, renderApp, testProfile } from '../../test/utils';
import { aboutPreview } from './aboutPreview';

const at = (city: string, district: string | null = null) => ({
  city,
  district,
  country: 'Turkey',
  latitude: 41,
  longitude: 29,
  approxRadiusMeters: 3000,
});

const DENIZ = testProfile({
  profileId: 1,
  username: 'nep',
  hostingStatus: 'CANT_HOST',
  about: 'I love ferries.',
  location: at('Istanbul', 'Kadıköy'),
  avatarUrl: '/api/v1/photos/a1',
});
const MERT = testProfile({ profileId: 2, firstName: 'Mert', lastName: 'Kaya', languages: 'Turkish', location: at('Istanbul') });
const ELIF = testProfile({ profileId: 3, firstName: 'Elif', lastName: 'Koç', location: at('Izmir') });

/** The public search: `inCity` for a city, `everyone` without one. */
function mockSearch(inCity: ProfileResponse[], everyone: ProfileResponse[] = [DENIZ, MERT, ELIF]) {
  return mockFetch((path) => {
    if (path === '/api/v1/profiles/search') return jsonResponse(200, everyone);
    if (path.startsWith('/api/v1/profiles/search?city=')) return jsonResponse(200, inCity);
    return jsonResponse(500);
  });
}

const cardNames = () => screen.getAllByRole('article').map((card) => within(card).getByRole('heading').textContent);

describe('Search page', () => {
  it('shows people in the city as cards, those who can host first', async () => {
    const fetchMock = mockSearch([DENIZ, MERT]);
    renderApp('/search?city=istanbul');

    expect(await screen.findByText('2 people')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'People in istanbul' })).toBeInTheDocument();
    expect(cardNames()).toEqual(['Mert Kaya', 'Deniz Aydın']);
    expect(fetchMock.mock.calls.map(([url]) => String(url)).some((url) => url.includes('/profiles/search?city=istanbul&area=28.'))).toBe(true);

    const card = screen.getAllByRole('article')[1];
    expect(within(card).getByRole('link', { name: 'Deniz Aydın' })).toHaveAttribute('href', '/profiles/nep');
    expect(within(card).getByText('Kadıköy, Istanbul, Turkey')).toBeInTheDocument();
    expect(within(card).getByText('Speaks Turkish, English')).toBeInTheDocument();
    expect(within(card).getByText('Not hosting')).toBeInTheDocument();
    expect(within(card).getByText('I love ferries.')).toBeInTheDocument();
    expect(card.querySelector('img')?.src).toMatch(/\/api\/v1\/photos\/a1$/);
  });

  it('keeps everyone on the map but opens it on the results', async () => {
    mockSearch([MERT]);
    renderApp('/search?city=istanbul');

    const map = await screen.findByTestId('host-map');
    await waitFor(() => expect(within(map).getAllByRole('listitem')).toHaveLength(3));
    await waitFor(() => expect(map).toHaveAttribute('data-focus', 'Mert'));
  });

  it('lists everyone without a city, a part at a time', async () => {
    const many = Array.from({ length: 30 }, (_, i) => testProfile({ profileId: i + 1, firstName: `Member${i + 1}` }));
    mockSearch([], many);
    const user = userEvent.setup();
    renderApp('/search');

    expect(await screen.findByText('30 people')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(24);
    await user.click(screen.getByRole('button', { name: 'Show more' }));
    expect(screen.getAllByRole('article')).toHaveLength(30);
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });

  it('says so when nobody is there', async () => {
    mockSearch([]);
    renderApp('/search?city=Atlantis');

    expect(await screen.findByText('Nobody in Atlantis yet')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('can try again after an error', async () => {
    let fail = true;
    mockFetch(() => (fail ? jsonResponse(500) : jsonResponse(200, [MERT])));
    const user = userEvent.setup();
    renderApp('/search?city=istanbul');

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('1 person')).toBeInTheDocument();
  });

  it('replaces the results when searching for another city', async () => {
    mockFetch((path) => jsonResponse(200, path.includes('city=Izmir') ? [ELIF] : [MERT]));
    const user = userEvent.setup();
    renderApp('/search?city=istanbul');
    expect(await screen.findByRole('link', { name: 'Mert Kaya' })).toBeInTheDocument();

    const field = screen.getByRole('combobox');
    expect(field).toHaveValue('istanbul');
    await user.clear(field);
    await user.type(field, 'Izmir{Enter}');

    expect(await screen.findByRole('link', { name: 'Elif Koç' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Mert Kaya' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveValue('Izmir');
  });
});

describe('City suggestions', () => {
  const KADIKOY = {
    geometry: { coordinates: [29.025, 40.991] },
    properties: {
      osm_id: 1,
      type: 'city',
      osm_value: 'town',
      name: 'Kadıköy',
      state: 'Istanbul',
      country: 'Turkey',
      countrycode: 'TR',
      extent: [29.01, 41.01, 29.11, 40.95],
    },
  };

  /** Photon answers with these places, or fails without any. */
  function mockPlaces(features?: unknown[]) {
    return mockFetch((path) => {
      if (path.startsWith('/api/?')) return features ? jsonResponse(200, { features }) : jsonResponse(503);
      return jsonResponse(200, [MERT]);
    });
  }

  it('suggests Istanbul for "ist", even when the place service is down', async () => {
    mockPlaces();
    const user = userEvent.setup();
    const { router } = renderApp('/search');

    await user.type(screen.getByRole('combobox'), 'ist');
    await user.click(screen.getByRole('option', { name: /İstanbul/ }));

    expect(new URLSearchParams(router.state.location.search).toString()).toBe(new URLSearchParams({ city: 'İstanbul' }).toString());
    expect(await screen.findByRole('heading', { level: 1, name: 'People in İstanbul' })).toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('searches the area of a place picked with the keyboard', async () => {
    const area = '29.01,40.95,29.11,41.01';
    const fetchMock = mockPlaces([KADIKOY]);
    const user = userEvent.setup();
    const { router } = renderApp('/search');

    await user.type(screen.getByRole('combobox'), 'kadi');
    expect(await screen.findByRole('option', { name: /Kadıköy/ })).toHaveTextContent('Istanbul, Turkey');
    await user.keyboard('{ArrowDown}{Enter}');

    expect(new URLSearchParams(router.state.location.search).get('area')).toBe(area);
    await waitFor(() => {
      const queries = fetchMock.mock.calls.map(([url]) => new URL(String(url)).searchParams);
      expect(queries.some((query) => query.get('city') === 'Kadıköy' && query.get('area') === area)).toBe(true);
    });
  });

  it('searches for the typed text on Enter', async () => {
    mockPlaces();
    const user = userEvent.setup();
    const { router } = renderApp('/search');
    await user.type(screen.getByRole('combobox'), 'ist{Enter}');
    expect(router.state.location.search).toBe('?city=ist');
  });
});

describe('aboutPreview', () => {
  const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i + 1}`);

  it('shows short texts whole', () => {
    expect(aboutPreview(null)).toBe('');
    expect(aboutPreview(' one\n two ')).toBe('one two');
    expect(aboutPreview(words(30).join(' '))).toBe(words(30).join(' '));
  });

  it('cuts long texts at 30 words, or after a sentence from the 20th word on', () => {
    expect(aboutPreview(words(31).join(' '))).toBe(`${words(30).join(' ')}…`);

    const sentence = (end: number) => words(50).map((w, i) => (i + 1 === end ? `${w}.` : w));
    expect(aboutPreview(sentence(22).join(' '))).toBe(sentence(22).slice(0, 22).join(' '));
    expect(aboutPreview(sentence(10).join(' '))).toBe(`${sentence(10).slice(0, 30).join(' ')}…`);
  });
});
