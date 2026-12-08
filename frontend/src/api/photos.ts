import { API_URL } from '../config';

/** The address to show a photo the API returned ("/api/v1/photos/…" → full address). */
export function photoSrc(url: string): string;
export function photoSrc(url: string | null | undefined): string | null;
export function photoSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  return /^https?:\/\//.test(url) ? url : `${API_URL}${url}`;
}
