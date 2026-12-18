"use strict";
const mongoose = require("mongoose");

/**
 * One row per (owner, friend, local date). Drives the repeat logic:
 * the scheduler notifies until sentCount hits the user's maxRepeats,
 * the run is completed ("Sent"), or it is snoozed.
 */
const reminderRunSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    friend: { type: mongoose.Schema.Types.ObjectId, ref: "Friend", required: true, index: true },
    dateKey: { type: String, required: true }, // YYYY-MM-DD in owner's timezone
    sentCount: { type: Number, default: 0, min: 0 },
    lastNotifiedAt: { type: Date, default: null },
    snoozedUntil: { type: Date, default: null },
    completedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

reminderRunSchema.index({ owner: 1, friend: 1, dateKey: 1 }, { unique: true });

module.exports = mongoose.model("ReminderRun", reminderRunSchema);
