# Tiktok Streaks saver — v1.0.5

A friendly **Progressive Web App (PWA)** that reminds you to send your daily
TikTok streak messages — without ever touching TikTok's API, passwords, or
cookies. You copy the message yourself; the app only reminds you.

## Project overview

**No TikTok login, no password, no cookies.** Instead:

1. Add the friends you exchange streaks with (by `@username`, invite code/link,
   or QR code).
2. Pick a message template for yourself or for each friend.
3. At your chosen reminder time you get a push notification — even when the
   app is closed — saying it's time to send today's streaks.
4. Tap the notification, copy the message, paste it into TikTok yourself,
   then tap **"Sent today"** (ส่งไฟเสร็จแล้ว) to stop reminders for the rest of
   the day. It resets automatically at midnight.

## Features (up to v1.0.5)

- **Guest instant start + optional Google OAuth login** — starts instantly with
  a guest account on the device (no password, no TikTok login). Linking Google
  syncs the same account (friends, templates, settings) across devices. Only
  the Google display name/picture are synced; your manually entered TikTok
  `@username` is never overwritten, and custom name/picture can be restored
  anytime.
- **Friends management** — add friends via a single `@username`, bulk paste,
  invite code, invite link, or QR code (with optional "add them back"
  reciprocity). Each friend shows their `displayName` plus picture, with an
  initial-letter fallback avatar, a notification on/off switch, and a
  per-friend message-template assignment.
- **Reminders & templates** — every account is auto-seeded with an editable
  **"Default template"** (protected: it can't be deleted while it's the only
  template or the default), plus unlimited custom templates. Reminder time,
  repeat interval (default every 2 minutes), max repeats per day (default 15),
  snooze duration, and IANA timezone are configurable. The Reminders page has
  a prominent **"Sent today ✓"** button that immediately stops repeat
  notifications for all of today's streaks and resets at local midnight.
- **Cross-platform Web Push notifications** — works on Android Chrome and
  iOS Safari (via Add to Home Screen, iOS 16.4+). Includes instant loading
  feedback, an ON/OFF toggle on the Reminders page, a **"Send test push"**
  button, a copy-message action page, and snooze.
- **New-user onboarding (v1.0.5)** — a two-step, non-dismissible guide shown
  once to new users (`tss_onboarding_v105_done` in `localStorage`):
  Step 1 explains how to add the app to the Home Screen on iOS and Android;
  Step 2 requires enabling notifications to continue (blocked permissions show
  browser-settings recovery instructions + Retry; unsupported browsers get a
  clear warning + Continue fallback).
- **Bilingual UI** — full English (`EN`) and Thai (`ไทย`) interface, persisted
  in `localStorage` (`tss_lang`).
- **Clean light theme & icons** — pink & white theme. All app icons are
  generated from `public/tiktok-icon.png` composited centered onto solid pink
  `#EC4899`, covering the favicon (`.ico`/`.png`), `apple-touch-icon`, header/
  landing logo, and PWA manifest icons.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Vanilla HTML5, CSS3, JavaScript (ES6+) — no build step. PWA via Web App Manifest (`/manifest.webmanifest`) + Service Worker (`public/sw.js`, cache `tiktok-streaks-saver-v12`), `localStorage` persistence. |
| Backend | Node.js + Express.js, adapted for **Vercel Serverless Functions** via `api/index.js` + `vercel.json` (rewrites `/api/*`, `/tick`, `/manifest.webmanifest` to the exported Express app; lazy, cached DB connect per invocation). |
| Database | MongoDB Atlas with Mongoose; the connection is cached on `globalThis` and reused across warm serverless invocations (`server/db.js`). Locally, an in-memory MongoDB is used when no `MONGODB_URI` is set. |
| Auth & security | Google OAuth via Google Identity Services (browser) verified server-side with `google-auth-library`, JWT session tokens for guest/Google sessions, and `CRON_SECRET` protection on the `/tick` endpoint. |
| Notifications & scheduling | Web Push API using `web-push` with VAPID keys. On Vercel, an external cron (**cron-job.org**, every 1 minute) hits `GET /tick`; on always-on/local hosting `server.js` runs the same scheduler every 30s internally. Repeat sends are de-duplicated per friend per day by `ReminderRun`. |
| Utilities | Python + Pillow (`scripts/generate-icons.py`) to composite `tiktok-icon.png` onto solid pink and export PNG/ICO app icons. QR codes via `qrcode`, profile uploads via `multer`. |
| Hosting | Vercel (serverless), with MongoDB Atlas as the database. |

## Quick setup & environment variables

Copy `.env.example` to `.env` for local runs, or set these in
Vercel → Project → Settings → Environment Variables for production:

| Variable | Required | Notes |
|---|---|---|
| `MONGODB_URI` | Yes (production) | MongoDB Atlas connection string. Required on Vercel/production; locally you may omit it to use the ephemeral in-memory MongoDB. |
| `JWT_SECRET` | Yes | Long random secret used to sign guest/Google session tokens. |
| `GOOGLE_CLIENT_ID` | For Google login | OAuth 2.0 Web client ID from Google Cloud Console (`https://console.cloud.google.com/apis/credentials`). Also add your live origin (e.g. `https://<your-app>.vercel.app`) as an authorized JavaScript origin. Without it, everything still works as a guest. |
| `VAPID_PUBLIC_KEY` | Yes (for push) | Web Push VAPID keys — generate once with `npx web-push generate-vapid-keys`. They must stay **stable** in production or existing device subscriptions break. |
| `VAPID_PRIVATE_KEY` | Yes (for push) | See above. Never rotate casually. |
| `VAPID_SUBJECT` | Yes (for push) | Contact URI/email for the VAPID keypair, e.g. `mailto:admin@example.com`. |
| `CRON_SECRET` | Recommended | Shared secret protecting `GET /tick`. When set, callers must send `?secret=<value>` or the `x-cron-secret` header. |
| `APP_ORIGIN` | Yes (production) | Set to your live Vercel URL, e.g. `https://<your-app>.vercel.app` (no trailing slash needed), so invite links and QR codes point at the correct public origin. `APP_URL` / `BASE_URL` are accepted as aliases. If unset, the origin is derived from the incoming request. |

### Run locally

```bash
npm install
cp .env.example .env   # no MongoDB locally? leave MONGODB_URI empty in dev
                       # and an in-memory MongoDB is used (ephemeral data)
npm start              # http://localhost:3000
```

Generate stable VAPID keys once for production push:
`npx web-push generate-vapid-keys` → put them in `.env` / Vercel env vars.

### Deployment notes (Vercel)

1. **Import the repo in Vercel** — no build command or framework preset needed;
   `vercel.json` rewrites API/tick/manifest requests to the serverless entry
   point (`api/index.js`, `maxDuration: 30`). Static frontend files in
   `public/` are served directly, and `/sw.js` keeps root scope.
2. **Set all environment variables above** in the Vercel project (especially
   `MONGODB_URI`, `JWT_SECRET`, the VAPID keys, `CRON_SECRET`, and
   `APP_ORIGIN=https://<your-app>.vercel.app`).
3. **MongoDB Atlas → Network Access:** Vercel serverless functions run from
   dynamic egress IPs, so add `0.0.0.0/0` to the Atlas IP access list or
   function invocations will be rejected. (This is the standard Atlas +
   serverless trade-off: the connection is still authenticated by username/
   password in `MONGODB_URI`, so keep that string secret.)
4. **Google OAuth (optional):** create a Web OAuth client in Google Cloud,
   put its client ID in `GOOGLE_CLIENT_ID`, and add your Vercel origin under
   "Authorized JavaScript origins".
5. **Scheduling via cron-job.org:** on Vercel there is no always-on timer, so
   create a free cron job at
   [cron-job.org](https://cron-job.org) with:
   - URL: `https://<your-app>.vercel.app/tick?secret=<your CRON_SECRET>`
   - Interval: **every 1 minute**

   The scheduler is idempotent — each friend/day has one `ReminderRun`, and
   repeats are gated by `sentCount`/`lastNotifiedAt`/`completedAt` — so a
   1-minute external tick is safe and the same code path serves local hosting
   (internal 30s timer in `server/server.js`).

## How auth / linking works

1. **Start** → browser generates `guestId` (localStorage) → `POST /api/auth/guest`
   creates/reuses that account and returns a JWT stored on the device.
   Clearing browser data loses the guest (by design).
2. **Login with Google** (Google Identity Services ID token →
   `POST /api/auth/google`, verified server-side with the configured client id):
   - Google account already exists → session switches to that account.
   - New Google account + guest session present → Google is *linked* onto the
     guest record, preserving friends/templates/settings.
   - Only `googleDisplayName`/`googleProfilePictureUrl` are updated and made
     effective; previous custom values remain and can be restored with
     "Use my custom name/picture again". `tiktokUsername` is never touched.

## MongoDB schemas (summary)

**User** — `guestId` (device UUID from `localStorage`, unique/sparse),
`googleId` + `email` (unique/sparse), layered name/picture
(`custom*`, `google*`, `*Source` ∈ custom|google so Google never destroys a
custom profile and reverting is one flag flip), `tiktokUsername`
(manually entered, **never** written by Google sync), `inviteCode`
(unique, 8 chars, unambiguous alphabet), reminder settings:
`timezone` (IANA, default `Asia/Bangkok`), `reminderTime` (`HH:MM`, default
`23:00`), `repeatIntervalMinutes` (default 2), `maxRepeats` (default 15),
`snoozeMinutes` (default 10).

**Friend** — `owner`, `tiktokUsername` (unique per owner), `linkedUser?`
(when that handle belongs to an app user), `source` ∈ invite|manual|bulk,
`notificationsEnabled`, `messageTemplate?` (per-friend assignment).

**MessageTemplate** — `owner`, `name`, `body`, `isDefault` (one per owner;
a seeded editable "Default template" is guaranteed for every account).

**ReminderRun** — `owner` + `friend` + `dateKey` (local date in the owner's
timezone, unique), `sentCount`, `lastNotifiedAt`, `snoozedUntil`,
`completedAt`. The scheduler notifies until `completedAt` is set,
`snoozedUntil` passes, or `sentCount` reaches `maxRepeats`; "Sent" (including
the Reminders-page **"Sent today ✓"** button) sets `completedAt` and stops
repeats for that day.

**PushSubscription** — `owner`, `endpoint` (unique), `keys{p256dh,auth}`.

## Project structure

```
Tiktok streaks saver/
├── config/
│   └── app.config.js          ← SINGLE centralized config. Change the app
│                                name ("Tiktok Streaks saver"), tagline,
│                                description, steps, theme colors HERE only.
├── server/
│   ├── server.js              entry point (DB connect + internal timer + listen)
│   ├── app.js                 Express app (serves API, manifest, frontend)
│   ├── config.js              env secrets, importing config/app.config.js
│   ├── db.js                  Mongoose connect (Atlas URI, or in-memory in local dev)
│   ├── middleware/auth.js     JWT issue/verify (guest + Google sessions)
│   ├── models/
│   │   ├── User.js            guest/Google layers, invite code, reminder settings
│   │   ├── Friend.js          per-owner friend, toggle, assigned template
│   │   ├── MessageTemplate.js reusable messages, one default per user
│   │   ├── ReminderRun.js     one row per owner+friend+local date (repeat logic)
│   │   └── PushSubscription.js Web Push endpoints per user/device
│   ├── routes/
│   │   ├── auth.js            POST /guest, POST /google, GET/PATCH /me, invite+QR
│   │   ├── uploads.js         profile picture upload (multer)
│   │   ├── friends.js         list, manual add, bulk add, add-by-invite (+addBack)
│   │   ├── templates.js       template CRUD + default
│   │   ├── push.js            subscribe/unsubscribe/test
│   │   └── reminders.js       action-page data, complete ("Sent"), snooze, /tick
│   ├── services/
│   │   ├── scheduler.js       runDueReminders() — ALSO the GET /tick handler
│   │   ├── pushService.js     VAPID setup + send to a user's devices
│   │   └── seedTemplate.js    guarantees the seeded "Default template"
│   └── utils/helpers.js       username/invite parsing, timezone helpers
├── api/
│   └── index.js               Vercel serverless entry point (exports Express app)
├── scripts/
│   └── generate-icons.py      regenerates pink-background PNG/ICO icons
├── public/                    PWA frontend (vanilla JS, no build step)
│   ├── index.html             landing · profile · friends · messages · action views
│   ├── app.js                 guest session, Google Identity Services, all pages
│   ├── styles.css
│   ├── sw.js                  service worker (cache v12 + push + notification click)
│   ├── tiktok-icon.png        source icon artwork (TikTok logo, transparent)
│   ├── icon-180/192/512.png   pink-background app icons (scripts/generate-icons.py)
│   └── favicon.ico / favicon-32.png
├── vercel.json                rewrites /api/*, /tick, manifest → api/index.js
├── uploads/profiles/          uploaded profile pictures (gitignored)
├── .env.example               every env var explained
└── package.json
```

## Regenerating icons

`public/tiktok-icon.png` is the source artwork. To re-export all sizes
(180/192/512px PNGs, 32px favicon, multi-size `.ico`) composited centered on
solid pink `#EC4899`:

```bash
python3 scripts/generate-icons.py
```

After changing icons or frontend assets, bump the `CACHE` version in
`public/sw.js` so installed PWAs fetch the new files cleanly.

## Privacy notes

No TikTok Developer API, no TikTok passwords or cookies, and no domain
verification are involved. The only external account is the optional Google
sign-in used purely to sync *your app profile* across devices.
