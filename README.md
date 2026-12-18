# Tiktok Streaks saver

A guest-first Progressive Web App that reminds you to send your daily TikTok
streak messages — without ever touching TikTok's API, passwords, or cookies.
You copy the message yourself; the app only reminds you.

## v1.0.5

- **New-user onboarding gate** (`tss_onboarding_v105_done` in localStorage):
  Step 1 explains adding the app to the Home Screen (iOS Safari Share →
  Add to Home Screen; Android Chrome ⋮ → Add to Home screen / Install app),
  Step 2 requires enabling push notifications. The modal is non-dismissible
  until notifications are on (denied/dismissed permission shows browser-setting
  recovery instructions + Retry; unsupported/failing desktop browsers get a
  warning + Continue fallback). The Reminders notifications button defaults
  to the prominent ON/prompted state, reflecting the real permission/subscription.
- **"Sent today" button** on the Reminders page marks all of today's streaks
  sent via the existing per-friend complete route, flips to a checked state,
  and resets at local midnight.
- **Icons**: `public/tiktok-icon.png` (transparent TikTok logo) composited
  centered onto solid pink `#EC4899` — regenerate with
  `python3 scripts/generate-icons.py`. Service-worker cache bumped to v12.

## Proposed / implemented project structure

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
│   │   └── pushService.js     VAPID setup + send to a user's devices
│   └── utils/helpers.js       username/invite parsing, timezone helpers
├── public/                    PWA frontend (vanilla JS, no build step)
│   ├── index.html             landing · profile · friends · messages · action views
│   ├── app.js                 guest session, Google Identity Services, all pages
│   ├── styles.css
│   ├── sw.js                  service worker (cache + push + notification click)
│   ├── tiktok-icon.png        source icon artwork (TikTok logo, transparent)
│   ├── icon-180/192/512.png   pink-background app icons (scripts/generate-icons.py)
│   └── favicon.ico / favicon-32.png
├── uploads/profiles/          uploaded profile pictures (gitignored)
├── .env.example               every env var explained
└── package.json
```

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

**MessageTemplate** — `owner`, `name`, `body`, `isDefault` (one per owner).

**ReminderRun** — `owner` + `friend` + `dateKey` (local date in the owner's
timezone, unique), `sentCount`, `lastNotifiedAt`, `snoozedUntil`,
`completedAt`. The scheduler notifies until `completedAt` is set,
`snoozedUntil` passes, or `sentCount` reaches `maxRepeats`; "Sent" sets
`completedAt` and stops repeats for that day.

**PushSubscription** — `owner`, `endpoint` (unique), `keys{p256dh,auth}`.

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

## Scheduling: always-on AND serverless

- Always-on host: `server.js` runs `runDueReminders()` every 30s.
- Serverless/free-tier: point an external cron at **`GET /tick`**
  (optionally `?secret=$CRON_SECRET`). Both paths call the same function and
  are de-duplicated by `ReminderRun.sentCount`/`lastNotifiedAt`.

## Run locally

```bash
npm install
cp .env.example .env   # no MongoDB locally? leave MONGODB_URI empty in dev
                       # and an in-memory MongoDB is used (ephemeral data)
npm start              # http://localhost:3000
```

Generate stable VAPID keys once for production push:
`npx web-push generate-vapid-keys` → put them in `.env`.
For Google login, create a Web OAuth client in Google Cloud, put its client
ID in `GOOGLE_CLIENT_ID`, and add your origin in the client settings.

For production use a MongoDB Atlas `MONGODB_URI` and a long random `JWT_SECRET`.

## Privacy notes

No TikTok Developer API, no TikTok passwords or cookies, and no domain
verification are involved. The only external account is the optional Google
sign-in used purely to sync *your app profile* across devices.
