"use strict";
const config = require("./config");
const { connectDB } = require("./db");
const app = require("./app");
const { startInternalTimer } = require("./services/scheduler");

async function main() {
  await connectDB();
  // Always-on hosting: internal timer. Serverless/free-tier: rely on GET /tick.
  // Safe to run both — runs are de-duplicated by sentCount/lastNotifiedAt.
  startInternalTimer(30 * 1000);
  app.listen(config.port, () => {
    console.log(`${config.appName} listening on http://localhost:${config.port}`);
  });
}

main().catch((err) => {
  console.error("[server] Failed to start:", err.message);
  process.exit(1);
});
