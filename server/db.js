"use strict";
const mongoose = require("mongoose");
const config = require("./config");

// Cache the connection (and any in-memory server) on globalThis so warm
// serverless invocations — and module reloads — reuse one connection
// instead of opening a new MongoDB connection per request.
const cache = globalThis.__tssMongo || (globalThis.__tssMongo = { promise: null, conn: null, mongod: null });

async function connectDB() {
  mongoose.set("strictQuery", true);
  if (cache.conn && mongoose.connection.readyState === 1) return cache.conn;
  if (cache.promise) return cache.promise;

  cache.promise = (async () => {
    if (config.mongoUri) {
      await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
      console.log("[db] Connected to MongoDB");
    } else if (config.isVercel || config.isProduction) {
      // No in-memory MongoDB on serverless: a real MONGODB_URI is required.
      throw new Error("MONGODB_URI is required on Vercel/production (set it in the project env vars).");
    } else {
      // Local-dev fallback so the app runs without a locally installed MongoDB.
      // Data is ephemeral in this mode — set MONGODB_URI for anything permanent.
      console.warn("[db] MONGODB_URI not set — using in-memory MongoDB for development only.");
      const { MongoMemoryServer } = require("mongodb-memory-server");
      cache.mongod = await MongoMemoryServer.create();
      await mongoose.connect(cache.mongod.getUri("tiktok-streaks-saver"));
      console.log("[db] In-memory MongoDB ready");
    }
    cache.conn = mongoose.connection;
    return cache.conn;
  })().catch((err) => {
    cache.promise = null; // allow the next invocation to retry
    throw err;
  });

  return cache.promise;
}

module.exports = { connectDB };
