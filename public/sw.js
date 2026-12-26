const CACHE_NAME = "fraud-checker-shell-v2";
const APP_SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
];

const OFFLINE_API_BODY = JSON.stringify({
  offline: true,
  error:
    "You are offline. Website checks, AI explanations, screenshot extraction, and email breach lookups need internet. On-device checks (Message, App, Call, UPI/QR, and Privacy Shield local tools) still work.",
});

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Never cache API calls (GET or POST); return honest offline JSON if network fails.
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(req).catch(
        () =>
          new Response(OFFLINE_API_BODY, {
            status: 503,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          }),
      ),
    );
    return;
  }

  if (req.method !== "GET" || url.pathname.startsWith("/_next/webpack-hmr")) return;

  // Network-first for HTML/shell/static assets with cache fallback for offline/repeat loads.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (req.mode === "navigate") {
          const shell = await caches.match("/");
          if (shell) return shell;
        }
        return new Response("Offline — please reconnect to load this resource.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }),
  );
});
