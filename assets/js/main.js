/* 路由、页面转场、液态玻璃、启动 */
(function () {
  "use strict";
  const { $, $$ } = App;
  const view = $("#view");
  let current = null, currentName = "", prevRoute = null;

  /* ---------- 导航图标 ---------- */
  const NAV_IC = { home: "house", cards: "cards", read: "book-open-text", drill: "exam", me: "user-circle" };
  $$(".tabbar [data-nav]").forEach((a) => {
    const n = NAV_IC[a.dataset.nav];
    a.insertAdjacentHTML("afterbegin", `<span class="tab-ic">${App.ic(n, "reg")}${App.ic(n + "-fill", "fil")}</span>`);
  });

  /* ---------- 液态玻璃折射（Chromium 支持 backdrop-filter 引用 SVG 滤镜） ---------- */
  const ua = navigator.userAgent;
  const brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
  const chromium = brands.some((b) => /Chromium/.test(b.brand)) || /Chrome\/\d/.test(ua);
  const refract = chromium && !/Android|Mobile/.test(ua) && !matchMedia("(prefers-reduced-transparency: reduce)").matches;
  if (refract) document.documentElement.classList.add("lg-refract");
  const svgNS = "http://www.w3.org/2000/svg";
  const defs = $("#lg-defs");
  const mapCache = new Map();
  // 圆角矩形的“玻璃边缘”位移图：越靠近边缘，取样点越往里收，像凸透镜的边
  function glassMap(w, h, r, bezel) {
    const key = [w, h, r, bezel].join("x");
    if (mapCache.has(key)) return mapCache.get(key);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    const img = g.createImageData(w, h), d = img.data;
    const hw = w / 2, hh = h / 2, rr = Math.min(r, hw, hh);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = x + 0.5 - hw, py = y + 0.5 - hh;
        const qx = Math.abs(px) - (hw - rr), qy = Math.abs(py) - (hh - rr);
        const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
        const outside = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - rr; // <0 在里面
        const dist = -outside;
        let nx = 0, ny = 0, m = 0;
        if (dist >= 0 && dist < bezel) {
          if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; nx = qx / l; ny = qy / l; }
          else if (qx > qy) nx = 1; else ny = 1;
          nx *= Math.sign(px) || 1; ny *= Math.sign(py) || 1;
          const t = 1 - dist / bezel;
          m = t * t * (3 - 2 * t); // 平滑
        }
        const i = (y * w + x) * 4;
        d[i] = 128 - nx * m * 127; d[i + 1] = 128 - ny * m * 127; d[i + 2] = 128; d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const url = c.toDataURL();
    mapCache.set(key, url);
    return url;
  }
  let fid = 0;
  function attachGlass(el, opt = {}) {
    if (!refract || !el || !el.offsetWidth) return;
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
    const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    const sig = `${w}x${h}x${r}`;
    if (el._lgSig === sig) return;
    el._lgSig = sig;
    const id = el._lgId || (el._lgId = "lg" + ++fid);
    let f = document.getElementById(id);
    if (!f) { f = document.createElementNS(svgNS, "filter"); f.id = id; defs.appendChild(f); }
    const bezel = opt.bezel || Math.min(16, h / 2.4);
    f.setAttribute("x", 0); f.setAttribute("y", 0); f.setAttribute("width", w); f.setAttribute("height", h);
    f.setAttribute("filterUnits", "userSpaceOnUse"); f.setAttribute("color-interpolation-filters", "sRGB");
    f.innerHTML = `<feImage href="${glassMap(w, h, r, bezel)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>
      <feDisplacementMap in="SourceGraphic" in2="m" scale="${opt.scale || 26}" xChannelSelector="R" yChannelSelector="G"/>`;
    el.style.setProperty("--lg-filter", `url(#${id})`);
    el.classList.add("lg-on");
  }
  App.glass = () => { $$(".lg").forEach((el) => attachGlass(el)); };

  /* ---------- 路由 ---------- */
  const ORDER = { home: 0, cards: 1, words: 1.5, read: 2, drill: 3, me: 4 };
  function parse() {
    const h = location.hash.replace(/^#\/?/, "");
    const [path, qs] = h.split("?");
    const parts = path.split("/").filter(Boolean);
    const query = {};
    const dec = (x) => { try { return decodeURIComponent(x); } catch (e) { return x; } };
    (qs || "").split("&").filter(Boolean).forEach((kv) => { const [k, v] = kv.split("="); query[dec(k)] = dec(v || ""); });
    const name = App.views[parts[0]] ? parts[0] : "home";
    return { name, params: parts.slice(1), query };
  }
  function dirOf(a, b) {
    if (!a) return 0;
    if (a.name !== b.name) return ORDER[b.name] > ORDER[a.name] ? 1 : -1;
    if (a.params.length !== b.params.length) return b.params.length > a.params.length ? 1 : -1;
    const na = +a.params[a.params.length - 1], nb = +b.params[b.params.length - 1];
    if (!isNaN(na) && !isNaN(nb) && na !== nb) return nb > na ? 1 : -1;
    return 0;
  }

  // 导航上的“透镜”：移动时先拉长再回弹，像一滴水
  function moveLens(nav, name, animate) {
    const lens = nav.querySelector(".lens");
    const a = nav.querySelector(`[data-nav="${name}"]`);
    nav.querySelectorAll("[data-nav]").forEach((x) => { x.classList.toggle("on", x === a); x.toggleAttribute("aria-current", x === a); });
    if (!lens || !a || !nav.offsetParent) return;
    const to = { left: a.offsetLeft, width: a.offsetWidth };
    const from = { left: parseFloat(lens.style.left) || to.left, width: parseFloat(lens.style.width) || to.width };
    lens.style.left = to.left + "px"; lens.style.width = to.width + "px";
    if (animate && App.motion && lens.classList.contains("ready") && from.left !== to.left && lens.animate) {
      const l = Math.min(from.left, to.left), rgt = Math.max(from.left + from.width, to.left + to.width);
      lens.animate([
        { left: from.left + "px", width: from.width + "px", transform: "scale(1)" },
        { left: l + (rgt - l) * 0.12 + "px", width: (rgt - l) * 0.76 + "px", transform: "scale(1.08, .84)", offset: 0.38 },
        { left: to.left + "px", width: to.width + "px", transform: "scale(1)" }
      ], { duration: 620, easing: App.SPRING_SOFT });
      a.animate && a.animate([{ transform: "scale(.9)" }, { transform: "scale(1.04)" }], { duration: 520, easing: App.SPRING });
    }
    requestAnimationFrame(() => lens.classList.add("ready"));
  }
  const NAV_OF = { words: "cards" };
  function updateNav(name, animate) { $$(".tabbar").forEach((n) => moveLens(n, NAV_OF[name] || name, animate)); }

  function cleanupLeaving() { $$(".page-leaving").forEach((x) => x.remove()); }

  function pageSwap(oldPage, page, dir) {
    const rect = oldPage.getBoundingClientRect();
    oldPage.classList.add("page-leaving");
    Object.assign(oldPage.style, { position: "fixed", top: rect.top + "px", left: rect.left + "px", width: rect.width + "px", margin: "0", pointerEvents: "none" });
    document.body.appendChild(oldPage);
    const coarse = matchMedia("(hover: none)").matches;
    const dx = dir * (coarse ? 36 : 56);
    oldPage.animate([
      { opacity: 1, transform: "none", filter: "blur(0)" },
      { opacity: 0, transform: `translate3d(${-dx * 0.6}px, 0, 0) scale(.985)`, filter: coarse ? "blur(0)" : "blur(6px)" }
    ], { duration: 220, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" }).finished.then(() => oldPage.remove(), () => oldPage.remove());
    page.animate([
      { opacity: 0, transform: dir ? `translate3d(${dx}px, 0, 0)` : "translate3d(0, 14px, 0) scale(.99)" },
      { opacity: 1, transform: "none" }
    ], { duration: 640, delay: 60, easing: App.SPRING_SOFT, fill: "backwards" });
  }
  // 同一篇文章翻段：只让段落卡片横向滑动，标题和进度不动
  function morphSwap(oldEl, newEl, dir) {
    const rect = oldEl.getBoundingClientRect();
    oldEl.classList.add("page-leaving");
    Object.assign(oldEl.style, { position: "fixed", top: rect.top + "px", left: rect.left + "px", width: rect.width + "px", height: rect.height + "px", margin: "0", pointerEvents: "none", zIndex: 5 });
    document.body.appendChild(oldEl);
    const dx = (dir || 1) * Math.min(120, rect.width * 0.18);
    oldEl.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translate3d(${-dx}px, 0, 0) rotate(${-dir * 1.5}deg) scale(.96)` }],
      { duration: 240, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" }).finished.then(() => oldEl.remove(), () => oldEl.remove());
    newEl.animate([{ opacity: 0, transform: `translate3d(${dx}px, 0, 0) rotate(${dir * 1.5}deg) scale(.97)` }, { opacity: 1, transform: "none" }],
      { duration: 680, delay: 40, easing: App.SPRING_SOFT, fill: "backwards" });
  }

  function render(soft) {
    const r = parse();
    const name = r.name;
    const v = App.views[name];
    const dir = soft ? 0 : dirOf(prevRoute, r);
    App.navDir = dir;
    if (current && current.leave) current.leave(soft && current === v); // 同一页面内重绘（比如翻卡）时，页面可以选择不停止朗读
    if (!soft) App.closeSheet();
    cleanupLeaving();
    const y = window.scrollY;
    const oldPage = view.firstElementChild;
    const page = document.createElement("div");
    page.className = "page";
    page.innerHTML = v.render(r.params, r.query);
    const oldM = !soft && oldPage && oldPage.querySelector("[data-morph]");
    const newM = page.querySelector("[data-morph]");
    const morph = oldM && newM && oldM.dataset.morph === newM.dataset.morph;
    const animate = !soft && oldPage && App.motion;
    if (animate && !morph) { view.appendChild(page); pageSwap(oldPage, page, dir); }
    else {
      if (morph && App.motion) { morphSwap(oldM, newM, dir); }
      view.replaceChildren(page);
    }
    current = v; currentName = name; prevRoute = r;
    v.mount && v.mount(page, r.params, r.query);
    updateNav(name, !soft);
    document.title = (name === "home" ? "" : v.title + " — ") + "划重点 — 英语 Quiz 复习";
    if (soft || morph) window.scrollTo(0, y); else window.scrollTo(0, 0);
    requestAnimationFrame(App.glass);
  }
  App.rerender = (soft) => render(!!soft);

  window.addEventListener("hashchange", () => render(false));
  let rz = 0;
  window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { updateNav(currentName, false); App.glass(); }, 120); });

  /* ---------- 顶栏：滚动后加一层渐隐 ---------- */
  const top = $(".top");
  const onScroll = () => top.classList.toggle("scrolled", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- 鼠标下的高光跟随（只在有鼠标的设备上） ---------- */
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.addEventListener("pointermove", (e) => {
      const el = e.target.closest && e.target.closest(".spec");
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", ((e.clientX - r.left) / r.width) * 100 + "%");
      el.style.setProperty("--my", ((e.clientY - r.top) / r.height) * 100 + "%");
    }, { passive: true });
  }

  /* ---------- 倒计时 ---------- */
  $("#countdown").addEventListener("click", App.quizSheet);
  App.tick();
  setInterval(App.tick, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) App.tick(); });

  /* ---------- 防止进度被浏览器清掉 ----------
   * 浏览器空间紧张或长期不用时会清理网站数据（iPhone Safari 7 天不打开就可能清）。
   * 申请“持久存储”；添加到主屏幕的不受 7 天限制。 */
  App.standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persisted().then((p) => (p ? true : navigator.storage.persist())).then((ok) => { App.persisted = !!ok; }).catch(() => {});
  }
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); App.installPrompt = e; });
  window.addEventListener("appinstalled", () => { App.installPrompt = null; App.standalone = true; });

  /* ---------- 离线：缓存页面和朗读音频 ---------- */
  if ("serviceWorker" in navigator && /^https:|^http:\/\/localhost/.test(location.href)) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  render(false);
  onScroll();
  document.documentElement.classList.add("ready", "first");
  setTimeout(() => document.documentElement.classList.remove("first"), 1600);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { updateNav(currentName, false); App.glass(); });
})();
