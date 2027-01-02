// publish_pages.py replaces this version with a hash of the published files.
const VERSION = "4633dc0916d3d9f3";
const ROOT = new URL("./", self.location.href);
const PREFIX = "jp-trainer-shell:" + ROOT.pathname + ":";
const CACHE = PREFIX + VERSION;
const ASSETS = [
  "index.html", "manifest.json", "icon.svg", "icon-192.png", "icon-512.png",
  "styles/theme.css", "styles/app.css",
  "js/app.js", "js/storage.js", "js/study.js", "js/grammar.js", "js/curriculum.js", "js/shadowing.js", "js/diagnostics.js", "js/contractions.js", "js/feedback.js", "js/sessions.js", "js/pitch.js", "js/recorder.js", "js/vocab.js", "js/keigo.js", "js/counters.js", "js/adverbs.js", "js/sfx.js", "js/custom-items.js", "js/qrcode.js",
  "js/conjugator.js", "js/romaji.js", "js/srs.js", "js/tts.js", "js/cloud-sync.js",
  "js/cloud-panel.js", "js/sync-merge.js", "js/idb-storage.js", "js/vendor/nayuki-qrcode.js",
  "js/modes/assembly.js", "js/modes/conjugation.js", "js/modes/dialogue.js", "js/modes/particles.js", "js/modes/passage.js", "js/modes/jlpt_star.js", "js/modes/listening.js",
  "data/n5.json", "data/n4.json", "data/n3.json", "data/n2.json", "data/dialogues.json", "data/verbs_adjectives.json",
  "data/step3_seed.json", "data/grammar.json", "data/passages.json", "data/vocab_lookup.json",
];
const SHELL = new URL("index.html", ROOT).href;
const URLs = new Set(ASSETS.map((path) => new URL(path, ROOT).href));

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll([...URLs].map((url) => new Request(url, { cache: "reload" })))));
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== ROOT.origin) return;
  const shell = event.request.mode === "navigate" && [ROOT.pathname, new URL(SHELL).pathname].includes(url.pathname);
  if (!shell && !URLs.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(shell ? SHELL : event.request) || fetch(event.request);
  })());
});
