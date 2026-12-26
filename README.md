# Couchy

Couchy is a couch-surfing platform. Travelers find local hosts who know their
city and ask to stay with them; hosts accept or decline. Members show roughly
where they live on a map, never their exact address.

![Couchy start page](docs/screenshot.png)

## Features

- Sign up and log in with JWT authentication
- Member profiles: about, languages, hosting and meeting status, home details
- Approximate locations: every saved point is shifted 300–1000 m on the server,
  so a member's home can't be found from the map
- World map with photo pins that merge into numbered groups as you zoom out
- City search for hosts
- Stay requests that hosts can accept or reject
- Turkish and English, light and dark theme

## Tech stack

| | |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, React Router, react-i18next, Leaflet + OpenStreetMap |
| **Backend** | .NET 8, ASP.NET Core Web API, Entity Framework Core, JWT, BCrypt |
| **Database** | PostgreSQL |
| **Tests** | Vitest + Testing Library, xUnit |
| **Running it** | Docker Compose, nginx |

## Quick start

Requirements: [Docker](https://www.docker.com/).

```
cp .env.example .env
```

Set `JWT_SECRET` in `.env` to a random Base64 value (`.env.example` shows how to
generate one), then start everything:

```
docker compose up --build
```

| | |
|---|---|
| Web app | http://localhost:5173 |
| API + Swagger UI | http://localhost:8080/swagger |
| PostgreSQL | `localhost:5433` |

Stop it with `docker compose down`. The database is kept in a Docker volume.

## Repository layout

```
backend/              ASP.NET Core API, tests and Postman collection
frontend/             React web app
docker-compose.yml    database + API + web app
docs/                 images for this README
```

For development without Docker, API endpoints and design notes, see
[backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md).

## Status

Done: accounts, profiles, approximate locations, stay requests (API), and the
web app's start page, login, sign-up, about page, profile creation and editing
(with a location picker), dashboard and search (result cards next to a map).

Next: member profiles with stay requests, then live chat. The full list is in
[`docs/CHECKLIST.md`](docs/CHECKLIST.md).
