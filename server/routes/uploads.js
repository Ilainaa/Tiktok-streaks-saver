"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const express = require("express");
const multer = require("multer");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

let uploadDir = path.join(__dirname, "..", "..", "uploads", "profiles");
try {
  fs.mkdirSync(uploadDir, { recursive: true });
} catch {
  // Serverless filesystems (e.g. Vercel) are read-only outside /tmp.
  uploadDir = path.join(os.tmpdir(), "tss-uploads", "profiles");
  fs.mkdirSync(uploadDir, { recursive: true });
}
router.uploadDir = uploadDir;

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase() || ".jpg";
      cb(null, `${req.user._id}-${Date.now()}${ext}`);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\//.test(file.mimetype || "")) cb(null, true);
    else cb(new Error("Please upload an image file."));
  }
});

// POST /api/me/profile-picture (multipart field: "picture")
router.post("/me/profile-picture", requireAuth, (req, res, next) => {
  upload.single("picture")(req, res, async (err) => {
    try {
      if (err) return res.status(400).json({ error: err.message });
      if (!req.file) return res.status(400).json({ error: "No image uploaded." });
      const u = req.user;
      // Remove previous custom upload (never touch the Google picture file-less URL)
      if (u.customProfilePictureUrl?.startsWith("/uploads/")) {
        fs.unlink(path.join(__dirname, "..", "..", u.customProfilePictureUrl), () => {});
      }
      u.customProfilePictureUrl = `/uploads/profiles/${path.basename(req.file.filename)}`;
      u.profilePictureSource = "custom";
      await u.save();
      res.json({ user: u.toPublicJSON() });
    } catch (e) { next(e); }
  });
});

module.exports = router;
