import { apiRequest } from '../api/client';
import type { StayRequestResponse } from '../api/types';

/** Stay requests. The backend calls them "messages" in its URLs. */
export const stayRequestService = {
  /** GET /api/v1/messages/hosting: requests other people sent to me (I am the host). */
  incoming(signal?: AbortSignal): Promise<StayRequestResponse[]> {
    return apiRequest<StayRequestResponse[]>('/api/v1/messages/hosting', { signal });
  },

  /** GET /api/v1/messages/surfing: requests I sent (I am the traveler). */
  outgoing(signal?: AbortSignal): Promise<StayRequestResponse[]> {
    return apiRequest<StayRequestResponse[]>('/api/v1/messages/surfing', { signal });
  },

  /** POST /api/v1/messages/{id}/accept. Only the host can, and only while it is pending. */
  accept(id: number): Promise<StayRequestResponse> {
    return apiRequest<StayRequestResponse>(`/api/v1/messages/${id}/accept`, { method: 'POST' });
  },

  /** POST /api/v1/messages/{id}/reject. Only the host can, and only while it is pending. */
  reject(id: number): Promise<StayRequestResponse> {
    return apiRequest<StayRequestResponse>(`/api/v1/messages/${id}/reject`, { method: 'POST' });
  },
};
