import { render } from '@testing-library/react';
import { createMemoryRouter, type InitialEntry } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { vi } from 'vitest';
import type { ProfileResponse } from '../api/types';
import { tokenStorage } from '../auth/tokenStorage';
import { routes } from '../routes';

/** A JWT the frontend accepts (it does not verify the signature). */
export function fakeToken(username = 'traveler', expiresInSeconds = 3600): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: username, exp })}.signature`;
}

export function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

type FetchHandler = (url: string, init: RequestInit) => Response | Promise<Response>;

/** Replaces fetch for the test. The handler gets the path (without the API base URL). */
export function mockFetch(handler: FetchHandler) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    return handler(url.pathname + url.search, init);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Renders the real app routes at the given URL. */
export function renderApp(initialEntry: InitialEntry = '/', options: { token?: string } = {}) {
  if (options.token) tokenStorage.set(options.token);
  const router = createMemoryRouter(routes, { initialEntries: [initialEntry] });
  const result = render(<RouterProvider router={router} />);
  return { ...result, router };
}

/** A complete profile as the API returns it. */
export function testProfile(overrides: Partial<ProfileResponse> = {}): ProfileResponse {
  return {
    username: 'traveler',
    profileId: 1,
    firstName: 'Deniz',
    lastName: 'Aydın',
    about: null,
    location: null,
    homeDetails: null,
    gender: null,
    pronouns: null,
    languages: 'Turkish, English',
    hostingStatus: 'CAN_HOST',
    meetingStatus: 'CAN_MEET',
    ...overrides,
  };
}
