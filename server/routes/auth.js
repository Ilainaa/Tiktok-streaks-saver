"use strict";
const express = require("express");
const QRCode = require("qrcode");
const { OAuth2Client } = require("google-auth-library");
const config = require("../config");
const User = require("../models/User");
const { signToken, optionalAuth, requireAuth } = require("../middleware/auth");
const { randomInviteCode, isValidTimezone, normalizeUsername } = require("../utils/helpers");
const { ensureDefaultTemplate } = require("../services/seedTemplate");

const router = express.Router();

function originFromRequest(req) {
  const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "")
    .split(",")[0].trim() || (config.isVercel ? "https" : "http");
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "")
    .split(",")[0].trim();
  return host ? `${proto}://${host}` : "";
}

/**
 * Public origin for invite links/QR codes, in priority order:
 *  1. a browser-supplied origin (?origin=window.location.origin) that
 *     matches this request's derived origin or the configured canonical
 *     origin — so the QR code encodes exactly the link the page shows;
 *  2. APP_URL / BASE_URL / APP_ORIGIN env override (canonical domain);
 *  3. origin derived from x-forwarded-proto + host headers (Vercel);
 *  4. localhost only as a last resort when there is no Host header at all.
 * Never hard-code a localhost origin ahead of these on a deployment.
 */
function publicOrigin(req, requestedOrigin) {
  const derived = originFromRequest(req);
  if (requestedOrigin) {
    try {
      const u = new URL(requestedOrigin);
      const allowed = [derived, config.appOrigin].filter(Boolean);
      if ((u.protocol === "http:" || u.protocol === "https:") && allowed.includes(u.origin)) {
        return u.origin;
      }
    } catch { /* fall through to env/derived */ }
  }
  return config.appOrigin || derived || "http://localhost:3000";
}

async function ensureInviteCode(user) {
  if (!user.inviteCode) {
    for (let i = 0; i < 6 && !user.inviteCode; i++) {
      const code = randomInviteCode();
      const taken = await User.exists({ inviteCode: code });
      if (!taken) user.inviteCode = code;
    }
    if (user.inviteCode) await user.save();
  }
  return user.inviteCode;
}

// POST /api/auth/guest { guestId, timezone? } — "Start" button.
// Creates (or reuses) the device-tied guest account. No password involved.
// (Mounted at /api in app.js, so paths here carry the full suffix.)
router.post("/auth/guest", async (req, res, next) => {
  try {
    const guestId = String(req.body?.guestId || "").trim();
    if (!guestId) return res.status(400).json({ error: "Missing guestId (generate one in the browser and store it in localStorage)." });
    let user = await User.findOne({ guestId });
    if (!user) {
      user = await User.create({
        guestId,
        timezone: isValidTimezone(req.body?.timezone) ? req.body.timezone : "Asia/Bangkok"
      });
    }
    await ensureInviteCode(user);
    await ensureDefaultTemplate(user._id);
    res.json({ token: signToken(user), user: user.toPublicJSON() });
  } catch (err) { next(err); }
});

// POST /api/auth/google { credential } — credential is a Google Identity
// Services ID token. Send the current guest token (Authorization: Bearer …)
// to link the guest account; without one we just find/create by Google id.
router.post("/auth/google", optionalAuth, async (req, res, next) => {
  try {
    if (!config.googleClientId) {
      return res.status(503).json({ error: "Google login is not configured on the server. Set GOOGLE_CLIENT_ID (see .env.example)." });
    }
    const credential = String(req.body?.credential || "").trim();
    if (!credential) return res.status(400).json({ error: "Missing Google credential." });

    const client = new OAuth2Client(config.googleClientId);
    let profile;
    try {
      const ticket = await client.verifyIdToken({ idToken: credential, audience: config.googleClientId });
      profile = ticket.getPayload();
    } catch {
      return res.status(401).json({ error: "Invalid Google credential." });
    }
    if (!profile?.sub) return res.status(401).json({ error: "Google profile missing subject." });

    const guestUser = req.user && !req.user.googleId ? req.user : null;
    let user = await User.findOne({ googleId: profile.sub });
    if (!user && profile.email) user = await User.findOne({ email: profile.email.toLowerCase() });

    let linked = false;
    if (!user && guestUser) {
      // First Google login for this guest: link, don't create a blank account.
      user = guestUser;
      linked = true;
    }
    if (!user) user = new User({ guestId: guestUser?.guestId });

    // Update ONLY name/picture from Google. tiktokUsername is never touched.
    // Previous custom values stay in custom* so the user can revert.
    user.googleId = profile.sub;
    if (profile.email) user.email = profile.email.toLowerCase();
    user.googleDisplayName = profile.name || user.googleDisplayName || "";
    user.googleProfilePictureUrl = profile.picture || user.googleProfilePictureUrl || "";
    user.displayNameSource = "google";
    user.profilePictureSource = "google";
    if (isValidTimezone(req.body?.timezone) && (!user.timezone || user.timezone === "UTC" || user.timezone === "Asia/Bangkok")) {
      user.timezone = req.body.timezone;
    }
    await user.save();
    await ensureInviteCode(user);
    await ensureDefaultTemplate(user._id);
    res.json({ token: signToken(user), user: user.toPublicJSON(), linked });
  } catch (err) { next(err); }
});

// GET /api/me
router.get("/me", requireAuth, (req, res) => res.json({ user: req.user.toPublicJSON() }));

// PATCH /api/me — profile + reminder settings. Name/picture edits are
// "custom" edits; reverting to Google layers is handled by /me/revert-profile.
router.patch("/me", requireAuth, async (req, res, next) => {
  try {
    const u = req.user;
    const b = req.body || {};
    if (typeof b.displayName === "string") {
      u.customDisplayName = b.displayName.trim().slice(0, 80);
      u.displayNameSource = "custom";
    }
    if (typeof b.tiktokUsername === "string") {
      u.tiktokUsername = normalizeUsername(b.tiktokUsername);
    }
    if (typeof b.timezone === "string" && isValidTimezone(b.timezone)) u.timezone = b.timezone;
    if (typeof b.reminderTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.reminderTime)) u.reminderTime = b.reminderTime;
    if (Number.isFinite(Number(b.repeatIntervalMinutes)) && b.repeatIntervalMinutes !== undefined) {
      u.repeatIntervalMinutes = Math.min(1440, Math.max(1, Math.round(Number(b.repeatIntervalMinutes))));
    }
    if (Number.isFinite(Number(b.maxRepeats)) && b.maxRepeats !== undefined) {
      u.maxRepeats = Math.min(500, Math.max(1, Math.round(Number(b.maxRepeats))));
    }
    if (Number.isFinite(Number(b.snoozeMinutes)) && b.snoozeMinutes !== undefined) {
      u.snoozeMinutes = Math.min(1440, Math.max(1, Math.round(Number(b.snoozeMinutes))));
    }
    await u.save();
    res.json({ user: u.toPublicJSON() });
  } catch (err) { next(err); }
});

// POST /api/me/revert-profile { field: "name" | "picture" | "both", target?: "custom" | "google" }
// Without `target` the legacy behaviour is preserved (switch to the Google
// layer); with `target` the effective layer is set explicitly so the UI can
// toggle freely between the custom and Google name/picture.
router.post("/me/revert-profile", requireAuth, async (req, res, next) => {
  try {
    const field = String(req.body?.field || "both");
    const target = ["custom", "google"].includes(req.body?.target) ? req.body.target : null;
    const u = req.user;
    if (field === "name" || field === "both") {
      u.displayNameSource = target || (u.googleDisplayName ? "google" : "custom");
    }
    if (field === "picture" || field === "both") {
      u.profilePictureSource = target || (u.googleProfilePictureUrl ? "google" : "custom");
    }
    await u.save();
    res.json({ user: u.toPublicJSON() });
  } catch (err) { next(err); }
});

// GET /api/me/invite — personal code + shareable link + QR data URL
router.get("/me/invite", requireAuth, async (req, res, next) => {
  try {
    const code = await ensureInviteCode(req.user);
    const link = `${publicOrigin(req, String(req.query.origin || ""))}/?invite=${code}`;
    const qrDataUrl = await QRCode.toDataURL(link, { width: 320, margin: 2 });
    res.json({ inviteCode: code, inviteLink: link, qrDataUrl });
  } catch (err) { next(err); }
});

module.exports = router;
