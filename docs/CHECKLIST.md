# Couchy checklist

What is left before Couchy is finished and ready for a CV. Work from top to
bottom: each phase builds on the one before it. Last updated 2026-12-26.

**Finished means:** a visitor can open a public link, search a city, open a
host's profile and send a stay request, and the host can answer it.

## Already done

- [x] Sign up, log in, session expiry, route guards
- [x] Create and edit profile, home details, photos
- [x] Approximate locations (300 to 1000 m shift on the server)
- [x] Start page with clustered map
- [x] Dashboard: profile card, onboarding, accept or reject requests
- [x] Stay request API: send, list, accept, reject
- [x] Turkish and English, light and dark theme
- [x] Docker Compose, Postman collection, READMEs

## Phase 1: Safe base

- [x] Install the .NET 8 SDK and run the backend tests
- [x] Install Docker, run the app on PostgreSQL and run the frontend tests
- [ ] Install Node 22+ for frontend development (tests can run in Docker until then)
- [x] Strip metadata from uploaded photos. Phone photos can contain GPS
      coordinates, and photos are public, so this can reveal a member's home
- [ ] Resize photos on upload (they are served at up to 5 MB each, even as map pins)
- [x] Lock down `/users`: only the member's own account, or admins
- [ ] Take the password out of the URL in `PUT /users/{id}` (URLs end up in logs)
- [x] Deleted users: block login, reject their existing tokens, hide them from search
- [ ] Check email format and password length on the server, not only in the form
- [ ] Make login last longer than 24 minutes
- [ ] Replace `EnsureCreated` and `SchemaUpdates` with EF Core migrations
      (before Phase 2 changes the tables)

## Phase 2: Main flow

### Search results (`/search`)

- [ ] Match cities regardless of case and accents. Today "istanbul", "Istanbul"
      and "İstanbul" are three different cities
- [ ] Save the right city when someone picks a big city. Choosing "İzmir" in the
      profile form saves the city as "Konak" and İzmir as the district, so a search
      for Izmir does not find them
- [ ] Add paging to the API
- [ ] Result cards: photo, name, city, languages, hosting status
- [ ] Hosting status filter
- [ ] Loading, empty and error states

### Member profile (`/profiles/:id`)

- [ ] Photo gallery, about, languages, home details
- [ ] Map with an approximate circle, not a pin
- [ ] "Request to stay" button, hidden on your own profile and for people who can't host

### Stay requests

- [ ] Add arrival date, departure date and number of guests (API and database)
- [ ] Rules: no past dates, guests within the host's maximum, host must be hosting,
      no second pending request to the same host
- [ ] Request form
- [ ] Let the traveler cancel a request

### Messages (`/messages`)

- [ ] Two tabs: requests I received, requests I sent
- [ ] Request details with accept, reject and cancel

## Phase 3: Replace the stand-ins

- [ ] Settings page: change email and password, delete account
- [ ] "Member since" from the API (now it is the first visit in this browser)
- [ ] Notifications from the API: new request, accepted, rejected (now three fixed ones)
- [ ] "Last online": build it or remove it from the preview card
- [ ] Fuller About page (now one paragraph)

## Phase 4: Quality

- [ ] Backend tests for auth, profiles and stay requests, including who may do what
      (done: photos, account access and deletion, location shifting)
- [ ] Frontend tests for search, member profile and Messages
- [ ] One end-to-end test: sign up, search, request, accept
- [ ] GitHub Actions: tests, lint and build on every push
- [ ] Limit repeated login attempts
- [ ] Check phone sizes, keyboard use and contrast in both themes

## Phase 5: Ready for the CV

- [ ] Deploy the web app, API and database with HTTPS
- [ ] Production settings: secrets, CORS address, map tile provider
- [ ] Demo account and sample members, so visitors can try the full flow
- [ ] Label the made-up hosts on the start page, or leave them out of the host count
- [ ] README: live link, new screenshots, architecture diagram, updated Status
      (it still lists profile editing as "next")
- [ ] Add a license
- [ ] Write two or three CV bullet points and a short demo video

## Later, not needed to finish

- Live chat (SignalR)
- Reviews after a stay
- Password reset and email verification
- Admin page

## Decisions to make

| Question | Assumed in this list |
|---|---|
| Is Messages a chat or a list of requests? | List of requests, chat later |
| Do stay requests have dates? | Yes |
| Where will it be hosted? | Open |
| Is there a deadline? | Open |
