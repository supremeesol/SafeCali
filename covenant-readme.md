# SafeCali: Presenter Guide

A briefing for whoever is presenting SafeCali at the hackathon. Read this once end to end, rehearse the demo twice, and keep the "Hard questions" section open on your phone.

---

## 1. The one-sentence pitch

> **SafeCali gives Calabar early warning, confirmed reports, and clear steps to take. Anyone raises a signal in one slide; people within 15 km see it, confirm it, and know what to do, with one tap to 112.**

Pitch line: **"One signal. The whole city hears. In 2026, floods, landslides and fires cost lives in Calabar. SafeCali gives early warning, confirmed reports, and clear steps to take."** (Have a source ready for the 2026 claim.)

## 2. The problem (30 seconds)

- In an emergency, people in the same neighbourhood often have no way to warn each other quickly. The news travels by word of mouth, group chats, or not at all.
- Existing options are fragmented: a national number (112), scattered police and fire lines nobody remembers, and WhatsApp groups that bury the message.
- Safety information is hyperlocal. A robbery on one street, a flood on another road, a fire near a market: the people nearby need to know *now*, not after it is on the news.

**Say it like this:** "When something happens in Calabar, the people closest to it are the last to find out. SafeCali fixes that."

## 3. The solution

SafeCali is a mobile-first web app with three parts:

1. **Signals.** Pick what is happening (flood, landslide, fire, accident, medical, robbery, other), add a note and up to 3 photos, then **slide to send**.
2. **A live map.** Every active signal shows on a map with distance from you and a 5 km zone. Signals stay live for 6 hours or until the sender ends them.
3. **Your circle.** Friends you choose can share live location and message you with text, photos and voice notes.

And throughout: **tap-to-call 112** plus Calabar-specific numbers (police control room, fire service, FRSC, UCTH and General Hospital A&E).

## 4. Why it is designed this way

These are the decisions to point at when judges ask "why?".

| Decision | Reason |
|---|---|
| **Slide to send** instead of a confirm dialog | In a panic nobody reads dialogs. A slide is hard to trigger by accident and quick when you mean it. |
| **Location sharing is off by default** | Trust first. Users opt in, and turning it off wipes the stored position on the server. |
| **Only friends see your live location** | Signals are public by design; personal tracking is not. |
| **No map API key** (MapLibre + OpenFreeMap + OSM) | Zero cost and no billing risk. Anyone can run it. |
| **One serverless API file** | Runs on Vercel *and* Cloudflare Workers unchanged. Simple to deploy and audit. |
| **Neon Postgres** | Serverless, no infrastructure to manage, tables self-create on first request. |
| **6-hour expiry + Resolved state** | Stale alarms destroy trust. Old signals disappear, and the sender can close one. |
| **"No active alerts nearby", never "All clear"** | Nobody reporting does not mean it is safe. "All clear" only follows a Resolved incident. |
| **15 km radius** | Only people nearby can act, and it cuts spam. |
| **Confirmations (3 to show Confirmed)** | Stops rumours and false alarms; people trust what neighbours confirmed. |
| **Source and time on every signal** | People judge trust by who reported it and how old it is. |
| **Official badge via moderator page** | Answers "what if someone posts a fake alert?" and shows how an agency could use it. |
| **Rate limits** (3 signals / 10 min, 10 reports / hour) | Cheap protection against spam and abuse. |
| **Block and report built in** | Any social feature needs safety controls from day one. |

## 5. Live demo script (about 3 minutes)

**Setup before you go on stage**
- Two phones or two browser windows, **two accounts** already created and already friends (call them A and B).
- Location permission **already granted** on both, and both on HTTPS (the deployed URL, not a local IP).
- Phone A on the map screen, phone B on the map screen. Check Wi-Fi/data on both.
- Optional: one pre-taken photo ready to attach.

**Flow**

1. **Landing page (15 s).** Show the headline and the playable beacon. "This is what a visitor sees."
2. **Log in as A (10 s).** Land on the map. Point out the weather chip and your position.
3. **Raise a signal (40 s).** Open Alert, pick *Fire*, type a short note, attach a photo, **slide to send**. Say: "No confirm screen. One deliberate gesture."
4. **Switch to B (30 s).** The incoming banner appears with the signal type and distance (allow up to 15 seconds; the app polls). Open the card, show the source line, the "What to do now" steps, and tap **I can confirm**. Tap **I'm safe** to message A.
5. **Circle and chat (40 s).** Open Friends/Chats. Show A sharing live location, send a text and a voice note from B to A.
6. **Safety controls (20 s).** Show Block and Report in the chat menu. "Every social feature ships with a way to protect yourself."
7. **Emergency numbers (15 s).** Open the Calabar numbers list. "We never pretend to replace 112. We make it one tap away."
8. **Resolve the signal (10 s).** Mark it resolved from A; the status chip then reads "All clear".

**Timing tip:** alerts poll every 15 seconds. Narrate while you wait; do not stand in silence. Send the signal *first*, then talk about the problem while it propagates.

**Fallback if the network fails:** have a 60-second screen recording of the full flow on your laptop, and screenshots of the map, an incoming alert, and a chat.

## 6. Architecture in 60 seconds

```
Browser (Vite + vanilla JS)
   │  fetch /api/*  (Bearer token)
   ▼
One serverless handler  (Vercel or Cloudflare Workers)
   │
   ▼
Neon Postgres: users, friends, messages, alerts, blocks, reports, media
```

- **Frontend:** Vite, vanilla JS modules, hand-written CSS with design tokens. MapLibre GL for the map.
- **Auth:** username or email + password. Passwords hashed with scrypt. Login tokens are HMAC-signed and last 30 days.
- **Real-time:** short polling. Signals every 15 s, friends and messages every 6 s. Chosen for simplicity and to work on any host.
- **Location:** browser Geolocation API, posted at most every 15 s, only while sharing is on.
- **Media:** photos are compressed in the browser (max 1280 px, JPEG) before upload. Voice notes are recorded with the MediaRecorder API.
- **Third-party services (all keyless):** OpenFreeMap tiles, OSM Nominatim for street names, Open-Meteo for weather.

## 7. Numbers worth remembering

- **7** signal types
- **6 hours**: how long a signal stays live
- **3** photos per signal
- **140** characters per note
- **15 km**: who is told about a signal
- **3** confirmations to show Confirmed
- **3** signals per **10 minutes** per user (rate limit)
- **112**: Nigeria's national emergency number
- **7** Calabar / Cross River emergency contacts built in

## 8. Hard questions and honest answers

**"Doesn't this replace 112?"**
No, and the app says so. SafeCali does not dispatch responders. It alerts the people around you and puts 112 and local numbers one tap away. It complements official services.

**"What about false alarms or abuse?"**
Today: nearby residents confirm or dispute, signals show source and time, rate limiting (3 per 10 minutes), 6-hour expiry, a moderator who can badge, resolve or remove, and block/report on users. Next: trust scoring.

**"Is my location exposed?"**
Sharing is off by default. Only accepted friends see your live position, and turning it off clears it from the server. One honest caveat: when you raise a signal, its coordinates are visible to people within 15 km, because that is the point of the signal.

**"Will it work without internet or when the app is closed?"**
Not yet. Alerts arrive while the app is open (polling). Push notifications via a service worker are the first roadmap item.

**"Why polling instead of WebSockets?"**
Simplicity and portability: the same code runs on Vercel and Cloudflare with no persistent connections. Polling every 15 s is acceptable for city-scale awareness; we would move to push for production.

**"Where is the data stored and is it secure?"**
Neon Postgres. Passwords are scrypt-hashed, tokens are HMAC-signed, media access is checked per request (alert photos only while active, chat media only for the two participants).

**"How does it scale?"**
Serverless API plus serverless Postgres scales horizontally by default. The known bottleneck is photo storage in the database; we would move media to object storage.

**"Why Calabar?"**
Start where we can validate with real users: a mid-sized city with a strong community feel, tourism traffic, and a university population. The model is city-agnostic. Only the emergency numbers list and map centre are Calabar-specific.

## 9. Be upfront about limitations

Judges respect honesty. If asked, say:

- Updates are polling-based, not push, so alerts need the app open.
- Signals show exact coordinates to people within 15 km; moderation is a simple password page, not a full queue.
- Media is stored as base64 in Postgres (fine for a demo, not for production).
- No password reset yet; minimum password length is 6.

## 10. Roadmap (what you say you will build next)

1. Push notifications and a service worker (alerts when the app is closed).
2. Trust scoring for repeat reporters.
3. Verified responder accounts (fire service, police, community wardens) with their own logins instead of one moderator password.
4. Offline-friendly mode and SMS fallback for low-connectivity areas.
5. Object storage for media, and a moderation dashboard.
6. Expand to other Nigerian cities by swapping the emergency-numbers list and map centre.

## 11. Suggested presentation structure (5 minutes)

| Time | Section | Who/what |
|---|---|---|
| 0:00 | Hook: "Something happens on your street. Who finds out first?" | Speaker |
| 0:30 | Problem | Speaker |
| 1:00 | Live demo (script above) | Two devices |
| 3:30 | Why it is built this way (slide-to-send, privacy default, keyless stack) | Speaker |
| 4:15 | Roadmap and ask | Speaker |
| 4:45 | Close: "One signal. The whole city hears." | Speaker |

## 12. Run it yourself (for your own prep)

```bash
npm install
cp .env.example .env.local     # set DATABASE_URL, AUTH_SECRET and (optional) MOD_PASSWORD
npm run check
npm run dev                    # http://localhost:3000
```

Create two accounts, add each other as friends, and run the demo flow at least twice before presenting. Geolocation requires HTTPS or localhost, so demo on the deployed URL.

## 13. Pre-presentation checklist

- [ ] Two accounts exist and are friends
- [ ] Location permission granted on both devices
- [ ] Deployed URL loads on both devices; `DATABASE_URL` and `AUTH_SECRET` are set
- [ ] Browser notifications/vibration understood (vibration works on Android only)
- [ ] Photo ready to attach; microphone permission granted for the voice note
- [ ] Backup screen recording and screenshots saved offline
- [ ] You can explain slide-to-send, default-off location, and "not a replacement for 112" without notes

---

*One signal. The whole city hears.*
