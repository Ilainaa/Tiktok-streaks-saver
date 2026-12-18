"use strict";
const mongoose = require("mongoose");

const messageTemplateSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    isDefault: { type: Boolean, default: false }
  },
  { timestamps: true }
);

messageTemplateSchema.methods.toJSONSafe = function () {
  return {
    id: String(this._id),
    name: this.name,
    body: this.body,
    isDefault: Boolean(this.isDefault),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  };
};

module.exports = mongoose.model("MessageTemplate", messageTemplateSchema);
