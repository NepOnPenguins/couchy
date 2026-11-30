/** Base URL of the Couchy API, without a trailing slash. Set VITE_API_URL in .env to change it. */
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5080').replace(/\/+$/, '');
