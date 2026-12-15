/* 离线缓存：页面和脚本联网优先（保证拿到新版本），字体、图标、朗读音频缓存优先 */
const VERSION = "hzd-v12-20261215";
// 朗读音频的缓存；换了配音就改名字，旧声音的缓存会在激活时删掉
const AUDIO_CACHE = "hzd-audio-3";
const SHELL = [
  "./", "index.html", "manifest.webmanifest",
  "assets/css/style.css",
  "assets/fonts/geist.woff2", "assets/fonts/display.woff2", "assets/fonts/newsreader.woff2", "assets/fonts/newsreader-italic.woff2", "assets/fonts/newsreader-ext.woff2",
  "assets/js/data/icons.js", "assets/js/data/audio.js", "assets/js/data/pron.js", "assets/js/data/articles.js", "assets/js/data/vocab.js", "assets/js/data/study.js", "assets/js/data/review.js",
  "assets/js/core.js", "assets/js/srs.js", "assets/js/home.js", "assets/js/cards.js", "assets/js/words.js", "assets/js/reader.js", "assets/js/drills.js", "assets/js/me.js", "assets/js/main.js",
  "assets/icon.svg", "assets/icon-180.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "no-cache" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== AUDIO_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 向服务器确认是不是最新（no-cache：没变就回 304，很快），避免新旧脚本混在一起
const fresh = (req) => fetch(req.mode === "navigate" ? req.url : req, { cache: "no-cache" });
function networkFirst(req) {
  return caches.open(VERSION).then((c) =>
    Promise.race([
      fresh(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }),
      new Promise((_, rej) => setTimeout(rej, 4000))
    ]).catch(() => c.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)))
  );
}
function cacheFirst(req, name) {
  return caches.open(name).then((c) => c.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; })));
}

// iOS Safari 播放音频时只要一段字节（Range），缓存里的整段要切成 206 返回，否则播不出来
async function sliceRange(req, resp) {
  const range = req.headers.get("range");
  if (!range || !resp || resp.status !== 200) return resp;
  const buf = await resp.arrayBuffer();
  const total = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let start = m[1] ? +m[1] : 0, end = m[2] ? +m[2] : total - 1;
  if (!m[1] && m[2]) { start = Math.max(0, total - +m[2]); end = total - 1; }
  end = Math.min(end, total - 1);
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
  return new Response(buf.slice(start, end + 1), {
    status: 206, statusText: "Partial Content",
    headers: { "Content-Type": resp.headers.get("Content-Type") || "audio/mpeg", "Content-Range": `bytes ${start}-${end}/${total}`, "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes" }
  });
}
async function audio(req) {
  const c = await caches.open(AUDIO_CACHE);
  let r = await c.match(req.url);
  if (!r) {
    r = await fetch(req.url);
    if (r.status === 200) c.put(req.url, r.clone());
  }
  return sliceRange(req, r);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes("/assets/audio/")) { e.respondWith(audio(req)); return; }
  if (/\.(woff2|png|svg)$/.test(url.pathname) || url.pathname.endsWith("/icons.js")) { e.respondWith(cacheFirst(req, VERSION)); return; }
  e.respondWith(networkFirst(req));
});
