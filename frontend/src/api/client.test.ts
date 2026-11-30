import { afterEach, describe, expect, it, vi } from 'vitest';
import { tokenStorage } from '../auth/tokenStorage';
import { fakeToken, jsonResponse, mockFetch } from '../test/utils';
import { ApiError, apiRequest, setUnauthorizedHandler } from './client';

describe('apiRequest', () => {
  afterEach(() => setUnauthorizedHandler(null));

  it('sends the stored token as a Bearer header', async () => {
    const token = fakeToken();
    tokenStorage.set(token);
    const fetchMock = mockFetch(() => jsonResponse(200, { ok: true }));

    await apiRequest('/api/v1/profiles/me');

    const headers = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Bearer ${token}`);
  });

  it('does not send the token when auth is false', async () => {
    tokenStorage.set(fakeToken());
    const fetchMock = mockFetch(() => jsonResponse(200, { token: 'x' }));

    await apiRequest('/api/v1/auth/login', { method: 'POST', body: {}, auth: false });

    const headers = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
  });

  it('calls the unauthorized handler on a 401 for a request that carried a token', async () => {
    tokenStorage.set(fakeToken());
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    mockFetch(() => jsonResponse(401));

    await expect(apiRequest('/api/v1/profiles/me')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('does not treat a wrong password (401 without a token) as an expired session', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    mockFetch(() => jsonResponse(401, { message: 'Invalid username or password' }));

    const error = await apiRequest('/api/v1/auth/login', { method: 'POST', body: {}, auth: false }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).serverMessage).toBe('Invalid username or password');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('reports an unreachable server as a network error (status 0)', async () => {
    mockFetch(() => Promise.reject(new TypeError('Failed to fetch')));

    const error = await apiRequest('/api/v1/profiles/search').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).isNetworkError).toBe(true);
  });
});
