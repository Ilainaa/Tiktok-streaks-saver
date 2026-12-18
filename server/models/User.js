"use strict";
const mongoose = require("mongoose");

/**
 * User — created first as a *guest* tied to a device id generated in the
 * browser (localStorage). If browser data is cleared, the guest account
 * is effectively lost and a new one is created on the next visit.
 * Google login links googleId onto the guest record (or switches to the
 * existing Google account). TikTok credentials are NEVER stored.
 *
 * Profile fields are kept in layers so Google can fill name/picture
 * without destroying the user's custom ones:
 *   custom*   — typed/uploaded by the user by hand
 *   google*   — synced from Google on login
 *   *Source   — which layer is currently effective ("revert" flips it back)
 * The manually entered tiktokUsername is never touched by Google sync.
 */
const userSchema = new mongoose.Schema(
  {
    guestId: { type: String, unique: true, sparse: true, index: true },
    googleId: { type: String, unique: true, sparse: true, index: true },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },

    customDisplayName: { type: String, default: "", trim: true, maxlength: 80 },
    googleDisplayName: { type: String, default: "", trim: true, maxlength: 80 },
    displayNameSource: { type: String, enum: ["custom", "google"], default: "custom" },

    customProfilePictureUrl: { type: String, default: "" },
    googleProfilePictureUrl: { type: String, default: "" },
    profilePictureSource: { type: String, enum: ["custom", "google"], default: "custom" },

    // Manual TikTok handle, stored without the leading "@", lower-cased.
    tiktokUsername: { type: String, default: "", lowercase: true, trim: true, maxlength: 40 },

    inviteCode: { type: String, unique: true, sparse: true, uppercase: true, index: true },

    // Reminder settings (per user, in their own timezone)
    timezone: { type: String, default: "Asia/Bangkok" },
    reminderTime: { type: String, default: "23:00", match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    repeatIntervalMinutes: { type: Number, default: 2, min: 1, max: 1440 },
    maxRepeats: { type: Number, default: 15, min: 1, max: 500 },
    snoozeMinutes: { type: Number, default: 10, min: 1, max: 1440 }
  },
  { timestamps: true }
);

function pick(source, custom, google) {
  if (source === "google" && google) return google;
  return custom || google || "";
}

/** Currently effective (custom-or-Google) display name + avatar URL. */
userSchema.methods.getEffectiveProfile = function () {
  return {
    displayName: pick(this.displayNameSource, this.customDisplayName, this.googleDisplayName) || "",
    avatarUrl:
      pick(this.profilePictureSource, this.customProfilePictureUrl, this.googleProfilePictureUrl) || ""
  };
};

userSchema.methods.toPublicJSON = function () {
  const u = this;
  return {
    id: String(u._id),
    displayName: pick(u.displayNameSource, u.customDisplayName, u.googleDisplayName) || "Guest",
    customDisplayName: u.customDisplayName || "",
    googleDisplayName: u.googleDisplayName || "",
    displayNameSource: u.displayNameSource,
    profilePictureUrl:
      pick(u.profilePictureSource, u.customProfilePictureUrl, u.googleProfilePictureUrl) || "",
    customProfilePictureUrl: u.customProfilePictureUrl || "",
    googleProfilePictureUrl: u.googleProfilePictureUrl || "",
    profilePictureSource: u.profilePictureSource,
    tiktokUsername: u.tiktokUsername || "",
    inviteCode: u.inviteCode || "",
    email: u.email || "",
    hasGoogle: Boolean(u.googleId),
    timezone: u.timezone,
    reminderTime: u.reminderTime,
    repeatIntervalMinutes: u.repeatIntervalMinutes,
    maxRepeats: u.maxRepeats,
    snoozeMinutes: u.snoozeMinutes,
    createdAt: u.createdAt
  };
};

module.exports = mongoose.model("User", userSchema);
