"use strict";
const mongoose = require("mongoose");
const config = require("./config");

async function connectDB() {
  mongoose.set("strictQuery", true);
  if (config.mongoUri) {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
    console.log("[db] Connected to MongoDB");
    return;
  }
  if (config.isProduction) {
    throw new Error("MONGODB_URI is required in production (see .env.example).");
  }
  // Local-dev fallback so the app runs without a locally installed MongoDB.
  // Data is ephemeral in this mode — set MONGODB_URI for anything permanent.
  console.warn("[db] MONGODB_URI not set — using in-memory MongoDB for development only.");
  const { MongoMemoryServer } = require("mongodb-memory-server");
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri("tiktok-streaks-saver"));
  console.log("[db] In-memory MongoDB ready");
}

module.exports = { connectDB };
