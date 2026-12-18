"use strict";
const mongoose = require("mongoose");

const friendSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // Manual handle the owner typed (works for friends not using the app).
    tiktokUsername: { type: String, required: true, lowercase: true, trim: true, maxlength: 40 },
    // Set when the friend is also an app user (invite link/code or handle match).
    linkedUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    source: { type: String, enum: ["invite", "manual", "bulk"], default: "manual" },
    notificationsEnabled: { type: Boolean, default: true },
    messageTemplate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MessageTemplate",
      default: null
    }
  },
  { timestamps: true }
);

friendSchema.index({ owner: 1, tiktokUsername: 1 }, { unique: true });

friendSchema.methods.toJSONSafe = function () {
  return {
    id: String(this._id),
    tiktokUsername: this.tiktokUsername,
    linkedUser: this.linkedUser ? String(this.linkedUser) : null,
    source: this.source,
    notificationsEnabled: this.notificationsEnabled,
    messageTemplate: this.messageTemplate ? String(this.messageTemplate) : null,
    createdAt: this.createdAt
  };
};

module.exports = mongoose.model("Friend", friendSchema);
