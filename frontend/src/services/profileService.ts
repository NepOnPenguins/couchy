import { ApiError, apiRequest } from '../api/client';
import type { HostingStatus, ProfileResponse } from '../api/types';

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
