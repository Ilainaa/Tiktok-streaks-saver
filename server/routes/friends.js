"use strict";
const express = require("express");
const Friend = require("../models/Friend");
const User = require("../models/User");
const { requireAuth } = require("../middleware/auth");
const { normalizeUsername, parseBulkUsernames, extractInviteCode, slugify } = require("../utils/helpers");

const router = express.Router();
router.use(requireAuth);

async function findLinkedUser(tiktokUsername) {
  if (!tiktokUsername) return null;
  return User.findOne({ tiktokUsername }).select("_id").lean();
}

async function addFriend(owner, rawUsername, source) {
  const tiktokUsername = normalizeUsername(rawUsername);
  if (!tiktokUsername) return { error: "Enter a TikTok @username." };
  const existing = await Friend.findOne({ owner: owner._id, tiktokUsername });
  if (existing) return { friend: existing, duplicate: true };
  const linked = await findLinkedUser(tiktokUsername);
  const friend = await Friend.create({
    owner: owner._id,
    tiktokUsername,
    linkedUser: linked?._id || null,
    source
  });
  return { friend };
}

router.get("/", async (req, res, next) => {
  try {
    const friends = await Friend.find({ owner: req.user._id }).sort({ createdAt: 1 }).lean();

    // Resolve app-user friends (by linkedUser ref, or by handle match for
    // manual adds predating that user's signup) to their current effective
    // display name + avatar (custom picture or Google picture).
    const linkedIds = [...new Set(friends.filter((f) => f.linkedUser).map((f) => String(f.linkedUser)))];
    const unlinkedNames = [...new Set(friends.filter((f) => !f.linkedUser).map((f) => f.tiktokUsername))];
    const byId = new Map();
    const byUsername = new Map();
    if (linkedIds.length || unlinkedNames.length) {
      const users = await User.find({
        $or: [{ _id: { $in: linkedIds } }, { tiktokUsername: { $in: unlinkedNames } }]
      }).select("tiktokUsername customDisplayName googleDisplayName displayNameSource customProfilePictureUrl googleProfilePictureUrl profilePictureSource");
      for (const u of users) {
        const eff = u.getEffectiveProfile();
        const entry = {
          id: String(u._id),
          displayName: eff.displayName || null,
          avatarUrl: eff.avatarUrl || ""
        };
        byId.set(entry.id, entry);
        if (u.tiktokUsername) byUsername.set(u.tiktokUsername, entry);
      }
    }

    res.json({
      friends: friends.map((f) => {
        const linked = (f.linkedUser && byId.get(String(f.linkedUser))) || byUsername.get(f.tiktokUsername) || null;
        const linkedUserId = linked ? linked.id : f.linkedUser ? String(f.linkedUser) : null;
        const avatarUrl = linked?.avatarUrl || "";
        return {
          id: String(f._id),
          tiktokUsername: f.tiktokUsername,
          linkedUser: linkedUserId,
          friendUserId: linkedUserId,
          displayName: linked?.displayName || null,
          avatarUrl,
          picture: avatarUrl,
          source: f.source,
          notificationsEnabled: f.notificationsEnabled,
          messageTemplate: f.messageTemplate ? String(f.messageTemplate) : null,
          createdAt: f.createdAt
        };
      })
    });
  } catch (err) { next(err); }
});

// POST /api/friends { tiktokUsername } — manual, for friends not using the app
router.post("/", async (req, res, next) => {
  try {
    const { friend, error, duplicate } = await addFriend(req.user, req.body?.tiktokUsername, "manual");
    if (error) return res.status(400).json({ error });
    res.status(201).json({ friend: friend.toJSONSafe(), duplicate: Boolean(duplicate) });
  } catch (err) { next(err); }
});

// POST /api/friends/bulk { text } or { usernames: [...] }
router.post("/bulk", async (req, res, next) => {
  try {
    const usernames = parseBulkUsernames(req.body?.text || req.body?.usernames || "");
    if (!usernames.length) return res.status(400).json({ error: "Paste at least one @username." });
    const added = [], duplicates = [];
    for (const u of usernames) {
      const { friend, duplicate } = await addFriend(req.user, u, "bulk");
      if (!friend || duplicate) duplicates.push(u);
      else added.push(friend.toJSONSafe());
    }
    res.status(201).json({ added, duplicates, total: usernames.length });
  } catch (err) { next(err); }
});

// POST /api/friends/by-invite { codeOrLink, addBack }
router.post("/by-invite", async (req, res, next) => {
  try {
    const code = extractInviteCode(req.body?.codeOrLink || req.body?.code || "");
    if (!code) return res.status(400).json({ error: "Enter an invite code or paste an invite link." });
    const inviter = await User.findOne({ inviteCode: code.toUpperCase() });
    if (!inviter) return res.status(404).json({ error: "No user found with that invite code." });
    if (String(inviter._id) === String(req.user._id)) return res.status(400).json({ error: "That is your own invite code." });

    const inviterName = inviter.tiktokUsername || slugify(inviter.customDisplayName || inviter.googleDisplayName, `user-${code.toLowerCase()}`);
    let mine = await Friend.findOne({ owner: req.user._id, tiktokUsername: inviterName });
    if (!mine) {
      mine = await Friend.create({
        owner: req.user._id,
        tiktokUsername: inviterName,
        linkedUser: inviter._id,
        source: "invite"
      });
    }

    let addedBack = false;
    if (req.body?.addBack) {
      const myName = req.user.tiktokUsername || slugify(req.user.customDisplayName || req.user.googleDisplayName, "friend");
      const theirs = await Friend.findOne({ owner: inviter._id, tiktokUsername: myName });
      if (!theirs) {
        await Friend.create({ owner: inviter._id, tiktokUsername: myName, linkedUser: req.user._id, source: "invite" });
        addedBack = true;
      }
    }
    res.status(201).json({ friend: mine.toJSONSafe(), addedBack });
  } catch (err) { next(err); }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const friend = await Friend.findOne({ _id: req.params.id, owner: req.user._id });
    if (!friend) return res.status(404).json({ error: "Friend not found." });
    if (typeof req.body?.notificationsEnabled === "boolean") friend.notificationsEnabled = req.body.notificationsEnabled;
    if ("messageTemplate" in (req.body || {})) {
      friend.messageTemplate = req.body.messageTemplate || null;
    }
    if (typeof req.body?.tiktokUsername === "string") {
      const u = normalizeUsername(req.body.tiktokUsername);
      if (!u) return res.status(400).json({ error: "Invalid @username." });
      friend.tiktokUsername = u;
    }
    await friend.save();
    res.json({ friend: friend.toJSONSafe() });
  } catch (err) { next(err); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const deleted = await Friend.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!deleted) return res.status(404).json({ error: "Friend not found." });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
