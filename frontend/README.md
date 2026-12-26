# Couchy frontend

React web app for Couchy, a couch-surfing platform where travelers find local
hosts and send them stay requests. It talks to the .NET API in
[`../backend`](../backend).

- React 19 + TypeScript + Vite
- React Router (data router, route guards)
- `react-i18next` with Turkish and English (`src/i18n/locales`)
- Vitest + Testing Library

## Run it

Requirements: Node.js 22 or newer, and the API running
(see [`../backend`](../backend): `dotnet run`, port 5080).

```
npm install
cp .env.example .env    # optional: only if the API is not on http://localhost:5080
npm run dev
```

Open http://localhost:5173. The port is fixed because the backend's CORS
policy only allows that origin.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm test` | Unit and component tests |
| `npm run lint` | oxlint |
| `npm run build` | Type-check and production build into `dist/` |

### With Docker

To run the whole app (database, API and this web app) without Node or .NET,
use `docker compose up --build` in the repository root; see the
[main README](../README.md). The image builds the app and serves it with
nginx. `VITE_API_URL` is written into the JavaScript at build time, and the
root `docker-compose.yml` sets it to `http://localhost:8080`, the API's address
in Docker.

## Configuration

| Variable | Default | |
|---|---|---|
| `VITE_API_URL` | `http://localhost:5080` | API base URL. Docker compose serves the API on `http://localhost:8080`. |
| `VITE_DEMO_HOSTS` | `true` | `false` hides the sample hosts on the start page map. |
| `VITE_GEOCODER_URL` | `https://photon.komoot.io` | Photon server for the place search when creating a profile. |

## How it is put together

```
src/
  api/          fetch wrapper (token header, 401 handling, ApiError) and backend DTO types
  services/     one object per backend area (authService, profileService, ...)
  auth/         token storage, AuthProvider, route guards, redirect helpers
  i18n/         i18next setup and tr.json / en.json
  components/   NavBar, LanguageSwitch, SearchBar, TextField, ...
  pages/        one component per route
  routes.tsx    the route tree (shared by the app and the tests)
```

- **Pages never call `fetch`.** They call a service, and services call
  `apiRequest`. Features the backend does not support yet get a mock service
  with the same interface, so swapping it for the real API touches one file.
- **Authentication.** Login and Register return a JWT, kept in localStorage and
  sent as `Authorization: Bearer <token>`. When a request that carried the token
  gets 401, or the token's `exp` passes, the user is signed out and sent to Login
  with a "session ended" notice, then brought back to the page they wanted.
- **Profile gate.** After signing in the app calls `GET /api/v1/profiles/me`.
  Routes under `RequireProfile` (the dashboard, and later stay requests)
  show a "create your profile first" prompt until the user has one.
- **Translations.** Every visible string comes from `src/i18n/locales`. Keys are
  type-checked against `en.json`, and a test fails if `tr.json` is missing a key
  or uses different `{{placeholders}}`. The language is picked from the browser
  the first time, then remembered.
- **Light / dark theme.** `src/styles/global.css` defines every color, radius
  and shadow as a token on `:root` (cream and forest green, with an orange
  accent), and redefines them under `:root[data-theme='dark']` ("Forest":
  green-black with mint and orange). The first
  visit follows the operating system; the toggle's choice is remembered. A small
  script in `index.html` applies the theme before the first paint, so there is
  no white flash.
- **Font:** Manrope, self-hosted from npm (`@fontsource-variable/manrope`), with
  no request to a font CDN.
- **Start page map.** `src/pages/home/HostMap.tsx` shows a Leaflet map with
  OpenStreetMap tiles, tinted with a CSS filter to match the theme. Every member
  from `GET /api/v1/profiles/search` who has a location gets a pin (their
  coordinates are already approximate; the backend never stores the real point).
  Pins show a small photo when there is one, otherwise the first letter of the
  name. Pins close together on screen are merged into one bigger, numbered pin
  ("7", "10+", "50+") with [supercluster](https://github.com/mapbox/supercluster);
  clicking it zooms in until they split. The mouse wheel zooms the map.
  Leaflet is loaded lazily, after the rest of the page.
- **Search.** `/search?city=…` (`src/pages/search/`) shows people in that city or
  district as cards, those who can host first, next to the same map as the start
  page. The map has every member and opens on the results, so you can drag and
  zoom to other places; pins link to profiles (`/profiles/<username>`). Without a
  city it lists everyone.
- **City suggestions.** The search bar suggests places while you type. About 115
  well-known cities are built in (`src/data/bigCities.ts`, also by names like
  "Londra"), so "ist" shows İstanbul at once, even when Photon is slow or down;
  Photon adds the rest, cities before villages. Each place has an area on the
  map, and the search finds everyone living in it: İstanbul includes Kadıköy.
- **Sample hosts.** So the map does not look empty while Couchy has few members,
  the start page adds 300 made-up hosts in about 100 cities
  (`src/pages/home/demoHosts.ts`, with placeholder portraits from
  randomuser.me). They exist only on the start page map and in its host and city
  counts: not in the database, not in search. Set `VITE_DEMO_HOSTS=false` to
  hide them. Cities are counted per country, ignoring accents and case
  ("São Paulo" and "sao paulo" are one city).
- **Map tiles.** The public OpenStreetMap tile server is fine for development
  and light use; before a real launch, switch to a tile provider with its own
  usage terms (see the
  [tile usage policy](https://operations.osmfoundation.org/policies/tiles/)).

- **Create profile.** `src/pages/profile/` holds the form (About you, Hosting &
  meeting, Where you live) and a live preview card of how others will see the
  profile. Pronouns can be picked or written in ("Write my own…"), languages
  are free text with suggestions, so dialects like "Kurdish (Gorani)" work, and
  the about text (10 to 500 words) shows writing prompts while it is empty. The place search uses [Photon](https://photon.komoot.io)
  (OpenStreetMap data, no API key; `VITE_GEOCODER_URL` points it at another
  Photon server), and clicking the map looks up the area around that point.
  The About section also has the profile picture and a box of six photo slots:
  3 to 6 photos are required (JPG, PNG or WebP, up to 5 MB each), and a
  message shows while there are fewer than 3. Photos are uploaded right after
  the profile is created; if that fails, the edit page opens to add them again.
  Photon lists the centers of big Turkish cities as districts of a smaller
  municipality (İzmir as part of Konak), and towns without their city, so
  `geocodingService.ts` saves the province as the city there: "Kadıköy, İstanbul".
  The city and district it finds can be corrected by hand. The exact point is
  sent once; the backend stores only a shifted one. A user without a profile
  who lands on the dashboard is sent here; other pages show a "create your
  profile first" prompt. People who can or may host go on to `/profile/home`
  (guests, where they sleep, amenities, house rules; it can be skipped);
  everyone else goes to the dashboard.
- **Edit profile.** `/profile/edit` has two tabs: "Edit about" (profile
  picture, names, gender, pronouns, about, languages, the 3 to 6 photos, and
  whether you host and meet up; `PATCH edit/about`, then `PUT me/photos` and
  `PUT me/avatar` when those changed) and "Edit home details" (place and home;
  `PATCH edit/home`). `?tab=home` opens the second one. The saved place is never sent back, only a newly picked one,
  because the backend shifts every point it receives.

## Status

Done: start page (green panel, search, host numbers, map with photo pins,
clustering and sample hosts), Login, Register, About us, TR/EN switch,
light/dark theme, session handling, the profile gate, **profile creation**,
**search** (cards and map), and the **dashboard**: profile card (photo, name, username, place, local time,
member since, hosting and meeting status), onboarding cards, upcoming requests (accept /
reject) and upcoming stays, plus the signed-in top bar with Dashboard, Messages
and Search.

Mock services and placeholders (same interface a real API would have):

- **Notifications** (`src/services/mock/`): a few fixed notifications; "read"
  is kept in the browser.
- **Member since** (`src/services/mock/`): the backend does not return the
  sign-up date yet, so the first time this browser sees the user counts.
- **Last online**: the preview card shows "now"; the backend does not track it.

Placeholders for the next parts: a member's profile page (where the 3 to 6
photos will be shown full size), Messages and account settings.
