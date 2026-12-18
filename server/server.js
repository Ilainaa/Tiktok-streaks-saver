"use strict";
const config = require("./config");
const { connectDB } = require("./db");
const app = require("./app");
const { startInternalTimer } = require("./services/scheduler");

async function main() {
  await connectDB();
  // Always-on hosting: internal timer. Serverless (Vercel): no timer —
  // use GET /tick from an external cron instead. Safe to run both — runs
  // are de-duplicated by sentCount/lastNotifiedAt.
  if (!process.env.VERCEL) {
    startInternalTimer(30 * 1000);
  } else {
    console.log("[server] VERCEL detected — internal timer disabled, use GET /tick");
  }
  app.listen(config.port, () => {
    console.log(`${config.appName} listening on http://localhost:${config.port}`);
  });
}

// Only listen when run directly (`npm start`). Importing this module (or
// server/app via api/index.js) on Vercel must export the app without
// binding a port or starting timers.
if (require.main === module) {
  main().catch((err) => {
    console.error("[server] Failed to start:", err.message);
    process.exit(1);
  });
}

module.exports = app;
