import { ApiError, apiRequest } from '../api/client';
import type {
  CreateProfileRequest,
  HostingStatus,
  PhotoResponse,
  ProfileResponse,
  UpdateAboutRequest,
  UpdateHomeRequest,
} from '../api/types';
import { formatArea, type Area } from '../utils/area';

export interface ProfileSearch {
  city?: string;
  /** Also find everyone in this part of the map. */
  area?: Area;
  hostingStatus?: HostingStatus;
}

export const profileService = {
  /**
   * GET /api/v1/profiles/search (public). All filters are optional. The city also matches
   * districts, ignoring case and accents; with an area, everyone living there is found too.
   * Coordinates in the result are already approximate (the backend never stores the real point).
   */
  async search(filters: ProfileSearch = {}, signal?: AbortSignal): Promise<ProfileResponse[]> {
    const params = new URLSearchParams();
    if (filters.city) params.set('city', filters.city);
    if (filters.area) params.set('area', formatArea(filters.area));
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

  /** PATCH /api/v1/profiles/edit/about (names, about text, gender, pronouns, languages, hosting and meeting). */
  async updateAbout(request: UpdateAboutRequest): Promise<void> {
    await apiRequest<unknown>('/api/v1/profiles/edit/about', { method: 'PATCH', body: request });
  },

  /** PATCH /api/v1/profiles/edit/home (location, home details). */
  async updateHome(request: UpdateHomeRequest): Promise<void> {
    await apiRequest<unknown>('/api/v1/profiles/edit/home', { method: 'PATCH', body: request });
  },

  /** PUT /api/v1/profiles/me/avatar: sets the profile picture (JPG, PNG or WebP, up to 5 MB). */
  setAvatar(file: File): Promise<PhotoResponse> {
    const body = new FormData();
    body.append('file', file);
    return apiRequest<PhotoResponse>('/api/v1/profiles/me/avatar', { method: 'PUT', body });
  },

  /**
   * PUT /api/v1/profiles/me/photos: the gallery becomes the kept photos (by id, in order) followed
   * by the new files. The backend refuses a result with fewer than 3 or more than 6 photos.
   */
  replacePhotos(keep: string[], files: File[]): Promise<PhotoResponse[]> {
    const body = new FormData();
    for (const id of keep) body.append('keep', id);
    for (const file of files) body.append('files', file);
    return apiRequest<PhotoResponse[]>('/api/v1/profiles/me/photos', { method: 'PUT', body });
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
