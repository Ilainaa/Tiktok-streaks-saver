"use strict";
const config = require("../config");
const User = require("../models/User");
const Friend = require("../models/Friend");
const MessageTemplate = require("../models/MessageTemplate");
const ReminderRun = require("../models/ReminderRun");
const pushService = require("./pushService");
const { getLocalParts, parseTimeToMinutes } = require("../utils/helpers");

let running = false;

async function resolveMessage(userId, friend) {
  let template = null;
  if (friend.messageTemplate) template = await MessageTemplate.findOne({ _id: friend.messageTemplate, owner: userId });
  if (!template) template = await MessageTemplate.findOne({ owner: userId, isDefault: true });
  if (!template) template = await MessageTemplate.findOne({ owner: userId }).sort({ createdAt: 1 });
  if (template?.body) return template.body;
  return `Hi @${friend.tiktokUsername}! Sending our daily TikTok streak.`;
}

/**
 * One scheduler pass. Used identically by the internal timer (always-on
 * hosting) and by GET /tick (external cron on serverless/free tiers).
 * Idempotent-ish: per-friend daily runs track sentCount/lastNotifiedAt.
 */
async function runDueReminders(now = new Date()) {
  if (running) return { skipped: "already-running", sent: 0 };
  running = true;
  const summary = { checkedSchedules: 0, sent: 0, delivered: 0, skippedCompleted: 0, skippedSnoozed: 0, skippedMaxed: 0 };
  try {
    const users = await User.find({}).lean();
    for (const user of users) {
      const local = getLocalParts(now, user.timezone || "Asia/Bangkok");
      const reminderMinutes = parseTimeToMinutes(user.reminderTime || "23:00");
      if (reminderMinutes === null || local.minutesOfDay < reminderMinutes) continue;
      summary.checkedSchedules++;

      const friends = await Friend.find({ owner: user._id, notificationsEnabled: true }).lean();
      for (const friend of friends) {
        let run = await ReminderRun.findOne({ owner: user._id, friend: friend._id, dateKey: local.dateKey });
        if (!run) {
          run = await ReminderRun.create({ owner: user._id, friend: friend._id, dateKey: local.dateKey });
        }
        if (run.completedAt) { summary.skippedCompleted++; continue; }
        if (run.snoozedUntil && run.snoozedUntil > now) { summary.skippedSnoozed++; continue; }
        if (run.sentCount >= (user.maxRepeats ?? 15)) { summary.skippedMaxed++; continue; }
        const intervalMs = Math.max(1, user.repeatIntervalMinutes || 2) * 60 * 1000;
        if (run.lastNotifiedAt && now - run.lastNotifiedAt < intervalMs) continue;

        const body = await resolveMessage(user._id, friend);
        const actionPath = `/#/action/${friend._id}`;
        const payload = {
          title: `${config.appName}: say hi to @${friend.tiktokUsername}`,
          body: `${body}\nTap to copy the message and open TikTok.`,
          icon: "/icons/icon.svg",
          badge: "/icons/icon.svg",
          url: actionPath,
          friendId: String(friend._id),
          tag: `streak-${friend._id}-${local.dateKey}`
        };
        const delivered = await pushService.sendToUser(user._id, payload);
        run.sentCount += 1;
        run.lastNotifiedAt = now;
        run.snoozedUntil = null;
        await run.save();

        summary.sent++;
        summary.delivered += delivered;
      }
    }
    return summary;
  } finally {
    running = false;
  }
}

function startInternalTimer(intervalMs = 30 * 1000) {
  if (process.env.VERCEL) {
    console.log("[scheduler] VERCEL detected — internal timer disabled (use GET /tick via external cron)");
    return null;
  }
  const timer = setInterval(() => {
    runDueReminders().catch((err) => console.error("[scheduler]", err));
  }, intervalMs);
  timer.unref?.();
  console.log(`[scheduler] Internal timer every ${Math.round(intervalMs / 1000)}s (also: GET /tick for external cron)`);
  return timer;
}

module.exports = { runDueReminders, startInternalTimer };
