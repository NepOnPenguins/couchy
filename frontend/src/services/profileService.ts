import { ApiError, apiRequest } from '../api/client';
import type { CreateProfileRequest, HostingStatus, ProfileResponse, UpdateAboutRequest, UpdateHomeRequest } from '../api/types';

export interface ProfileSearch {
  city?: string;
  hostingStatus?: HostingStatus;
}

export const profileService = {
  /**
   * GET /api/v1/profiles/search (public). Both filters are optional; the city must match exactly.
   * Coordinates in the result are already approximate (the backend never stores the real point).
   */
  async search(filters: ProfileSearch = {}, signal?: AbortSignal): Promise<ProfileResponse[]> {
    const params = new URLSearchParams();
    if (filters.city) params.set('city', filters.city);
    if (filters.hostingStatus) params.set('hostingStatus', filters.hostingStatus);
    const query = params.toString();
    return apiRequest<ProfileResponse[]>(`/api/v1/profiles/search${query ? `?${query}` : ''}`, {
      auth: false,
      signal,
    });
  },

  /** POST /api/v1/profiles/me/create. 400 with a message when a rule fails, 409 if a profile exists. */
  create(request: CreateProfileRequest): Promise<ProfileResponse> {
    return apiRequest<ProfileResponse>('/api/v1/profiles/me/create', { method: 'POST', body: request });
  },

  /** PATCH /api/v1/profiles/edit/about (names, about text, gender, pronouns, languages). */
  async updateAbout(request: UpdateAboutRequest): Promise<void> {
    await apiRequest<unknown>('/api/v1/profiles/edit/about', { method: 'PATCH', body: request });
  },

  /** PATCH /api/v1/profiles/edit/home (hosting and meeting status, location, home details). */
  async updateHome(request: UpdateHomeRequest): Promise<void> {
    await apiRequest<unknown>('/api/v1/profiles/edit/home', { method: 'PATCH', body: request });
  },

  /** GET /api/v1/profiles/{id} (public). */
  getById(profileId: number, signal?: AbortSignal): Promise<ProfileResponse> {
    return apiRequest<ProfileResponse>(`/api/v1/profiles/${profileId}`, { auth: false, signal });
  },

  /** GET /api/v1/profiles/me. Resolves to null when the user has not created a profile yet (404). */
  async getMyProfile(signal?: AbortSignal): Promise<ProfileResponse | null> {
    try {
      return await apiRequest<ProfileResponse>('/api/v1/profiles/me', { signal });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  },
};
