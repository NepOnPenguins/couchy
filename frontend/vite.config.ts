import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The backend's CORS policy allows exactly this origin.
    port: 5173,
    strictPort: true,
  },
  optimizeDeps: {
    // The map is lazy-loaded, so Vite would only find these when the start page opens and then
    // re-bundle mid-session, briefly loading two copies of React ("Invalid hook call").
    include: ['leaflet', 'react-leaflet'],
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.tsx'],
    restoreMocks: true,
  },
});
