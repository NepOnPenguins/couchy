import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { StayRequestResponse } from '../../api/types';
import { fakeToken, jsonResponse, mockFetch, renderApp, testProfile } from '../../test/utils';
import { formatRelativeDay } from '../../utils/dates';
import { needsHomeDetails, profileProgress, upcoming } from './dashboardData';

const ME = testProfile({
  profileId: 1,
  username: 'deniz',
  about: 'I love hosting travelers in Kadıköy and showing them the best simit bakeries.',
  location: { city: 'İstanbul', district: 'Kadıköy', country: 'Türkiye', latitude: 40.99, longitude: 29.03, approxRadiusMeters: 3000 },
});

function request(overrides: Partial<StayRequestResponse> & { id: number }): StayRequestResponse {
  return {
    travelerProfileId: 2,
    travelerUsername: 'lena',
    hostProfileId: 1,
    hostUsername: 'deniz',
    initialMessage: 'Hi! Could I stay two nights?',
    status: 'PENDING',
    createdAt: '2026-12-01T10:00:00',
    ...overrides,
  };
}

const LENA = testProfile({
  profileId: 2,
  username: 'lena',
  firstName: 'Lena',
  lastName: 'Hoffmann',
  location: { city: 'Berlin', district: null, country: 'Germany', latitude: 52.5, longitude: 13.4, approxRadiusMeters: 3000 },
});

interface Api {
  incoming?: StayRequestResponse[];
  outgoing?: StayRequestResponse[];
}

function mockApi({ incoming = [], outgoing = [] }: Api = {}) {
  return mockFetch((path, init) => {
    if (path === '/api/v1/profiles/me') return jsonResponse(200, ME);
    if (path === '/api/v1/profiles/2') return jsonResponse(200, LENA);
    if (path === '/api/v1/messages/hosting') return jsonResponse(200, incoming);
    if (path === '/api/v1/messages/surfing') return jsonResponse(200, outgoing);
    const decided = /^\/api\/v1\/messages\/(\d+)\/(accept|reject)$/.exec(path);
    if (decided && init.method === 'POST') {
      const found = incoming.find((r) => r.id === Number(decided[1]))!;
      return jsonResponse(200, { ...found, status: decided[2] === 'accept' ? 'ACCEPTED' : 'REJECTED' });
    }
    return jsonResponse(404);
  });
}

describe('Dashboard', () => {
  it('shows the profile card, the onboarding cards and the request lists', async () => {
    mockApi({ incoming: [request({ id: 7 })] });
    renderApp('/dashboard', { token: fakeToken('deniz') });

    const card = await screen.findByRole('complementary', { name: 'Deniz Aydın' });
    expect(within(card).getByText('@deniz')).toBeInTheDocument();
    expect(within(card).getByText('Can host')).toBeInTheDocument();
    expect(within(card).getByText('Kadıköy, İstanbul, Türkiye')).toBeInTheDocument();
    expect(within(card).getByText(/^Member since /)).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'View my profile' })).toHaveAttribute('href', '/profiles/deniz');

    // About, languages and location are done; the photo is not (uploads come later).
    expect(screen.getByRole('progressbar', { name: 'Profile' })).toHaveAttribute('aria-valuenow', '75');
    expect(screen.getByRole('heading', { name: 'Add your “My Home” details' })).toBeInTheDocument();

    const requests = screen.getByRole('region', { name: 'Upcoming requests' });
    expect(await within(requests).findByRole('link', { name: 'Lena Hoffmann' })).toHaveAttribute('href', '/profiles/lena');
    expect(within(requests).getByText(/Berlin, Germany/)).toBeInTheDocument();
    expect(within(requests).getByText('“Hi! Could I stay two nights?”')).toBeInTheDocument();
    expect(within(requests).getByText('Pending')).toBeInTheDocument();

    const stays = screen.getByRole('region', { name: 'Upcoming stays' });
    expect(within(stays).getByText(/No stays planned yet/)).toBeInTheDocument();
  });

  it('lets the host accept a pending request', async () => {
    const fetchMock = mockApi({ incoming: [request({ id: 7 })] });
    const user = userEvent.setup();
    renderApp('/dashboard', { token: fakeToken('deniz') });

    const requests = await screen.findByRole('region', { name: 'Upcoming requests' });
    await user.click(await within(requests).findByRole('button', { name: 'Accept' }));

    await waitFor(() => expect(within(requests).getByText('Accepted')).toBeInTheDocument());
    expect(within(requests).queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/messages/7/accept'),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('hides the "My Home" card once the home details are filled in', async () => {
    mockFetch((path) => {
      if (path === '/api/v1/profiles/me') {
        return jsonResponse(200, {
          ...ME,
          homeDetails: {
            maxGuests: 2,
            hasWifi: true,
            hasKitchen: true,
            hasWashingMachine: null,
            hasHeating: null,
            hasAirConditioning: null,
            hasBathroom: null,
            petsAllowed: false,
            smokingAllowed: false,
            sleepingArrangement: 'Sofa bed',
            houseRules: 'No smoking',
          },
        });
      }
      return jsonResponse(200, []);
    });
    renderApp('/dashboard', { token: fakeToken('deniz') });

    expect(await screen.findByRole('heading', { name: 'Complete your profile' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Add your “My Home” details' })).not.toBeInTheDocument();
  });

  it('keeps working when the requests cannot be loaded', async () => {
    mockFetch((path) => (path === '/api/v1/profiles/me' ? jsonResponse(200, ME) : jsonResponse(500)));
    renderApp('/dashboard', { token: fakeToken('deniz') });

    expect(await screen.findByRole('complementary', { name: 'Deniz Aydın' })).toBeInTheDocument();
    expect(await screen.findAllByText('Could not load these right now.')).toHaveLength(2);
  });
});

describe('dashboard helpers', () => {
  it('counts profile steps; the photo step is the profile picture', () => {
    expect(profileProgress(testProfile())).toEqual({ percent: 25, missing: ['about', 'location', 'photo'] });
    expect(profileProgress(ME).missing).toEqual(['photo']);
    expect(profileProgress({ ...ME, avatarUrl: '/api/v1/photos/a1' }).percent).toBe(100);
  });

  it('needs home details until sleeping arrangement and house rules are set', () => {
    expect(needsHomeDetails(ME)).toBe(true);
  });

  it('lists pending and accepted requests, newest first, without rejected ones', () => {
    const list = [
      request({ id: 1 }),
      request({ id: 3, status: 'REJECTED' }),
      request({ id: 2, status: 'ACCEPTED' }),
      request({ id: 4 }),
      request({ id: 5 }),
    ];
    expect(upcoming(list).map((r) => r.id)).toEqual([5, 4, 2]);
  });

  it('describes server dates by calendar day and never in the future', () => {
    const now = new Date(2026, 11, 3, 9, 0);
    expect(formatRelativeDay('2026-12-03T23:59:00', 'en', now)).toBe('today');
    expect(formatRelativeDay('2026-12-02T08:00:00', 'en', now)).toBe('yesterday');
    expect(formatRelativeDay('2026-11-30T08:00:00', 'en', now)).toBe('3 days ago');
    expect(formatRelativeDay('2026-12-04T01:00:00', 'en', now)).toBe('today');
    expect(formatRelativeDay('2026-12-02T08:00:00', 'tr', now)).toBe('dün');
  });
});
