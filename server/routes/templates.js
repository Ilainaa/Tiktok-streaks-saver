"use strict";
const express = require("express");
const MessageTemplate = require("../models/MessageTemplate");
const Friend = require("../models/Friend");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    const templates = await MessageTemplate.find({ owner: req.user._id }).sort({ createdAt: 1 }).lean();
    res.json({ templates: templates.map(toSafe) });
  } catch (err) { next(err); }
});

router.post("/", async (req, res, next) => {
  try {
    const name = String(req.body?.name || "").trim().slice(0, 80);
    const body = String(req.body?.body || "").trim().slice(0, 2000);
    if (!name || !body) return res.status(400).json({ error: "Give the template a name and a message." });
    const isFirst = !(await MessageTemplate.exists({ owner: req.user._id }));
    if (req.body?.isDefault) {
      await MessageTemplate.updateMany({ owner: req.user._id }, { isDefault: false });
    }
    const template = await MessageTemplate.create({
      owner: req.user._id, name, body, isDefault: Boolean(req.body?.isDefault) || isFirst
    });
    res.status(201).json({ template: template.toJSONSafe() });
  } catch (err) { next(err); }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const template = await MessageTemplate.findOne({ _id: req.params.id, owner: req.user._id });
    if (!template) return res.status(404).json({ error: "Template not found." });
    if (typeof req.body?.name === "string" && req.body.name.trim()) template.name = req.body.name.trim().slice(0, 80);
    if (typeof req.body?.body === "string" && req.body.body.trim()) template.body = req.body.body.trim().slice(0, 2000);
    if (typeof req.body?.isDefault === "boolean" && req.body.isDefault) {
      await MessageTemplate.updateMany({ owner: req.user._id, _id: { $ne: template._id } }, { isDefault: false });
      template.isDefault = true;
    }
    await template.save();
    res.json({ template: template.toJSONSafe() });
  } catch (err) { next(err); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const template = await MessageTemplate.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!template) return res.status(404).json({ error: "Template not found." });
    await Friend.updateMany(
      { owner: req.user._id, messageTemplate: template._id },
      { $set: { messageTemplate: null } }
    );
    res.json({ ok: true });
  } catch (err) { next(err); }
});

function toSafe(t) {
  return { id: String(t._id), name: t.name, body: t.body, isDefault: Boolean(t.isDefault), createdAt: t.createdAt, updatedAt: t.updatedAt };
}

module.exports = router;
