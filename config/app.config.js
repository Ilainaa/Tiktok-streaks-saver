"use strict";
/**
 * CENTRALIZED APP CONFIG — the single place to rename / rebrand the app.
 * Everything else (server manifest, API, landing page <title>/heading)
 * reads the app name from here via server/config.js -> GET /api/config.
 * Change `name` here and the whole app follows. Do not hard-code the
 * app name anywhere else.
 */
module.exports = {
  version: "1.0.5",
  name: "Tiktok Streaks saver",
  tagline: "Never lose a TikTok streak again.",
  description:
    "A friendly reminder app for your daily TikTok streaks. Add your friends, pick a message for each of them, and get a nudge at your chosen time until you press Sent. No TikTok login, no password, no cookies — you just copy the message into TikTok yourself.",
  steps: [
    { title: "Set up profile", text: "Add your display name, TikTok @username and a picture." },
    { title: "Add friends", text: "By invite code or link, one @username, or paste many at once." },
    { title: "Set reminder times", text: "Pick a daily time, message templates, and repeat interval." }
  ],
  localeContent: {
    defaultTimezoneNote: "Reminders respect your local timezone."
  },
  themeColor: "#EC4899",
  backgroundColor: "#FFF5F7",
  // PWA / Add-to-Home-Screen icons — public/tiktok-icon.png (TikTok logo artwork)
  // composited centered onto solid pink #EC4899 (see scripts/generate-icons.py).
  // iOS uses /icon-180.png (see index.html apple-touch-icon).
  icons: [
    { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
  ]
};
