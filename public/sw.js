"use strict";
// v1.0.5: bumped so devices fetch the new tiktok-icon.png icons + onboarding UI.
const CACHE = "tiktok-streaks-saver-v12";
const CORE = ["/", "/index.html", "/styles.css", "/app.js", "/tiktok-icon.png", "/icon-180.png", "/icon-192.png", "/icon-512.png", "/favicon.ico", "/favicon-32.png", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.pathname.startsWith("/api/")) return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy));
        return res;
      })
      .catch(() => caches.match(event.request).then((hit) => hit || caches.match("/index.html")))
  );
});

self.addEventListener("push", (event) => {
  let payload = { title: "TikTok streak reminder", body: "Tap to open your streak reminder." };
  try { if (event.data) payload = { ...payload, ...event.data.json() }; } catch { /* text fallback below */ }
  const body = event.data && !payload.body
    ? event.data.text()
    : payload.body;
  event.waitUntil(
    self.registration.showNotification(payload.title || "TikTok streak reminder", {
      body,
      icon: payload.icon || "/icon-192.png",
      badge: payload.badge || "/icon-192.png",
      tag: payload.tag || "streak-reminder",
      data: { url: payload.url || "/", friendId: payload.friendId || null },
      actions: payload.friendId ? [{ action: "open-action", title: "Open reminder" }] : []
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(target).catch(() => {});
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
