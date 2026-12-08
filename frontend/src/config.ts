/** Base URL of the Couchy API, without a trailing slash. Set VITE_API_URL in .env to change it. */
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5080').replace(/\/+$/, '');

/**
 * Place search for the location step: Photon (photon.komoot.io), built on OpenStreetMap data,
 * free and without an API key. Set VITE_GEOCODER_URL to use your own Photon server.
 */
export const GEOCODER_URL = (import.meta.env.VITE_GEOCODER_URL || 'https://photon.komoot.io').replace(/\/+$/, '');
