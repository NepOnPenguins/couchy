# Couchy API

Couchy is a couch-surfing platform: travelers find local hosts and ask to stay
with them, and hosts accept or decline. This folder is the REST API behind it;
the web app is in [`../frontend`](../frontend).

Members sign up, create a profile (who they are, the languages they speak,
whether they can host, and roughly where they live), search for hosts by city,
and send stay requests. A member's location is only ever stored as an
approximate point, so nobody can find their home from the map.

## Tech stack

- .NET 8, ASP.NET Core Web API
- Entity Framework Core with PostgreSQL (Npgsql)
- JWT bearer authentication, BCrypt password hashing
- Swagger UI for trying the API
- xUnit tests
- Docker and Docker Compose

## Getting started

### With Docker (easiest)

Requirements: Docker. The `docker-compose.yml` in the repository root starts
the database, this API and the web app together; see the
[main README](../README.md). The API then runs on http://localhost:8080, with
Swagger UI at http://localhost:8080/swagger. PostgreSQL is on port 5433 of your
machine, and its data is kept in a Docker volume between runs.

### With the .NET SDK

Requirements: the .NET 8 SDK (or newer) and PostgreSQL. You can start just the
database with `docker compose up -d postgres` in the repository root (port 5433).

Run these commands in this `backend` folder.

Set the database connection and the JWT secret as
[user secrets](https://learn.microsoft.com/aspnet/core/security/app-secrets),
so they stay out of the repository:

```
dotnet user-secrets set "ConnectionStrings:Default" "Host=localhost;Port=5433;Database=couchy;Username=postgres;Password=postgres" --project Couchy.Api
dotnet user-secrets set "Jwt:Secret" "<random Base64 value>" --project Couchy.Api
dotnet run --project Couchy.Api
```

The API runs on http://localhost:5080 and opens Swagger UI.

The database tables are created automatically on the first start.

### Trying it out

In Swagger UI, call `POST /api/v1/auth/register` or `/api/v1/auth/login`, copy
the returned token, press **Authorize** and paste it. The protected endpoints
then work. A Postman collection is in [`postman/`](postman/).

### Tests

```
dotnet test
```

### Changing the database

The API creates and updates its tables on start, using the EF Core migrations in
`Couchy.Api/Data/Migrations`. After changing an entity or `CouchyDbContext`, add
a migration and commit it with the change:

```
dotnet tool restore
dotnet ef migrations add <Name> --project Couchy.Api
```

Databases from before migrations are recognized and updated too
(`Data/DatabaseSetup.cs`).

## Configuration

Settings are read from `Couchy.Api/appsettings.json`, user secrets and
environment variables (for example `Jwt__Secret`).

| Setting | Default | What it is |
|---|---|---|
| `ConnectionStrings:Default` | local PostgreSQL on 5432 | Database connection |
| `Jwt:Secret` | empty, must be set | Base64 key for signing tokens, at least 32 bytes |
| `Jwt:ExpirationMinutes` | `10080` (7 days) | How long a login token stays valid |
| `Cors:AllowedOrigins` | `http://localhost:5173` | Web app addresses allowed to call the API |

## API

All endpoints are under `/api/v1`. "Auth" means the request needs an
`Authorization: Bearer <token>` header. Errors come back as
`{ "message": "..." }` with a matching status code (400, 401, 403, 404 or 409).

| Method | Path | Auth | What it does |
|---|---|---|---|
| POST | `/auth/register` | | Create an account, returns `{ token }` |
| POST | `/auth/login` | | Log in, returns `{ token }` |
| POST | `/profiles/me/create` | yes | Create my profile |
| GET | `/profiles/me` | yes | My profile |
| GET | `/profiles/search?city=&area=&hostingStatus=` | | List profiles, with optional filters. `city` also matches the district, ignoring case and accents; `area` is `west,south,east,north` (see below) |
| GET | `/profiles/{id}` | | One profile |
| PATCH | `/profiles/edit/about` | yes | Edit name, about, gender, pronouns, languages, hosting and meeting status |
| PATCH | `/profiles/edit/home` | yes | Edit location and home details |
| PUT | `/profiles/me/avatar` | yes | Set my profile picture (form field `file`) |
| DELETE | `/profiles/me/avatar` | yes | Remove my profile picture |
| PUT | `/profiles/me/photos` | yes | Replace my 3 to 6 gallery photos (see below) |
| GET | `/photos/{id}` | | A photo's image |
| GET | `/messages/surfing` | yes | Stay requests I sent |
| GET | `/messages/hosting` | yes | Stay requests I received |
| POST | `/messages` | yes | Send a stay request to a host |
| POST | `/messages/{id}/accept` | yes | Accept a pending request (host only) |
| POST | `/messages/{id}/reject` | yes | Reject a pending request (host only) |
| GET | `/users` | admin | List users |
| POST | `/users` | admin | Add a user |
| PUT | `/users/{id}` | yes | Change username, email or password of my account (admins: any account) |
| DELETE | `/users/{id}` | yes | Delete my account (admins: any account) |

Usernames must not be blank, emails must look like one, and passwords need at
least 8 characters. Accounts made before these rules can still log in. After a
new username or password, every session of that account ends and the member logs
in again.

Deleted accounts stay in the database, marked as deleted. They are signed out at
once, cannot log in, and their profile and photos are no longer shown.

New accounts are never admins. To make one an admin, change it in the database:

```sql
UPDATE users SET role = 'ROLE_ADMIN' WHERE user_name = '<username>';
```

### Creating a profile

`POST /api/v1/profiles/me/create` requires:

| Field | Rule |
|---|---|
| `firstName`, `lastName` | not blank |
| `about` | 10 to 500 words (up to 5000 characters) |
| `languages` | not blank, e.g. `"Turkish, English"` |
| `hostingStatus` | `CAN_HOST`, `MAY_HOST` or `CANT_HOST` |
| `meetingStatus` | `CAN_MEET`, `MAY_MEET` or `CANT_MEET` |
| `location.country`, `location.city` | not blank |
| `location.latitude`, `location.longitude` | required, -90..90 and -180..180 |

`gender`, `pronouns` and `location.district` are optional. Leaving gender and
pronouns empty means "prefer not to say", and sending `""` to `edit/about`
clears them. Home details (guests, wifi, house rules...) are added later with
`PATCH /api/v1/profiles/edit/home`. Only the fields that are sent change;
`maxGuests` must be 1 to 20, `sleepingArrangement` at most 50 characters and
`houseRules` at most 1000, and sending `""` for either text clears it.

### Photos

Photos are sent as `multipart/form-data` once the profile exists. Each one must
be a JPG, PNG or WebP image of at most 5 MB; the type is read from the file's
first bytes, not from what the client claims. They are stored in the database
(`profile_photos` table).

Metadata is removed before a photo is stored, because phones save the GPS position
in their photos and photos are public (`Services/ImageMetadata.cs`). Photos stored
by older versions are cleaned the next time the API starts.

- `PUT /profiles/me/avatar` with one `file` replaces the profile picture.
- `PUT /profiles/me/photos` replaces the gallery in one step: `keep` lists the
  ids of the photos to keep (in order, the field repeated once per id) and
  `files` the new photos, which go after them. The result must have 3 to 6
  photos, or nothing changes.

Profile responses include `avatarUrl` (or null) and `photos` (`[{ id, url }]`,
in order). The urls are relative to the API and public, like profiles, so an
`<img>` can show them without a token. A replaced photo gets a new url, which is
why photos can be cached for a long time.

### Location privacy

The exact location is never stored. The app sends the point the member picked,
and `Services/LocationFuzzer.cs` moves it 300 to 1000 m before it is saved. The
direction and distance are fixed for each member (derived from their id and a
server secret), so saving the same place again gives the same point, and
averaging several saves does not reveal the real one.

Responses include `approxRadiusMeters` (3000). Clients should draw an area of
that radius around the returned point rather than a pin on an exact spot. The
real location is always inside that circle, but not at its centre.

### Searching by place

"istanbul", "Istanbul" and "İstanbul" are the same city. `Services/PlaceKey.cs`
folds a name to lower case letters without accents, and each profile stores that
key for its city and district (`city_key`, `district_key`, both indexed). A
search compares its own key with those two, so "kadikoy" finds people in
Kadıköy, İstanbul. Profiles from before the keys existed get them on start.

Names alone miss people whose profile gives only a district ("Kadıköy", with no
mention of İstanbul). With `area`, the search returns everyone whose approximate
point is inside that rectangle, plus people who name the city and live within
about 100 km of it. Farther away it is another city with the same name.

## Project structure

```
Couchy.Api/
  Controllers/   HTTP endpoints
  Services/      business rules (auth, profiles, stay requests, location fuzzing)
  Data/          EF Core database context, table mapping and migrations
  Entities/      database models
  Dtos/          request and response shapes
  Mappers/       entity to response conversion
  Auth/          JWT settings and password hashing
  Middleware/    turns errors into { message } responses
  Common/        shared helpers
Couchy.Api.Tests/  xUnit tests
postman/           Postman collection
```

## Known limitations

- Photos are not resized (up to 5 MB each).

## Related

The web app is in [`../frontend`](../frontend). It expects this API on
`http://localhost:5080`, or on `http://localhost:8080` when both run in Docker.
