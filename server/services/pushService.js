"use strict";
const webpush = require("web-push");
const config = require("../config");
const PushSubscription = require("../models/PushSubscription");

let configured = false;

function ensureVapid() {
  if (!config.vapidPublicKey || !config.vapidPrivateKey) {
    const keys = webpush.generateVAPIDKeys();
    config.vapidPublicKey = keys.publicKey;
    config.vapidPrivateKey = keys.privateKey;
    console.warn(
      "[push] VAPID keys not set — generated ephemeral keys for this run. " +
        "Set VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY in .env (see .env.example) or subscriptions will break on restart."
    );
  }
  webpush.setVapidDetails(config.vapidSubject, config.vapidPublicKey, config.vapidPrivateKey);
  configured = true;
  return { publicKey: config.vapidPublicKey };
}

/** Send one payload to every device subscription of a user. Returns delivered count. */
async function sendToUser(userId, payload) {
  if (!configured) ensureVapid();
  const subs = await PushSubscription.find({ owner: userId }).lean();
  let delivered = 0;
  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: sub.keys },
        JSON.stringify(payload)
      );
      delivered++;
    } catch (err) {
      // 404/410 = subscription is gone for good; clean it up.
      if (err.statusCode === 404 || err.statusCode === 410) {
        await PushSubscription.deleteOne({ _id: sub._id }).catch(() => {});
      } else {
        console.error("[push] send failed:", err.statusCode || err.message);
      }
    }
  }
  return delivered;
}

module.exports = { ensureVapid, sendToUser };
