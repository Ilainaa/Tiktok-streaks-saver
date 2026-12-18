"use strict";
const express = require("express");
const config = require("../config");
const Friend = require("../models/Friend");
const MessageTemplate = require("../models/MessageTemplate");
const ReminderRun = require("../models/ReminderRun");
const { requireAuth } = require("../middleware/auth");
const { runDueReminders } = require("../services/scheduler");
const { getLocalParts } = require("../utils/helpers");

const router = express.Router();

async function resolveTemplate(ownerId, friend) {
  let t = null;
  if (friend.messageTemplate) t = await MessageTemplate.findOne({ _id: friend.messageTemplate, owner: ownerId });
  if (!t) t = await MessageTemplate.findOne({ owner: ownerId, isDefault: true });
  if (!t) t = await MessageTemplate.findOne({ owner: ownerId }).sort({ createdAt: 1 });
  return t;
}

// GET /api/reminders/by-friend/:friendId/today — payload for the action page
router.get("/by-friend/:friendId/today", requireAuth, async (req, res, next) => {
  try {
    const friend = await Friend.findOne({ _id: req.params.friendId, owner: req.user._id }).lean();
    if (!friend) return res.status(404).json({ error: "Friend not found." });
    const template = await resolveTemplate(req.user._id, friend);
    const dateKey = getLocalParts(new Date(), req.user.timezone || "Asia/Bangkok").dateKey;
    const run = await ReminderRun.findOne({ owner: req.user._id, friend: friend._id, dateKey }).lean();
    res.json({
      friend: {
        id: String(friend._id),
        tiktokUsername: friend.tiktokUsername,
        notificationsEnabled: friend.notificationsEnabled
      },
      message: template?.body || `Hi @${friend.tiktokUsername}! Sending our daily TikTok streak.`,
      templateName: template?.name || null,
      tiktokUrl: `https://www.tiktok.com/@${friend.tiktokUsername}`,
      completed: Boolean(run?.completedAt),
      sentCount: run?.sentCount || 0,
      snoozedUntil: run?.snoozedUntil || null
    });
  } catch (err) { next(err); }
});

async function getOrCreateRun(user, friendId) {
  const friend = await Friend.findOne({ _id: friendId, owner: user._id });
  if (!friend) return { error: 404 };
  const dateKey = getLocalParts(new Date(), user.timezone || "Asia/Bangkok").dateKey;
  let run = await ReminderRun.findOne({ owner: user._id, friend: friend._id, dateKey });
  if (!run) run = await ReminderRun.create({ owner: user._id, friend: friend._id, dateKey });
  return { friend, run };
}

// POST /api/reminders/by-friend/:friendId/complete — "Sent" button
router.post("/by-friend/:friendId/complete", requireAuth, async (req, res, next) => {
  try {
    const { friend, run, error } = await getOrCreateRun(req.user, req.params.friendId);
    if (error) return res.status(404).json({ error: "Friend not found." });
    run.completedAt = new Date();
    run.snoozedUntil = null;
    await run.save();
    res.json({ ok: true, friendId: String(friend._id), completedAt: run.completedAt });
  } catch (err) { next(err); }
});

// POST /api/reminders/by-friend/:friendId/snooze { minutes? }
router.post("/by-friend/:friendId/snooze", requireAuth, async (req, res, next) => {
  try {
    const { friend, run, error } = await getOrCreateRun(req.user, req.params.friendId);
    if (error) return res.status(404).json({ error: "Friend not found." });
    const minutes = Math.min(1440, Math.max(1, Math.round(Number(req.body?.minutes) || req.user.snoozeMinutes || 10)));
    run.snoozedUntil = new Date(Date.now() + minutes * 60 * 1000);
    await run.save();
    res.json({ ok: true, friendId: String(friend._id), snoozedUntil: run.snoozedUntil });
  } catch (err) { next(err); }
});

// Tick handler (mounted at both /tick and /api/tick)
async function tickHandler(req, res, next) {
  try {
    if (config.cronSecret) {
      const provided = req.query.secret || req.headers["x-cron-secret"];
      if (provided !== config.cronSecret) return res.status(401).json({ error: "Invalid or missing cron secret." });
    }
    const summary = await runDueReminders(new Date());
    res.json({ ok: true, at: new Date().toISOString(), ...summary });
  } catch (err) { next(err); }
}

module.exports = router;
module.exports.tickHandler = tickHandler;
