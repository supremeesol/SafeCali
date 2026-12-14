# SafeCali

**One signal. The whole city hears.**

SafeCali is a mobile-first safety and emergency web app for Calabar, Nigeria. Anyone can raise a signal (flood, landslide, fire, accident, medical, robbery, other) with a deliberate slide-to-send gesture. People within 15 km see it on a live map, confirm or dispute it, and get clear steps to take. Alongside that, users keep a private circle of friends who can share live location and message each other with text, photos and voice notes.

> SafeCali does not replace emergency services. It sits next to them: every signal screen keeps one-tap access to **112** and the local Calabar emergency numbers.

## Team

Designed and built by **Obase-Ottah Onem** and **Covenant Tandu**. Claude AI was used as a development tool.

### AI tools used

| Tool | What it was used for |
|---|---|
| Claude (Anthropic) | Fixing log in and password reset bugs, limiting log in attempts, removing filler text, redesigning the log in screen, light and dark mode, the Emergency contacts page, code organisation and documentation |

### Built during the hackathon sprint

Only work from the sprint is judged. These were added or changed on top of an existing version of SafeCali:

- Log in and password reset fixes, and a limit on failed log in attempts
- A redesigned log in / join screen and cleaner home page text
- Light mode by default, with a Light / Dark selector
- An Emergency contacts page with tap-to-call numbers
- A rounded bottom bar and a simpler Messages header

## The problem

When a flood, fire or landslide hits, the people closest to it need to know first. Warnings usually travel by word of mouth or busy group chats, and emergency numbers are scattered. SafeCali brings early warning, neighbour confirmation, safety steps and emergency contacts into one place.

## Try it in two minutes

1. Create an account and allow location access.
2. Tap **SOS**, choose what is happening and slide to send.
3. From a second account nearby, open the signal and tap **I can confirm**.
4. Add each other as friends in **Messages** and start a chat.
5. Tap your profile photo to switch Light / Dark or open **Emergency contacts**.

---

## Features

**Signals**
- Seven signal types, floods and landslides first: flood, landslide, fire, accident, medical, robbery, other. All are shown at once, no scrolling.
- Slide-to-send (no confirm dialog to fumble, hard to trigger by accident). Keyboard accessible with the arrow keys.
- Optional note (max 140 characters) and up to 3 photos, compressed on the device before upload.
- **15 km radius:** only people within 15 km are shown (and notified of) a signal. Without a position you only see your own.
- Signals stay for **6 hours**, or until the sender marks them **Resolved** (shown as Resolved for another hour, then removed).
- **Confirmations:** nearby residents tap "I can confirm" or "Not true". A signal shows **Confirmed** after 3 confirmations; 3 or more "not true" votes (and more than confirmations) mark it **Disputed**. You cannot vote on your own signal.
- **Source and time on every signal:** "Reported by a resident, 3 confirmations, 10 min ago".
- **What to do now:** short steps for flood, landslide and fire on every signal card.
- **Are you safe?** One tap tells the friends in your circle you are safe (arrives in their chat).
- **WhatsApp share** on every signal.
- **Official badge:** a trusted moderator can mark a signal Official at `/moderator.html` (password protected, set `MOD_PASSWORD`). The moderator can also resolve a signal or remove a false alarm.
- Incoming signal banner and card with distance ("x km from you").
- Rate limit: 3 signals per 10 minutes per user.

**Live map**
- MapLibre GL with OpenFreeMap (OpenStreetMap data). No map key needed.
- Street names from OSM Nominatim reverse geocoding (cached and throttled to about 1 request/second).
- Incident pins show type, time and number of confirmations.
- 7-day weather chip from Open-Meteo (no key). When heavy rain is forecast (25 mm+ or 8 mm/h+ in the next 48 hours, 50%+ chance) a flood and landslide warning banner appears, worded as a forecast, not a confirmed event.
- Status chip reads "No active alerts nearby". "All clear" only appears after an incident was marked Resolved.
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

**Appearance**
- The app opens in light mode, with a Light / Dark selector in the profile menu.

**Emergency numbers**
- A dedicated **Emergency contacts** page in the profile menu.
- Built-in tap-to-call list: 112, Cross River Police Control Room, Police Complaint Response Unit, Cross River State Fire Service, FRSC (122), UCTH A&E, General Hospital Calabar A&E.

---

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Vite, vanilla JavaScript modules, hand-written CSS (`src/styles.css`) |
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
| `RESEND_API_KEY` | no | Resend API key. Enables the welcome email and "Forgot password". Without it no email is sent and reset is disabled |
| `MAIL_FROM` | no | Sender, e.g. `SafeCali <hello@yourdomain.com>`. Needs a domain verified in Resend (the default `onboarding@resend.dev` only delivers to your own Resend email) |
| `APP_URL` | no | Public site URL used in email links (falls back to the request host) |
| `MOD_PASSWORD` | no | Password for `/moderator.html`. Without it the moderator page is disabled |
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
src/screens.js        Landing, auth, map and messages screens
src/lib/              slide button, voice notes, geo, emergency numbers, photos, avatars, icons
src/styles.css        All styling, including light mode
public/               icons, logo, fallback map
scripts/              dev server, env check
```

## API overview

All routes live under `/api/`. Everything except `register`, `login`, `forgot`, `reset` and `mod-login` requires `Authorization: Bearer <token>`.

| Route | Method | Purpose |
|---|---|---|
| `register`, `login` | POST | Create account (email required, welcome email sent) / sign in (username or email) |
| `forgot`, `reset` | POST | Email a one-time reset link (valid 1 hour) / set a new password with it |
| `me` | GET | Current user |
| `users?q=` | GET | Username prefix search |
| `friends` | GET | Friends, incoming and outgoing requests |
| `friends-request`, `friends-respond` | POST | Send / accept / decline requests |
| `block`, `report` | POST | Safety controls |
| `messages` | GET, POST | Conversation with a friend (text, image, audio) |
| `media?id=` | GET | Authorised media fetch |
| `avatar` | POST | Set or remove profile photo |
| `location`, `location-off` | POST | Share / stop sharing live location |
| `alerts` | GET, POST | List signals within 15 km (send `lat`, `lng`) / raise one |
| `alerts-resolve` | POST | Mark your signal Resolved |
| `alerts-vote` | POST | "I can confirm" / "Not true" (must be within 15 km) |
| `alerts-safe` | POST | Tell your friends you are safe |
| `mod-login`, `mod-alerts`, `mod-official`, `mod-resolve`, `mod-remove` | | Moderator tools (moderator token only) |

---

## Known limitations

- Updates use polling (signals every 15 s, friends every 6 s), not push. Users only get alerts while the app is open.
- Signals show exact coordinates to people within 15 km. False alarms are handled by confirmations, rate limits and the moderator page, not a full moderation queue.
- Photos and voice notes are stored as base64 in Postgres. Fine at demo scale; use object storage for production.
- The home and log in pages are dark only.
- Password reset needs a configured Resend account.

## Acknowledgements

Map data © OpenStreetMap contributors. Map tiles by OpenFreeMap, rendering by MapLibre, weather by Open-Meteo.

---

Made in Calabar, Nigeria by Obase-Ottah Onem and Covenant Tandu.
