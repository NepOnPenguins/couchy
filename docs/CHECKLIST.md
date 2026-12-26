# Couchy checklist

What is left before Couchy is ready for a CV, which should be very soon. Steps
are in order: each one builds on those before it. Last updated 2026-12-26.

**Finished means:** a visitor can open a public link, search a city, open a
host's profile, send a stay request and chat live with the host + i'll tell a bonus feature when its done. 

## Decisions

| Question | Decision |
|---|---|
| Deadline | Very soon, so anything not needed for the main flow comes after the CV version |
| Messages | Live chat |
| Stay request | Arrival date, departure date and a first message |
| Host's answer | Accept or reject. Rejecting moves the conversation to the trash |
| Hosting | Free services |

## How stay requests and chat work

1. The traveler sends dates and a first message. This starts a conversation.
2. The conversation is pending until the host accepts or rejects it. Both can
   write in the meantime, so the host can ask questions first.
3. Accepted: the chat stays open.
4. Rejected: the chat moves to the trash for both people. They can read it there
   but not write.

Assumed, change if wrong: writing while pending, and the trash applying to both
people. Nothing in the trash is deleted automatically.

## Already done

- [x] Sign up, log in, session expiry, route guards
- [x] Create and edit profile, home details, photos
- [x] Approximate locations (300 to 1000 m shift on the server)
- [x] Start page with clustered map
- [x] Dashboard: profile card, onboarding, accept or reject requests
- [x] Stay request API: send, list, accept, reject
- [x] Turkish and English, light and dark theme
- [x] Docker Compose, Postman collection, READMEs
- [x] Photo metadata removed, `/users` locked down, deleted accounts shut out
- [x] Backend and frontend tests run, app tested on PostgreSQL

## Step 1: Finish the base

- [x] Replace `EnsureCreated` and `SchemaUpdates` with EF Core migrations
      (the next steps change the tables)
- [x] Make login last longer than 24 minutes
- [x] Take the password out of the URL in `PUT /users/{id}` (URLs end up in logs)
- [x] Check email format and password length on the server, not only in the form

## Step 2: Search (`/search`)

- [x] Match cities regardless of case and accents. Today "istanbul", "Istanbul"
      and "İstanbul" are three different cities
- [x] Save the right city when someone picks a big city. Choosing "İzmir" in the
      profile form saves the city as "Konak" and İzmir as the district, so a search
      for Izmir does not find them
- [x] Result cards: photo, name,where they live, languages, hosting status, 20-30 word about section.
- [x] Loading, empty and error states
- [x] surfable map with mouse
- [x] zooming in zooming out creates bubbles when surfing on map
- [x] Searching a city finds people in all its districts (Istanbul finds Kadıköy)
- [x] Suggest places while typing ("ist" shows İstanbul)
- [x] Profile links use the username: `/profiles/nep`, not `/profiles/1`

## Step 3: Member profile and stay request (`/profiles/:username`)

- [ ] Get a profile by username from the API (today only by number)
- [ ] Photo gallery, about, languages, home details
- [ ] Map with an approximate circle, not a pin
- [ ] Add arrival and departure dates to stay requests (API and database)
- [ ] Rules: no past dates, departure after arrival, host must be hosting,
      no second pending request to the same host
- [ ] "Request to stay" form, hidden on your own profile and for people who can't host

## Step 4: Messages (`/messages`)

- [ ] Save chat messages (table and API); only the two people involved can read them
- [ ] Conversation list, chat view with the dates at the top, accept and reject
- [ ] Trash for rejected conversations
- [ ] Live updates with SignalR, falling back to loading messages when it is disconnected
- [ ] Tests: strangers cannot read or write, nobody can write in the trash

## Step 5: Put it online

- [ ] Resize photos on upload (up to 5 MB each now, stored in the database, and
      free databases are small)
- [ ] Choose the free services; check database size, sleeping and WebSocket support
- [ ] Production settings: HTTPS, secrets, CORS address, map tile provider
- [ ] Limit repeated login attempts
- [ ] Demo accounts and sample members, so visitors can try the full flow
- [ ] Label the made-up hosts on the start page, or leave them out of the host count
- [ ] Hide what is not real yet: notification bell, Settings link, "last online"

## Step 6: Ready for the CV

- [ ] GitHub Actions: tests, lint and build on every push
- [ ] Check phone sizes, keyboard use and contrast in both themes
- [ ] README: live link, new screenshots, architecture diagram, updated Status
      (it still lists profile editing as "next")
- [ ] Add a license
- [ ] Write two or three CV bullet points and a short demo video

## After the CV version

- [ ] Settings page: change email and password, delete account
- [ ] Real notifications: new request, new message, accepted, rejected
- [ ] "Member since" from the API (now it is the first visit in this browser)
- [ ] "Last online"
- [ ] Let the traveler cancel a request
- [ ] Hosting status filter and paging in search
- [ ] One end-to-end test: sign up, search, request, accept, chat
- [ ] Fuller About page (now one paragraph)
- [ ] Install Node 22+ (frontend tests can run in Docker until then)
- [ ] Reviews after a stay
- [ ] Password reset and email verification
- [ ] Admin page
