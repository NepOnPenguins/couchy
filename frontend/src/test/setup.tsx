import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import i18n from '../i18n';

// Leaflet needs a real browser (layout, tiles). Tests check the pins it is given instead.
vi.mock('../pages/home/HostMap', () => ({
  default: ({ pins }: { pins: { id: string; name: string }[] }) => (
    <ul data-testid="host-map">
      {pins.map((pin) => (
        <li key={pin.id}>{pin.name}</li>
      ))}
    </ul>
  ),
}));

beforeEach(async () => {
  // Tests check real data; the sample hosts have their own test.
  vi.stubEnv('VITE_DEMO_HOSTS', 'false');
  localStorage.clear();
  await i18n.changeLanguage('en');
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
