import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import i18n from '../i18n';

// Leaflet needs a real browser (layout, tiles). Tests check the pins it is given instead.
vi.mock('../pages/home/HostMap', () => ({
  default: ({ pins, focus }: { pins: { id: string; name: string }[]; focus?: { name: string }[] }) => (
    <ul data-testid="host-map" data-focus={focus?.map((pin) => pin.name).join()}>
      {pins.map((pin) => (
        <li key={pin.id}>{pin.name}</li>
      ))}
    </ul>
  ),
}));

// The location map is Leaflet too: a button stands in for clicking the map.
vi.mock('../pages/profile/LocationMap', () => ({
  default: ({ point, onPick }: { point: { latitude: number; longitude: number } | null; onPick: (p: { latitude: number; longitude: number }) => void }) => (
    <div data-testid="location-map" data-point={point ? `${point.latitude},${point.longitude}` : ''}>
      <button type="button" onClick={() => onPick({ latitude: 52.5, longitude: 13.4 })}>
        Click the map
      </button>
    </div>
  ),
}));

// jsdom has no object URLs (used for photo previews).
let objectUrlCount = 0;
URL.createObjectURL ??= () => `blob:test/${++objectUrlCount}`;
URL.revokeObjectURL ??= () => undefined;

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
