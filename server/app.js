"use strict";
const os = require("os");
const path = require("path");
const express = require("express");
const cors = require("cors");
const config = require("./config");
const { connectDB } = require("./db");
const pushService = require("./services/pushService");
const { tickHandler } = require("./routes/reminders");

pushService.ensureVapid();

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Lazy, cached DB connection: on serverless (Vercel) there is no startup
// hook, so connect on first API/tick request and reuse across invocations.
// Static files, /api/config, /healthz and the manifest don't need MongoDB.
app.use(async (req, res, next) => {
  if (!req.path.startsWith("/api/") && req.path !== "/tick") return next();
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

const publicDir = path.join(__dirname, "..", "public");
const uploadsDir = path.join(__dirname, "..", "uploads");
app.use("/uploads", express.static(uploadsDir, { maxAge: "7d" }));
app.use("/uploads", express.static(path.join(os.tmpdir(), "tss-uploads"), { maxAge: "7d" }));

// Public config for the frontend — app name comes from config/app.config.js
app.get("/api/config", (req, res) => {
  res.json({
    appName: config.appName,
    tagline: config.appTagline,
    description: config.appDescription,
    steps: config.appSteps,
    themeColor: config.themeColor,
    googleClientId: config.googleClientId || null,
    vapidPublicKey: config.vapidPublicKey || null
  });
});

// PWA manifest generated from the centralized config (single source of truth)
app.get("/manifest.webmanifest", (req, res) => {
  res.type("application/manifest+json").json({
    name: config.appName,
    short_name: config.appName,
    description: config.appDescription,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: config.backgroundColor,
    theme_color: config.themeColor,
    icons: [
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" }
    ]
  });
});

// External-cron entry point for serverless / free-tier hosts (no always-on timer needed)
app.get("/tick", tickHandler);
app.get("/api/tick", tickHandler);
app.get("/healthz", (req, res) => res.json({ ok: true, app: config.appName }));

app.use("/api", require("./routes/auth"));
app.use("/api", require("./routes/uploads"));
app.use("/api/friends", require("./routes/friends"));
app.use("/api/templates", require("./routes/templates"));
app.use("/api/push", require("./routes/push"));
app.use("/api/reminders", require("./routes/reminders"));

// Static frontend (SPA) — service worker must be served from the root scope
app.use(express.static(publicDir, {
  setHeaders(res, filePath) {
    if (filePath.endsWith("sw.js")) res.setHeader("Service-Worker-Allowed", "/");
    if (filePath.endsWith("index.html")) res.setHeader("Cache-Control", "no-cache");
  }
}));
app.use((req, res, next) => {
  if (req.path.startsWith("/api/") || req.path === "/tick") return next();
  res.sendFile(path.join(publicDir, "index.html"));
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error("[server]", err);
  if (res.headersSent) return;
  const status = err.name === "ValidationError" ? 400 : err.status || 500;
  res.status(status).json({ error: status === 500 ? "Something went wrong. Please try again." : err.message });
});

module.exports = app;
