"use strict";
const jwt = require("jsonwebtoken");
const config = require("../config");
const User = require("../models/User");

function signToken(user) {
  return jwt.sign(
    { sub: String(user._id), guestId: user.guestId || null, googleId: user.googleId || null },
    config.jwtSecret,
    { expiresIn: "365d" }
  );
}

/** Optional auth: populates req.user when a valid token is present, never rejects. */
async function optionalAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (token) {
      const payload = jwt.verify(token, config.jwtSecret);
      req.authPayload = payload;
      req.user = await User.findById(payload.sub);
    }
  } catch {
    req.user = null;
  }
  next();
}

/** Required auth: 401 unless a valid token for an existing user is present. */
async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Login required. Tap Start to create a guest account." });
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: "Account no longer exists. Please start again." });
    req.authPayload = payload;
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: "Session expired. Please start again." });
  }
}

module.exports = { signToken, optionalAuth, requireAuth };
