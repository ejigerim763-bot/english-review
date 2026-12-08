/* 路由与启动 */
(function () {
  "use strict";
  const { $, $$ } = App;
  const view = $("#view");
  let current = null, currentName = "";

  // Chromium 支持 backdrop-filter 引用 SVG 滤镜，开启折射；其他浏览器保持磨砂玻璃
  const ua = navigator.userAgent;
  const brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
  const chromium = brands.some((b) => /Chromium/.test(b.brand)) || /Chrome\/\d/.test(ua);
  if (chromium && !/Android/.test(ua) && !matchMedia("(prefers-reduced-transparency: reduce)").matches) document.documentElement.classList.add("lg-refract");

  function parse() {
    const h = location.hash.replace(/^#\/?/, "");
    const [path, qs] = h.split("?");
    const parts = path.split("/").filter(Boolean);
    const query = {};
    (qs || "").split("&").filter(Boolean).forEach((kv) => { const [k, v] = kv.split("="); query[decodeURIComponent(k)] = decodeURIComponent(v || ""); });
    return { name: parts[0] || "home", params: parts.slice(1), query };
  }

  function moveLens(nav, name) {
    const lens = nav.querySelector(".lens");
    const a = nav.querySelector(`[data-nav="${name}"]`);
    nav.querySelectorAll("[data-nav]").forEach((x) => x.classList.toggle("on", x === a));
    if (!lens || !a || !nav.offsetParent) return;
    lens.style.left = a.offsetLeft + "px";
    lens.style.width = a.offsetWidth + "px";
    requestAnimationFrame(() => lens.classList.add("ready"));
  }
  function updateNav(name) { $$(".pillnav, .tabbar").forEach((n) => moveLens(n, name)); }

  function render(soft) {
    const r = parse();
    const name = App.views[r.name] ? r.name : "home";
    const v = App.views[name];
    if (current && current.leave) current.leave();
    if (!soft) App.closeSheet();
    const y = window.scrollY;
    const page = document.createElement("div");
    page.className = "page" + (soft ? "" : " view-enter");
    page.innerHTML = v.render(r.params, r.query);
    view.replaceChildren(page);
    current = v; currentName = name;
    v.mount && v.mount(page, r.params, r.query);
    updateNav(name);
    document.title = (name === "home" ? "" : v.title + " — ") + "划重点 — 英语 Quiz 复习";
    if (soft) window.scrollTo(0, y); else window.scrollTo(0, 0);
  }
  App.rerender = (soft) => render(!!soft);

  window.addEventListener("hashchange", () => render(false));
  window.addEventListener("resize", () => updateNav(currentName));

  $("#countdown").addEventListener("click", App.quizSheet);
  App.tick();
  setInterval(App.tick, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) App.tick(); });

  render(false);
})();
