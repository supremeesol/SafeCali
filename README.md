# SafeCali

**One signal. The whole city hears.**

SafeCali is a mobile-first safety and emergency web app for Calabar, Nigeria. Anyone can raise a signal (fire, accident, medical, robbery, assault, flood, feel unsafe, other) with a deliberate slide-to-send gesture, and everyone on the platform sees it on a live map. Alongside that, users keep a private circle of friends who can share live location and message each other with text, photos and voice notes.

> SafeCali does not replace emergency services. It sits next to them: every signal screen keeps one-tap access to **112** and the local Calabar emergency numbers.

---

## Features

**Signals**
- Eight signal types: fire, accident, medical, robbery, assault, flood, feel unsafe, other.
- Slide-to-send (no confirm dialog to fumble, hard to trigger by accident). Keyboard accessible with the arrow keys.
- Optional note (max 140 characters) and up to 3 photos, compressed on the device before upload.
- Signals are visible to everyone on SafeCali for **6 hours**, or until the sender stops them.
- Incoming signal banner and card with distance ("x km from you") and a 5 km zone drawn on the map.
- Rate limit: 3 signals per 10 minutes per user. Sending a new signal ends the sender's previous one.

**Live map**
- MapLibre GL with OpenFreeMap (OpenStreetMap data). No map key needed.
- Street names from OSM Nominatim reverse geocoding (cached and throttled to about 1 request/second).
- 7-day weather chip from Open-Meteo (no key).
- Friends who share location appear live; everyone else is invisible.

**Circle and messaging**
- Search users by username, send and accept friend requests.
- Chat with text, photos and voice notes (waveform player, tap to seek).
- Block and report (5 report reasons, rate limited to 10/hour).
- Profile photos.

**Safety defaults**
- Location sharing starts **off**. Turning it off clears the stored position on the server.
- Blocked users cannot find, add or message you.
- Alert photos are only served to the sender, or while the alert is active (within 6 hours).

**Emergency numbers**
- Built-in tap-to-call list: 112, Cross River Police Control Room, Police Complaint Response Unit, Cross River State Fire Service, FRSC (122), UCTH A&E, General Hospital Calabar A&E.

---

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Vite, vanilla JavaScript modules, hand-written CSS (design tokens in `src/styles/tokens.css`) |
| Map | `maplibre-gl` + OpenFreeMap |
| API | One serverless handler, `api/[...path].js` |
| Database | Neon Postgres via `@neondatabase/serverless` (tables are created on first request) |
| Auth | Username or email + password, scrypt hashing, HMAC-signed 30-day tokens |
| Hosting | Vercel (`vercel.json`) or Cloudflare Workers (`worker.js` + `wrangler.jsonc`) |

The same API file runs on both Vercel and Cloudflare Workers. `worker.js` adapts a Workers `Request` into the Node-style `req`/`res` the handler expects.

---

## Getting started

Requirements: Node 18+ and a Neon Postgres database.

```bash
npm install
cp .env.example .env.local     # fill in DATABASE_URL and AUTH_SECRET
npm run check                  # verifies the env vars
npm run dev                    # http://localhost:3000
```

`npm run dev` starts Vite and the API handler together on one port, so no Vercel CLI or login is needed.

Generate an `AUTH_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Neon Postgres connection string |
| `AUTH_SECRET` | yes | Long random string used to sign login tokens |
| `VITE_MAP_STYLE` | no | Override the basemap style URL (any MapLibre style JSON) |
| `PORT` | no | Local dev port (default 3000) |

### Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite + API on a single port |
| `npm run dev:vite` | Vite only |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run check` | Validate environment variables |

---

## Deploying

**Vercel**: import the repo, set `DATABASE_URL` and `AUTH_SECRET`, deploy. `vercel.json` builds with Vite and rewrites non-API routes to `index.html`.

**Cloudflare Workers**: `npm run build`, then `npx wrangler deploy`. Set the same two values as Worker secrets. `/api/*` runs the Worker first; everything else is served from `dist/` as a single-page app.

> Geolocation only works on HTTPS (or localhost). Both hosts provide HTTPS by default.

---

## Project structure

```
api/[...path].js      All API routes + schema setup
worker.js             Cloudflare Workers adapter
src/main.js           App state, auth, polling, location sharing
src/screens/          landing, auth, world (map), messages
src/lib/              slide button, voice notes, geo, emergency numbers, photos, avatars, icons
src/styles/           tokens + per-screen CSS
public/               icons, logo, fallback map
scripts/              dev server, env check
```

## API overview

All routes live under `/api/`. Everything except `register` and `login` requires `Authorization: Bearer <token>`.

| Route | Method | Purpose |
|---|---|---|
| `register`, `login` | POST | Create account / sign in (username or email) |
| `me` | GET | Current user |
| `users?q=` | GET | Username prefix search |
| `friends` | GET | Friends, incoming and outgoing requests |
| `friends-request`, `friends-respond` | POST | Send / accept / decline requests |
| `block`, `report` | POST | Safety controls |
| `messages` | GET, POST | Conversation with a friend (text, image, audio) |
| `media?id=` | GET | Authorised media fetch |
| `avatar` | POST | Set or remove profile photo |
| `location`, `location-off` | POST | Share / stop sharing live location |
| `alerts` | GET, POST | List active signals / raise one |
| `alerts-stop` | POST | End your signal |

---

## Known limitations

- Updates use polling (signals every 15 s, friends every 6 s), not push. Users only get alerts while the app is open.
- Signals are visible to all users with exact coordinates. There is no moderation queue for false alarms yet.
- Photos and voice notes are stored as base64 in Postgres. Fine at demo scale; use object storage for production.
- Passwords must be at least 6 characters and there is no password reset yet.

## License

Add a license of your choice before publishing.
