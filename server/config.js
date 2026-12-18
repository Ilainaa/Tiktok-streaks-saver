"use strict";
require("dotenv").config();
const appConfig = require("../config/app.config");

function warnIfMissing(name, value) {
  if (!value) console.warn(`[config] ${name} is not set (see .env.example)`);
  return value || "";
}

module.exports = {
  // Public branding — single source of truth is config/app.config.js
  appVersion: appConfig.version || "1.0.5",
  appName: appConfig.name,
  appTagline: appConfig.tagline,
  appDescription: appConfig.description,
  appSteps: appConfig.steps,
  themeColor: appConfig.themeColor,
  backgroundColor: appConfig.backgroundColor,
  icons: appConfig.icons,

  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",
  isVercel: Boolean(process.env.VERCEL),
  mongoUri: process.env.MONGODB_URI || "",
  jwtSecret: warnIfMissing("JWT_SECRET", process.env.JWT_SECRET) || "dev-only-secret-change-in-production",
  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  cronSecret: process.env.CRON_SECRET || "",
  appOrigin: (process.env.APP_URL || process.env.BASE_URL || process.env.APP_ORIGIN || "").replace(/\/+$/, ""),

  // Filled in at startup by services/pushService (generated in dev if absent)
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || "",
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || "",
  vapidSubject: process.env.VAPID_SUBJECT || "mailto:admin@example.com"
};
