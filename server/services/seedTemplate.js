"use strict";
const MessageTemplate = require("../models/MessageTemplate");

const DEFAULT_TEMPLATE = {
  name: "Default template",
  body: "Hi! Just sending our daily streak 🔥"
};

/**
 * Guarantee every user has at least one real, editable template.
 * Creates the seeded default template only when the user has none —
 * safe to call on every guest/Google login and templates fetch.
 */
async function ensureDefaultTemplate(userId) {
  if (!userId) return null;
  const existing = await MessageTemplate.findOne({ owner: userId }).select("_id").lean();
  if (existing) return null;
  return MessageTemplate.create({ owner: userId, ...DEFAULT_TEMPLATE, isDefault: true });
}

module.exports = { DEFAULT_TEMPLATE, ensureDefaultTemplate };
