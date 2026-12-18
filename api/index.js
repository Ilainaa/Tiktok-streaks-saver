"use strict";
/**
 * Vercel serverless entry point.
 *
 * vercel.json rewrites /api/* and /tick to this file. The Express app is
 * exported as-is: no app.listen() and no setInterval timer are started
 * here (server/server.js handles those for local/always-on hosting).
 * MongoDB connects lazily and is cached across warm invocations by the
 * middleware in server/app.js + server/db.js.
 */
const app = require("../server/app");

module.exports = app;
