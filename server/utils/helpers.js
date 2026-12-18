"use strict";
const crypto = require("crypto");

/** Strip "@", URLs, spaces → bare lower-cased TikTok handle. Returns "" if unusable. */
function normalizeUsername(input) {
  if (!input) return "";
  let s = String(input).trim().toLowerCase();
  const urlMatch = s.match(/@([a-z0-9._]+)/);
  if (s.includes("tiktok.") && urlMatch) s = urlMatch[1];
  s = s.replace(/^@/, "").split(/[^a-z0-9._]/)[0] || "";
  return s.slice(0, 40);
}

/** Parse bulk pasted text (lines / commas / spaces) into unique handles. */
function parseBulkUsernames(text) {
  if (!text) return [];
  const found = new Set();
  const source = Array.isArray(text) ? text.join("\n") : String(text);
  for (const token of source.split(/[\s,;]+/)) {
    const u = normalizeUsername(token);
    if (u) found.add(u);
  }
  return [...found];
}

function isValidTimezone(tz) {
  if (!tz || typeof tz !== "string") return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function randomInviteCode() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no confusing 0/O/1/L
  let code = "";
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < 8; i++) code += alphabet[bytes[i] % alphabet.length];
  return code;
}

function slugify(value, fallback) {
  const s = String(value || "")
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9._]/g, "")
    .slice(0, 40);
  return s || fallback;
}

/** Local date/time parts of `date` in an IANA timezone. */
function getLocalParts(date, timezone) {
  const tz = isValidTimezone(timezone) ? timezone : "Asia/Bangkok";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value || "";
  const year = get("year"), month = get("month"), day = get("day");
  const hour = Number(get("hour")) % 24, minute = Number(get("minute"));
  return {
    dateKey: `${year}-${month}-${day}`,
    minutesOfDay: hour * 60 + minute,
    hour,
    minute
  };
}

function parseTimeToMinutes(hhmm) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Extract an invite code from a raw code, a share link, or pasted text. */
function extractInviteCode(input) {
  if (!input) return "";
  const s = String(input).trim().toUpperCase();
  const fromQuery = s.match(/[?&]INVITE=([A-Z0-9]{4,12})/);
  if (fromQuery) return fromQuery[1];
  const bare = s.match(/^[A-Z0-9]{4,12}$/);
  return bare ? bare[0] : "";
}

module.exports = {
  normalizeUsername,
  parseBulkUsernames,
  isValidTimezone,
  randomInviteCode,
  slugify,
  getLocalParts,
  parseTimeToMinutes,
  extractInviteCode
};
