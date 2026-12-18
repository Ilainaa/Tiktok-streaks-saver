"use strict";
const express = require("express");
const config = require("../config");
const PushSubscription = require("../models/PushSubscription");
const { requireAuth } = require("../middleware/auth");
const pushService = require("../services/pushService");

const router = express.Router();

router.get("/vapid-public-key", (req, res) => {
  res.json({ publicKey: config.vapidPublicKey || "" });
});

router.post("/subscribe", requireAuth, async (req, res, next) => {
  try {
    const sub = req.body?.subscription || req.body;
    const endpoint = sub?.endpoint;
    const p256dh = sub?.keys?.p256dh;
    const auth = sub?.keys?.auth;
    if (!endpoint || !p256dh || !auth) return res.status(400).json({ error: "Invalid push subscription." });
    await PushSubscription.findOneAndUpdate(
      { endpoint },
      { owner: req.user._id, endpoint, keys: { p256dh, auth }, userAgent: String(req.body?.userAgent || req.headers["user-agent"] || "").slice(0, 300) },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    res.status(201).json({ ok: true });
  } catch (err) { next(err); }
});

router.post("/unsubscribe", requireAuth, async (req, res, next) => {
  try {
    const endpoint = String(req.body?.endpoint || "");
    if (endpoint) await PushSubscription.deleteOne({ endpoint, owner: req.user._id });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post("/test", requireAuth, async (req, res, next) => {
  try {
    const delivered = await pushService.sendToUser(req.user._id, {
      title: config.appName,
      body: "Test push — reminders are working.",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      url: "/",
      tag: `test-${Date.now()}`
    });
    res.json({ ok: true, delivered });
  } catch (err) { next(err); }
});

module.exports = router;
