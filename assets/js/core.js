/* 核心：工具、存储、数据索引、朗读、弹层、倒计时 */
(function () {
  "use strict";
  const App = (window.App = { views: {} });

  /* ---------- 工具 ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sample = (a, n) => shuffle(a).slice(0, n);
  const DAY = 86400000;
  const pad = (n) => String(n).padStart(2, "0");
  const todayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  Object.assign(App, { $, $$, esc, shuffle, sample, DAY, pad, todayKey });

  /* ---------- 动效 ---------- */
  const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  Object.defineProperty(App, "motion", { get: () => !mqReduce.matches });
  const hasLinear = window.CSS && CSS.supports && CSS.supports("transition-timing-function", "linear(0, 1)");
  // 弹簧曲线（阻尼约 0.45），不支持 linear() 的浏览器退回贝塞尔
  App.SPRING = hasLinear ? "linear(0, 0.009, 0.035 2.1%, 0.141, 0.281 6.7%, 0.723 12.9%, 0.938 16.7%, 1.017, 1.077, 1.121, 1.149 24.3%, 1.159, 1.163, 1.161, 1.154 29.9%, 1.129 32.8%, 1.051 39.6%, 1.017 43.1%, 0.991, 0.977 51%, 0.974 53.8%, 0.975 57.1%, 0.997 69.8%, 1.003 76.9%, 1.004 83.8%, 1)" : "cubic-bezier(.34, 1.56, .64, 1)";
  App.SPRING_SOFT = hasLinear ? "linear(0, 0.007, 0.029 2.2%, 0.118 4.7%, 0.625 14.4%, 0.826 19%, 0.902, 0.957, 0.997 28.5%, 1.024, 1.036 36.3%, 1.041 39.8%, 1.032 46.5%, 1.003 63.5%, 0.997 71.9%, 1)" : "cubic-bezier(.22, 1.2, .36, 1)";
  App.EASE_OUT = "cubic-bezier(.16, 1, .3, 1)";

  // 小礼花：做完一组、全对时用
  App.confetti = (x, y) => {
    if (!App.motion) return;
    const c = document.createElement("canvas");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.className = "confetti"; c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    document.body.appendChild(c);
    const g = c.getContext("2d"); g.scale(dpr, dpr);
    const cs = getComputedStyle(document.documentElement);
    const cols = ["--hl", "--ink", "--hl", "--ink-3"].map((k) => cs.getPropertyValue(k).trim() || "#FFE500");
    const ox = x == null ? innerWidth / 2 : x, oy = y == null ? innerHeight * 0.38 : y;
    const P = Array.from({ length: 90 }, () => {
      const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 9;
      return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[(Math.random() * cols.length) | 0] };
    });
    const t0 = performance.now();
    (function frame(t) {
      const k = (t - t0) / 1600;
      g.clearRect(0, 0, innerWidth, innerHeight);
      P.forEach((p) => {
        p.vy += 0.32; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        g.save(); g.globalAlpha = Math.max(0, 1 - k * k); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
      });
      if (k < 1) requestAnimationFrame(frame); else c.remove();
    })(t0);
  };

  // 图标：Phosphor Icons（MIT），路径数据在 data/icons.js
  const ICONS = window.ICONS || {};
  const ic = (name, cls = "") => {
    const d = ICONS[name];
    return d ? `<svg class="ic ${cls}" viewBox="0 0 256 256" aria-hidden="true"><path d="${d}"/></svg>` : "";
  };
  App.ic = ic;
  App.icon = {
    speak: ic("speaker-high"), star: ic("star"), starFill: ic("star-fill"), left: ic("caret-left"), right: ic("caret-right"),
    down: ic("caret-down"), check: ic("check"), x: ic("x"), play: ic("play-fill"), pause: ic("pause-fill"), stop: ic("pause-fill"),
    redo: ic("arrow-counter-clockwise"), ext: ic("arrow-square-out"), book: ic("book-open-text"), edit: ic("pencil-simple"),
    eye: ic("eye"), eyeOff: ic("eye-slash"), trash: ic("trash"), plus: ic("plus"), spark: ic("sparkle-fill"),
    prev: ic("skip-back-fill"), next: ic("skip-forward-fill"), headphones: ic("headphones"), cal: ic("calendar-dots"),
    clock: ic("clock"), fire: ic("fire-fill"), target: ic("target"), bolt: ic("lightning-fill"), note: ic("notebook"),
    gear: ic("gear-six"), arrow: ic("arrow-right"), shuffle: ic("shuffle"), ear: ic("ear"), translate: ic("translate"),
    aa: ic("text-aa"), list: ic("list-checks"), hl: ic("highlighter-fill"), info: ic("info"), flag: ic("flag"),
    trophy: ic("trophy"), wave: ic("waveform"), download: ic("download-simple"), upload: ic("upload-simple"),
    bookmark: ic("book-bookmark"), ok: ic("check-circle-fill"), no: ic("x-circle-fill"), bulb: ic("lightbulb"),
    copy: ic("copy"), sliders: ic("sliders-horizontal"), cards: ic("cards"), sun: ic("sun"), moon: ic("moon"), mute: ic("speaker-slash"), go: ic("arrow-up-right"), back: ic("arrow-left"), search: ic("magnifying-glass"), words: ic("list-bullets")
  };

  /* ---------- 存储 ---------- */
  const KEY = "hzd.v1";
  const defaults = () => ({
    quiz: "2026-12-16T08:00",
    theme: "auto",
    rate: 1,
    voice: "",
    cards: {},
    read: {},
    last: null,
    mistakes: [],
    stars: [],
    notebook: [],
    log: {},
    drills: {},
    drafts: {},
    prefs: {},
    wlog: {},
    wedit: {},
    custom: [],
    hidden: []
  });
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || "{}");
      return Object.assign(defaults(), s);
    } catch (e) { return defaults(); }
  }
  App.S = load();
  App.defaults = defaults;

  /* ---------- 导入校验 ----------
   * 进度码是别人也能发来的文本，导入前逐项检查：只留认识的字段，数字必须是数字，文字限长，
   * 编号必须符合格式。显示时再统一转义，两道保险。 */
  const num = (v, d = 0, lo = -Infinity, hi = Infinity) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  App.num = num;
  const str = (v, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");
  const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
  const DAYK = /^\d{4}-\d{2}-\d{2}$/;
  const CARD = /^(w:[A-Za-z0-9 '’.-]{1,60}|s:\d{1,3})$/;
  const ART = /^u\d[ab]$/;
  const keys = (o, re, max = 2000) => (isObj(o) ? Object.keys(o).filter((k) => re.test(k)).slice(0, max) : []);
  const ids = (a, max = 5000) => (Array.isArray(a) ? a.filter((x) => typeof x === "string" && CARD.test(x)).slice(0, max) : []);
  App.sanitizeState = (d) => {
    if (!isObj(d)) return null;
    const o = defaults();
    if (typeof d.quiz === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(d.quiz)) o.quiz = d.quiz;
    if (["auto", "light", "dark"].includes(d.theme)) o.theme = d.theme;
    o.rate = num(d.rate, 1, 0.5, 1.5);
    o.voice = str(d.voice, 120);
    if (typeof d.autoplay === "boolean") o.autoplay = d.autoplay;
    keys(d.cards, CARD).forEach((k) => {
      const c = d.cards[k];
      if (!isObj(c)) return;
      if (c.b !== undefined) { o.cards[k] = { b: num(c.b, 0, 0, 5), d: num(c.d), n: num(c.n, 0, 0), l: num(c.l, 0, 0) }; return; }
      if (c.ph !== undefined) {
        o.cards[k] = { ph: c.ph === "rev" ? "rev" : "prob", known: c.known === true, ok: num(c.ok, 0, 0, 2), s: num(c.s, 0, 0, 36500), d: num(c.d, 0, 0, 10), last: num(c.last), due: num(c.due), reps: num(c.reps, 0, 0, 1e5), lapses: num(c.lapses, 0, 0, 1e5), seen: num(c.seen) };
        ["kd", "fd", "od"].forEach((f) => { if (typeof c[f] === "string" && DAYK.test(c[f])) o.cards[k][f] = c[f]; });
        return;
      }
      o.cards[k] = { st: num(c.st, 1, 1, 2) === 2 ? 2 : 1, known: c.known === true, ivl: num(c.ivl, 1, 0, 3650), ef: num(c.ef, 2.5, 1.3, 3), due: num(c.due), reps: num(c.reps, 0, 0, 1e5), lapses: num(c.lapses, 0, 0, 1e5), seen: num(c.seen) };
      if (typeof c.kd === "string" && DAYK.test(c.kd)) o.cards[k].kd = c.kd;
    });
    keys(d.read, ART).forEach((k) => { if (Array.isArray(d.read[k])) o.read[k] = d.read[k].map((x) => num(x, 0, 0, 200)).filter((x) => x > 0).slice(0, 200); });
    if (isObj(d.last) && ART.test(d.last.a)) o.last = { a: d.last.a, p: num(d.last.p, 1, 1, 200) };
    if (Array.isArray(d.mistakes)) o.mistakes = d.mistakes.filter((m) => isObj(m) && /^p[1-6]$/.test(m.p)).slice(0, 300)
      .map((m) => ({ p: m.p, ref: str(m.ref, 80), q: str(m.q, 600), a: str(m.a, 600), u: str(m.u, 600), t: num(m.t) }));
    o.stars = ids(d.stars, 1000);
    if (Array.isArray(d.notebook)) o.notebook = d.notebook.filter((n) => isObj(n) && /^[A-Za-z][A-Za-z'’-]{0,39}$/.test(n.w)).slice(0, 1000)
      .map((n) => ({ w: n.w, s: str(n.s, 600), src: str(n.src, 200), t: num(n.t) }));
    keys(d.log, DAYK).forEach((k) => {
      const l = d.log[k]; if (!isObj(l)) return;
      o.log[k] = {};
      ["cards", "q", "para", "drills", "gc", "gp"].forEach((f) => { if (l[f] != null) o.log[k][f] = num(l[f], 0, 0, 1e5); });
    });
    keys(d.drills, /^p[1-6]$/).forEach((k) => { const x = d.drills[k]; if (isObj(x)) o.drills[k] = { n: num(x.n, 0, 0, 1e5), q: num(x.q, 0, 0, 1e6), c: num(x.c, 0, 0, 1e6) }; });
    if (isObj(d.prefs)) Object.keys(d.prefs).slice(0, 60).forEach((k) => {
      if (!/^[a-z0-9_]{1,20}$/i.test(k)) return;
      const v = d.prefs[k];
      if (k === "cards" && isObj(v)) {
        o.prefs.cards = {
          unit: ["all", "custom", "review"].concat(App.units.map(String)).includes(String(v.unit)) ? String(v.unit) : "all",
          art: ART.test(v.art) ? v.art : "",
          type: ["mix", "w", "s"].includes(v.type) ? v.type : "mix",
          order: ["smart", "random", "weak", "star"].includes(v.order) ? v.order : "smart",
          size: ["all", 10, 20, 40, "10", "20", "40"].includes(v.size) ? v.size : 20,
          face: v.face === "zh" ? "zh" : "en"
        };
      } else if (typeof v === "boolean") o.prefs[k] = v;
      else if (typeof v === "number" && Number.isFinite(v)) o.prefs[k] = v;
      else if (typeof v === "string" && /^[\w-]{0,20}$/.test(v)) o.prefs[k] = v;
      else if (Array.isArray(v)) o.prefs[k] = v.map((x) => num(x, 0, 0, 99)).filter(Boolean).slice(0, 10);
    });
    keys(d.wlog, DAYK, 400).forEach((k) => {
      const l = d.wlog[k]; if (!isObj(l)) return;
      o.wlog[k] = { n: ids(l.n), r: ids(l.r), rev: num(l.rev, 0, 0, 1e5), spot: num(l.spot, 0, 0, 1e5) };
    });
    keys(d.wedit, /^[A-Za-z0-9 '’.-]{1,60}$/).forEach((k) => {
      const e = d.wedit[k]; if (!isObj(e)) return;
      const r = {}; ["z", "p", "c", "t"].forEach((f) => { if (typeof e[f] === "string") r[f] = str(e[f], 300); });
      if (Object.keys(r).length) o.wedit[k] = r;
    });
    if (Array.isArray(d.custom)) {
      const seen = new Set();
      o.custom = d.custom.filter((c) => isObj(c) && /^[A-Za-z][A-Za-z0-9 '’-]{0,40}$/.test(c.w)).slice(0, 2000)
        .map((c) => ({ k: c.w.toLowerCase(), w: c.w, p: str(c.p, 20), z: str(c.z, 300), ex: str(c.ex, 400), c: str(c.c, 300), t: str(c.t, 300), t0: num(c.t0) }))
        .filter((c) => !seen.has(c.k) && seen.add(c.k));
    }
    o.hidden = ids(d.hidden, 5000);
    if (num(d.lastBackup)) o.lastBackup = num(d.lastBackup);
    return o;
  };
  let saveT = 0;
  App.save = (now) => {
    clearTimeout(saveT);
    const run = () => { try { localStorage.setItem(KEY, JSON.stringify(App.S)); } catch (e) { App.toast("存储空间不足，进度未能保存"); } };
    if (now) run(); else saveT = setTimeout(run, 120);
  };
  window.addEventListener("pagehide", () => App.save(true));
  document.addEventListener("visibilitychange", () => { if (document.hidden) App.save(true); });
  // 重置学习记录：保留 Quiz 日期、外观、对单词的修改、自己加的词和隐藏的词
  App.resetAll = () => {
    const o = App.S;
    const keep = { quiz: o.quiz, theme: o.theme, rate: o.rate, autoplay: o.autoplay, wedit: o.wedit || {}, custom: o.custom || [], hidden: o.hidden || [] };
    App.S = Object.assign(defaults(), keep);
    App.resetCards && App.resetCards();
    App.save(true);
  };
  App.log = (kind, n = 1) => {
    const k = todayKey();
    const d = (App.S.log[k] = App.S.log[k] || {});
    d[kind] = (d[kind] || 0) + n;
    App.save();
  };
  App.today = () => App.S.log[todayKey()] || {};
  App.pref = (k, v) => { if (v === undefined) return App.S.prefs[k]; App.S.prefs[k] = v; App.save(); };

  /* ---------- 文本解析 ---------- */
  // 把带 **加粗** 和 [^n] 注释的段落拆成 token，并给出纯文本与偏移
  const TOK = /\*\*(.+?)\*\*|\[\^(\d+)\]|\*([^*]+)\*|([A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*)|(\s+|[^A-Za-z0-9*[\s]+|\[|\*)/g;
  function parse(text, italic) {
    const toks = [];
    let plain = "";
    TOK.lastIndex = 0;
    let m;
    const src = text;
    const re = new RegExp(TOK.source, "g");
    while ((m = re.exec(src))) {
      if (m[1] != null) { toks.push({ t: "b", x: m[1], s: plain.length, e: plain.length + m[1].length, it: italic }); plain += m[1]; }
      else if (m[2] != null) { toks.push({ t: "fn", n: m[2], s: plain.length, e: plain.length }); }
      else if (m[3] != null) { const inner = parse(m[3], true); inner.toks.forEach((k) => { k.s += plain.length; k.e += plain.length; toks.push(k); }); plain += inner.plain; }
      else if (m[4] != null) { toks.push({ t: "w", x: m[4], s: plain.length, e: plain.length + m[4].length, it: italic }); plain += m[4]; }
      else { toks.push({ t: "o", x: m[0], s: plain.length, e: plain.length + m[0].length, it: italic }); plain += m[0]; }
    }
    return { toks, plain };
  }
  App.parse = parse;
  App.plain = (t) => parse(t).plain;

  // 分句：返回 [{s, e, text}]
  function sentences(plain) {
    const out = [];
    const re = /[^.!?…]*(?:[.!?…]+["”'’)\]]*|$)\s*/g;
    let m;
    while ((m = re.exec(plain)) && m[0]) {
      const raw = m[0];
      const lead = raw.length - raw.trimStart().length;
      const text = raw.trim();
      if (text) out.push({ s: m.index + lead, e: m.index + lead + text.length, text });
      if (re.lastIndex >= plain.length) break;
    }
    // 合并以小写或引号后的说话人开头的碎片（如 ... ?" questions Helen Garner）
    const merged = [];
    out.forEach((x) => {
      const prev = merged[merged.length - 1];
      if (prev && /^[a-z]/.test(x.text)) { prev.e = x.e; prev.text = plain.slice(prev.s, prev.e); }
      else merged.push(Object.assign({}, x));
    });
    return merged;
  }
  App.sentencesOf = sentences;

  /* ---------- 数据索引 ---------- */
  const A = window.ARTICLES, ST = window.STUDY;
  App.arts = A;
  App.units = Array.from(new Set(A.map((a) => a.unit))).sort((x, y) => x - y); // 讲义里还保留的单元
  App.artById = Object.fromEntries(A.map((a) => [a.id, a]));
  App.notes = window.NOTES;
  App.unitTheme = {};
  A.forEach((a) => {
    App.unitTheme[a.unit] = a.theme;
    a.zh = ST.articleZh[a.id];
    a.paras.forEach((p) => {
      const r = parse(p.t);
      p.toks = r.toks; p.plain = r.plain; p.sents = sentences(r.plain);
      p.gist = ST.gists[a.id][a.paras.indexOf(p)];
    });
  });

  // 词汇
  const vmap = new Map();
  App.vocab = window.VOCAB.map((row) => {
    const [k, p, z, o = {}] = row;
    const v = { id: "w:" + k, k, p, z, l: o.l || k, f: o.f, c: o.c, t: o.t, x: !!o.x, a0: o.a, e: o.e };
    vmap.set(k, v);
    return v;
  });
  App.vByKey = vmap;
  // 定位每个词在文中的位置与原句
  A.forEach((a) => a.paras.forEach((p) => {
    p.toks.forEach((tk) => {
      if (tk.t !== "b") return;
      const v = vmap.get(tk.x.toLowerCase());
      if (!v || v.a) return;
      v.a = a.id; v.unit = a.unit; v.pn = p.n; v.surf = tk.x;
      const s = p.sents.find((s) => tk.s >= s.s && tk.s < s.e) || { s: 0, text: p.plain };
      v.ctx = { text: s.text, i: tk.s - s.s, len: tk.x.length };
    });
  }));
  // 原文里没有加粗、但给了课文和例句的词（Let there be dark 原文里的词）：用例句当上下文
  App.vocab.forEach((v) => {
    if (v.a || !v.a0 || !v.e || !App.artById[v.a0]) return;
    const m = new RegExp("\\b" + v.k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").exec(v.e);
    if (!m) return;
    v.a = v.a0; v.unit = App.artById[v.a0].unit; v.pn = 1; v.surf = m[0];
    v.ctx = { text: v.e, i: m.index, len: m[0].length };
    v.exNote = "老师复习资料里的例句";
  });
  // 老师复习资料里作为答案考到的词
  const RV = new Set((window.REVIEW && window.REVIEW.words) || []);
  App.vocab.forEach((v) => { v.rv = RV.has(v.k); });
  App.vocab.forEach((v) => {
    if (!v.surf) v.surf = v.k;
    v.single = !/\s/.test(v.k);
    // 显示用词头：原形；首字母大写的普通词还原成小写
    const proper = /^(TTFN|LOL|DNA|DJs|Omega-3|Norwegians|Chow mein)$/.test(v.surf);
    v.head = o_head(v, proper);
    v.ans = proper ? v.surf : v.surf.toLowerCase();
    v.zh1 = v.z.split(/[，；,;]/)[0];
  });
  function o_head(v, proper) {
    if (proper) return v.l === v.k ? v.surf : v.l;
    return v.l;
  }

  // 重点句
  App.sents = ST.sentences.map((s, i) => Object.assign({ id: "s:" + i, i, unit: App.artById[s.a].unit }, s));
  App.sentById = Object.fromEntries(App.sents.map((s) => [s.id, s]));
  // 短语
  App.phrases = ST.phrases.map((p, i) => Object.assign({ id: "p:" + i, i, unit: App.artById[p.a].unit }, p));
  App.phById = Object.fromEntries(App.phrases.map((p) => [p.id, p]));
  App.cardById = (id) => (id[0] === "w" ? vmap.get(id.slice(2)) : App.sentById[id]);

  App.srcLabel = (aid, pn) => { const a = App.artById[aid]; return `Unit ${a.unit} / ${a.title}${pn ? `，第 ${pn} 段` : ""}`; };

  // 高亮原句中的词
  App.ctxHTML = (v, cls = "m") => {
    if (!v.ctx) return "";
    const t = v.ctx.text, i = v.ctx.i, n = v.ctx.len;
    return esc(t.slice(0, i)) + `<mark class="${cls}">${esc(t.slice(i, i + n))}</mark>` + esc(t.slice(i + n));
  };

  // 文中形式说明
  App.formNote = (v) => {
    const s = v.surf.toLowerCase();
    if (v.l.toLowerCase() === s) return "";
    if (v.p.startsWith("v")) {
      if (/ed$/.test(s)) return "过去式 / 过去分词";
      if (/ing$/.test(s)) return "-ing 形式";
      if (/s$/.test(s)) return "第三人称单数";
    }
    if (v.p.startsWith("n") && /s$/.test(s)) return "复数";
    if (v.p.startsWith("adj")) return `由 ${v.l} 变来的形容词`;
    return "";
  };
  App.stars = () => new Set(App.S.stars);
  App.toggleStar = (id) => {
    const s = App.S.stars, i = s.indexOf(id);
    if (i >= 0) s.splice(i, 1); else s.push(id);
    App.save();
    App.toast(i >= 0 ? "已取消收藏" : "已收藏，可在抽卡里只看收藏");
    return i < 0;
  };

  /* ---------- 错题 ---------- */
  App.addMistake = (m) => {
    const key = m.p + "|" + m.ref;
    App.S.mistakes = App.S.mistakes.filter((x) => x.p + "|" + x.ref !== key);
    App.S.mistakes.unshift(Object.assign({ t: Date.now() }, m));
    if (App.S.mistakes.length > 300) App.S.mistakes.length = 300;
    App.save();
  };
  App.clearMistake = (p, ref) => { App.S.mistakes = App.S.mistakes.filter((x) => !(x.p === p && x.ref === ref)); App.save(); };
  App.drillDone = (pid, total, correct) => {
    const d = (App.S.drills[pid] = App.S.drills[pid] || { n: 0, q: 0, c: 0 });
    d.n++; d.q += total; d.c += correct; d.last = { total, correct, t: Date.now() };
    App.log("q", total); App.log("drills");
    App.save();
  };

  /* ---------- 朗读 ----------
   * 1. 预生成的课文朗读（assets/audio，Kokoro-82M）：iPhone 静音键打开也能响，离线可用
   * 2. 单词不在里面时，用有道词典的真人发音
   * 3. 都不行才退回系统语音（部分安卓、微信内置浏览器没有英文语音）
   */
  const AUD = new Set(String(window.AUDIO || "").split(" ").filter(Boolean));
  const PRON = window.PRON || {};
  App.ipa = (w) => { const r = PRON[w] || PRON[String(w).toLowerCase()]; return r ? r[0] : ""; };
  const SILENT = "data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAABQAAAsAAaGhoaGhoaGhoaGhoaGhoaGhoaI6Ojo6Ojo6Ojo6Ojo6Ojo6Ojo6OtLS0tLS0tLS0tLS0tLS0tLS0tLTa2tra2tra2tra2tra2tra2tra2v//////////////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQD1QAAAAAAAALAWir0xAAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=";
  function audioKey(t) {
    t = String(t).replace(/\s+/g, " ").trim().toLowerCase();
    let h = 0x811c9dc5;
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ("0000000" + h.toString(16)).slice(-8);
  }
  App.audioKey = audioKey;
  const clipUrl = (k) => "assets/audio/" + k + ".mp3";
  App.audioUrls = () => Array.from(AUD).map(clipUrl);

  const synth = window.speechSynthesis;
  const tts = (App.tts = { ok: !!synth && typeof SpeechSynthesisUtterance !== "undefined", busy: false, idx: 0, count: 0, clips: AUD.size });
  let voices = [];
  function loadVoices() { if (!tts.ok) return; try { voices = synth.getVoices().filter((v) => /^en[-_]/i.test(v.lang)); } catch (e) { voices = []; } }
  if (tts.ok) { loadVoices(); synth.addEventListener && synth.addEventListener("voiceschanged", loadVoices); }
  tts.voices = () => voices;
  function pickVoice() {
    if (App.S.voice) { const v = voices.find((x) => x.name === App.S.voice); if (v) return v; }
    const pref = [/Samantha/, /Google US English/, /Microsoft (Aria|Jenny|Ava|Guy).*Online/, /Microsoft (Aria|Jenny|Zira)/, /en-US/i];
    for (const r of pref) { const v = voices.find((x) => r.test(x.name) || r.test(x.lang)); if (v) return v; }
    return voices[0];
  }

  // 只用一个 <audio>：iOS 上第一次在点击里播放后，后面换句子也能接着播
  const el = new Audio();
  el.preload = "auto";
  el.setAttribute("playsinline", "");
  let seq = 0, plan = null, keepU = [];
  const rate = () => Math.max(0.5, Math.min(1.5, +App.S.rate || 1));
  function finish(my) { if (my !== seq) return; const p = plan; plan = null; tts.busy = false; p && p.opt.onend && p.opt.onend(); }
  // 内置朗读提前整段下载到内存（blob），句子之间不用再等网络，衔接几乎没有停顿
  const blobs = new Map();
  const BLOB_MAX = 40;
  function warm(url) {
    if (!url || /^[a-z]+:/i.test(url) || !window.fetch || !window.URL || !URL.createObjectURL) return null;
    let e = blobs.get(url);
    if (e) { blobs.delete(url); blobs.set(url, e); return e; }
    e = { src: null };
    e.p = fetch(url).then((r) => (r.ok ? r.blob() : null)).then((b) => {
      if (b && b.size) e.src = URL.createObjectURL(/^audio\//.test(b.type) ? b : new Blob([b], { type: "audio/mpeg" }));
      return e.src;
    }).catch(() => null).finally(() => { e.done = true; });
    blobs.set(url, e);
    if (blobs.size > BLOB_MAX) {
      const [k, old] = blobs.entries().next().value;
      blobs.delete(k);
      if (old.src && el.src !== old.src) URL.revokeObjectURL(old.src);
    }
    return e;
  }
  const ready = (url) => { const e = blobs.get(url); return e && e.src; };

  function playAt(my, i) {
    if (my !== seq || !plan) return;
    if (i >= plan.parts.length) return finish(my);
    plan.i = i; tts.idx = i;
    const part = plan.parts[i];
    // 句子真正开始出声时才通知（高亮跟着声音走，而不是跟着“开始加载”走）
    let started = false;
    const start = () => { if (started || my !== seq || !plan) return; started = true; plan.opt.onsent && plan.opt.onsent(i, plan.parts.length, part); };
    for (let k = 1; k <= 2; k++) { const nx = plan.parts[i + k]; if (nx && nx.url) warm(nx.url); }
    if (part.url) {
      const url = part.url;
      // 这一段已经在后台下载了：等它下完（最多 4 秒），不再开第二个下载跟它抢网速
      const pending = blobs.get(url);
      if (pending && !pending.src && !pending.done && !part.waited) {
        part.waited = true;
        Promise.race([pending.p, new Promise((r) => setTimeout(r, 4000))]).then(() => playAt(my, i));
        return;
      }
      const isYd = /^https?:\/\/dict\./.test(url);
      // 在线词典音频取不到（或 0.9 秒还没开始）就换内置朗读，最后系统语音；之后 3 分钟单词直接用内置朗读
      const fail = () => {
        if (my !== seq || part.url !== url) return;
        clearTimeout(wait);
        if (isYd) ydBadUntil = Date.now() + 180e3;
        part.url = (part.alt || []).shift() || null;
        playAt(my, i);
      };
      if (isYd && part.alt && part.alt[0]) warm(part.alt[0]); // 备用的内置朗读同时取好，换过去不用再等
      el.onended = () => { clearTimeout(wait); playAt(my, i + 1); };
      el.onerror = fail;
      el.onplaying = () => { if (isYd) ydBadUntil = 0; start(); };
      el.ontimeupdate = () => { if (el.currentTime > 0) start(); };
      el.src = ready(url) || url;
      el.defaultPlaybackRate = el.playbackRate = rate();
      // 有内置朗读可换：等 0.9 秒；只能换系统语音（文章里的普通词）：等 1.6 秒，有道最近慢就也只等 0.9 秒
      const waitMs = part.alt && part.alt.length ? 900 : isYd ? (Date.now() < ydBadUntil ? 900 : 1600) : 0;
      const wait = waitMs ? setTimeout(() => { if (el.paused || el.readyState < 3) fail(); }, waitMs) : 0;
      const pr = el.play();
      pr && pr.catch((err) => {
        if (my !== seq || part.url !== url) return;
        if (err && err.name === "NotAllowedError") { clearTimeout(wait); finish(my); }
        else if (err && err.name === "AbortError") return;
        else fail();
      });
    } else speakSynth(my, part.text, () => playAt(my, i + 1), start);
  }
  // iOS：第一次触摸时用一小段静音“解锁”播放器，之后抽卡自动朗读才不会被拦
  let unlocked = false;
  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    if (plan) return;
    el.src = SILENT; el.muted = true;
    const p = el.play();
    const done = () => { el.muted = false; };
    p && p.then(() => { if (!plan) el.pause(); done(); }, done);
  };
  ["pointerdown", "touchend", "keydown"].forEach((ev) => document.addEventListener(ev, unlock, { capture: true, passive: true }));
  function speakSynth(my, text, next, onstart) {
    if (!tts.ok) { App.toast("这台设备没有英文语音，换 Safari 或 Chrome 试试"); return finish(my); }
    const voice = pickVoice();
    const chunks = text.length > 180 ? sentences(text).map((x) => x.text) : [text];
    let j = 0;
    // 有的系统语音不报“开始”，最多等 0.6 秒
    if (onstart) setTimeout(onstart, 600);
    const go = () => {
      if (my !== seq) return;
      if (j >= chunks.length) return next();
      const u = new SpeechSynthesisUtterance(chunks[j++]);
      u.lang = (voice && voice.lang) || "en-US";
      if (voice) u.voice = voice;
      u.rate = rate() * 0.92;
      u.onend = go; u.onerror = go;
      if (onstart) u.onstart = onstart;
      keepU.push(u); if (keepU.length > 20) keepU.shift(); // Chrome 会回收未引用的语句，导致 onend 不触发
      synth.speak(u);
      if (synth.paused) synth.resume();
    };
    go();
  }
  // 把一段文字拆成能播放的片段：整句有音频就用整句，否则按句子拆
  // 单词优先用有道词典的美式真人发音；重音随词性变的词（PRON 标了 1）用内置朗读
  const youdao = (w) => "https://dict.youdao.com/dictvoice?type=2&audio=" + encodeURIComponent(w);
  let ydBadUntil = 0; // 有道刚刚超时或出错：这段时间里单词直接用内置朗读
  function partsOf(text) {
    const t = String(text).trim();
    const k = audioKey(t);
    if (/^[A-Za-z][A-Za-z'’-]*$/.test(t)) {
      const pr = PRON[t] || PRON[t.toLowerCase()];
      if (AUD.has(k) && ((pr && pr[1]) || Date.now() < ydBadUntil || navigator.onLine === false)) return [{ text: t, url: clipUrl(k) }];
      return [{ text: t, url: youdao(t), alt: AUD.has(k) ? [clipUrl(k)] : [] }];
    }
    if (AUD.has(k)) return [{ text: t, url: clipUrl(k) }];
    const ss = sentences(t).map((x) => x.text);
    if (ss.length > 1 && ss.every((x) => AUD.has(audioKey(x)))) return ss.map((x) => ({ text: x, url: clipUrl(audioKey(x)) }));
    return ss.length ? ss.map((x) => (AUD.has(audioKey(x)) ? { text: x, url: clipUrl(audioKey(x)) } : { text: x })) : [{ text: t }];
  }
  // 提前把下一张卡的读音取到缓存里
  tts.prefetch = (text) => {
    if (!window.fetch) return;
    partsOf(text).forEach((p) => {
      if (!p.url) return;
      if (/^https?:/.test(p.url)) fetch(p.url, { mode: "no-cors" }).catch(() => {});
      else warm(p.url);
      if (p.alt && p.alt[0]) warm(p.alt[0]);
    });
  };
  tts.stop = () => {
    seq++;
    const p = plan; plan = null;
    try { el.pause(); } catch (e) {}
    el.onended = el.onerror = el.onplaying = el.ontimeupdate = null;
    if (tts.ok && (synth.speaking || synth.pending)) synth.cancel();
    tts.busy = false;
    p && p.opt.onstop && p.opt.onstop();
  };
  tts.speak = (text, opt = {}) => {
    tts.stop();
    const my = ++seq;
    plan = { parts: partsOf(text), opt, i: 0 };
    tts.busy = true; tts.count = plan.parts.length;
    playAt(my, opt.start || 0);
  };
  // 句子间跳转（听写用）
  tts.jump = (d) => {
    if (!plan) return false;
    const p = plan, i = Math.max(0, Math.min(p.parts.length - 1, p.i + d));
    const my = ++seq;
    try { el.pause(); } catch (e) {}
    if (tts.ok && (synth.speaking || synth.pending)) synth.cancel();
    plan = p; tts.busy = true;
    playAt(my, i);
    return true;
  };

  /* ---------- 提示 ---------- */
  let toastT = 0;
  App.toast = (msg, kind) => {
    const t = $("#toast");
    t.innerHTML = (kind === "ok" ? App.icon.ok : kind === "no" ? App.icon.no : "") + `<span>${esc(msg)}</span>`;
    t.className = "toast " + (kind || "");
    void t.offsetWidth; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2400);
  };

  /* ---------- 弹层 ---------- */
  const layer = () => $("#sheet-layer");
  let sheetOnClose = null, sheetFrom = null;
  App.openSheet = (html, opt = {}) => {
    const L = layer();
    if (!L.classList.contains("open")) sheetFrom = document.activeElement;
    $("#sheet-body").innerHTML = html;
    $("#sheet-body").scrollTop = 0;
    L.classList.add("open"); L.setAttribute("aria-hidden", "false");
    sheetOnClose = opt.onClose || null;
    opt.mount && opt.mount($("#sheet-body"));
    App.sheetOpen = true;
    // 键盘和读屏用户：焦点移进弹层
    const sh = $("#sheet");
    if (!sh.contains(document.activeElement)) try { sh.focus({ preventScroll: true }); } catch (e) {}
  };
  // 页内确认框：代替浏览器自带的 confirm（在微信等内置浏览器和嵌入页面里可能被拦截）
  App.ask = (msg, ok, fn, danger) => {
    App.openSheet(`<div class="sh-title" id="sheet-title">${esc(msg)}</div>
      <div class="sh-actions"><button class="btn ${danger ? "red" : "primary"}" data-ask-ok>${esc(ok)}</button><button class="btn ghost" data-close-sheet>取消</button></div>`, {
      mount(r) { r.querySelector("[data-ask-ok]").addEventListener("click", () => { App.closeSheet(); fn(); }); }
    });
  };
  App.closeSheet = () => {
    const L = layer();
    if (!L.classList.contains("open")) return;
    L.classList.remove("open"); L.setAttribute("aria-hidden", "true");
    App.sheetOpen = false;
    $$(".sel").forEach((e) => e.classList.remove("sel"));
    const f = sheetOnClose; sheetOnClose = null; f && f();
    // 焦点回到打开弹层的按钮（页面重绘后它可能已经不在了）
    const from = sheetFrom; sheetFrom = null;
    if (from && from.isConnected && from.focus && $("#sheet").contains(document.activeElement)) try { from.focus({ preventScroll: true }); } catch (e) {}
  };

  // 词条弹层
  // 弹层打开就读一遍（点的是哪个词就读哪个）
  const autoSay = (root) => { const b = root.querySelector("[data-say]"); if (b && App.S.autoplay !== false) b.click(); };
  const sayBtn = (text) => `<button class="icon-btn glass" data-say="${esc(text)}" aria-label="发音">${App.icon.speak}</button>`;

  App.vocabSheet = (key, opt = {}) => {
    const v = vmap.get(key);
    if (!v) return;
    const starred = App.S.stars.includes(v.id);
    const fm = App.formNote(v);
    const ipa = App.ipa(v.head);
    const pts = v.x ? [] : ["Part II 选择"].concat(v.single ? ["Part IV 拼写"] : [], v.single && v.unit <= 7 ? ["Part V 选词"] : []);
    const rows = [];
    if (v.c) rows.push(["搭配", v.c]);
    if (v.f) rows.push(["词族", v.f]);
    if (v.t) rows.push(["提示", v.t]);
    const html = `
      <div class="sh-head">${sayBtn(v.head)}<div class="sh-word grow" id="sheet-title">${esc(v.head)}</div></div>
      <div class="sh-meta">${ipa ? `<span class="ipa">${esc(ipa)}</span>` : ""}<span>${esc(v.p)}</span>${v.surf.toLowerCase() !== v.l.toLowerCase() ? `<span>文中 ${esc(v.surf)}${fm ? `（${fm}）` : ""}</span>` : ""}</div>
      <div class="sh-zh">${esc(v.z)}</div>
      ${rows.length ? `<div class="sh-sec"><dl class="kv">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join("")}</dl></div>` : ""}
      ${pts.length ? `<div class="sh-sec"><h4>考点</h4><div class="chips">${pts.map((x) => `<span class="tag">${x}</span>`).join("")}</div></div>` : ""}
      ${v.ctx ? `<div class="sh-sec"><div class="ctx">${App.ctxHTML(v)}<span class="src">${esc(v.exNote || App.srcLabel(v.a, v.pn))}</span></div></div>` : ""}
      <div class="sh-actions">
        <button class="btn sm" data-star="${v.id}">${starred ? App.icon.starFill : App.icon.star}${starred ? "已收藏" : "收藏"}</button>
        <a class="btn sm ghost" href="https://dict.youdao.com/result?word=${encodeURIComponent(v.head)}&lang=en" target="_blank" rel="noopener">${App.icon.ext}有道</a>
        ${opt.fromReader ? "" : `<a class="btn sm ghost" href="#/read/${v.a}/${v.pn}">${App.icon.book}原文</a>`}
      </div>`;
    App.openSheet(html, { mount: autoSay });
  };

  App.wordSheet = (word, ctx) => {
    const html = `
      <div class="sh-head">${sayBtn(word)}<div class="sh-word grow" id="sheet-title">${esc(word)}</div></div>
      ${ctx ? `<div class="sh-sec"><div class="ctx">${ctx.html}<span class="src">${esc(ctx.src)}</span></div></div>` : ""}
      <div class="sh-actions">
        <button class="btn sm" data-addnote="${esc(word)}">${App.icon.plus}生词本</button>
        <a class="btn sm ghost" href="https://dict.youdao.com/result?word=${encodeURIComponent(word)}&lang=en" target="_blank" rel="noopener">${App.icon.ext}有道</a>
      </div>`;
    App.openSheet(html, {
      mount(root) {
        autoSay(root);
        const b = root.querySelector("[data-addnote]");
        b && b.addEventListener("click", () => {
          const w = word.toLowerCase();
          if (!App.S.notebook.some((n) => n.w === w)) App.S.notebook.unshift({ w, s: ctx ? ctx.text : "", src: ctx ? ctx.src : "", t: Date.now() });
          App.save(); App.toast("已加入生词本", "ok"); b.disabled = true;
        });
      }
    });
  };

  App.phraseSheet = (id) => {
    const p = App.phById[id];
    if (!p) return;
    const a = App.artById[p.a];
    let ctx = null, pn = null;
    for (const para of a.paras) {
      const idx = para.plain.toLowerCase().indexOf(p.m.toLowerCase());
      if (idx >= 0) { const s = para.sents.find((s) => idx >= s.s && idx < s.e); ctx = { s, idx }; pn = para.n; break; }
    }
    let ctxHtml = "";
    if (ctx && ctx.s) {
      const t = ctx.s.text, i = ctx.idx - ctx.s.s;
      ctxHtml = esc(t.slice(0, i)) + `<mark class="m">${esc(t.slice(i, i + p.m.length))}</mark>` + esc(t.slice(i + p.m.length));
    }
    App.openSheet(`
      <div class="sh-head">${sayBtn(p.m)}<div class="sh-word grow" id="sheet-title" style="font-size:32px">${esc(p.h)}</div></div>
      <div class="sh-zh">${esc(p.z)}</div>
      <div class="sh-sec"><h4>考点</h4><div class="chips"><span class="tag">Part II 结构</span><span class="tag">Part III 翻译</span></div></div>
      ${ctxHtml ? `<div class="sh-sec"><div class="ctx">${ctxHtml}<span class="src">${esc(App.srcLabel(p.a, pn))}</span></div></div>` : ""}
    `, { mount: autoSay });
  };

  App.sentSheet = (id) => {
    const s = App.sentById[id];
    if (!s) return;
    const starred = App.S.stars.includes(s.id);
    App.openSheet(`
      <div class="sh-en" id="sheet-title">${esc(s.en)}</div>
      <div class="sh-zh" style="font-size:18px;font-weight:600">${esc(s.zh)}</div>
      <div class="sh-sec"><div class="chips">${s.k.map((k) => `<span class="tag hl">${esc(k)}</span>`).join("")}</div></div>
      <div class="sh-actions">
        <button class="btn sm" data-say="${esc(s.en)}">${App.icon.speak}朗读</button>
        <button class="btn sm" data-star="${s.id}">${starred ? App.icon.starFill : App.icon.star}${starred ? "已收藏" : "收藏"}</button>
      </div>
    `);
  };

  App.noteSheet = (n) => {
    const t = App.notes[n];
    if (!t) return;
    const html = esc(t).replace(/\*([^*]+)\*/g, "<i>$1</i>");
    App.openSheet(`<div class="serif" id="sheet-title" style="font-size:18px;line-height:1.65;padding-right:30px"><b style="font-family:var(--font-ui);margin-right:8px">${esc(n)}</b>${html}</div>`);
  };

  /* ---------- 倒计时 ---------- */
  App.quizDate = () => {
    const d = new Date(App.S.quiz);
    return isNaN(d) ? new Date("2026-12-16T08:00") : d;
  };
  // 按日历天数算：今天 12/8、考试 12/16 就是“还有 8 天”
  const calDays = (d) => { const a = new Date(d); a.setHours(0, 0, 0, 0); const b = new Date(); b.setHours(0, 0, 0, 0); return Math.round((a - b) / DAY); };
  App.daysLeft = () => Math.max(0, calDays(App.quizDate()));
  let lastTxt = "";
  function tick() {
    const box = $("#cd-time"), btn = $("#countdown");
    if (!box) return;
    const ms = App.quizDate() - Date.now();
    const small = window.matchMedia("(max-width: 640px)").matches;
    let txt;
    if (ms <= 0) { txt = "已开考"; btn.classList.add("calm"); btn.classList.remove("urgent"); }
    else {
      const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / 3600e3), m = Math.floor((ms % 3600e3) / 60e3), s = Math.floor((ms % 60e3) / 1000);
      btn.classList.toggle("urgent", d < 3);
      btn.classList.toggle("calm", d >= 10);
      if (d > 0) txt = small ? `${d}天 ${pad(h)}:${pad(m)}` : `${d}天 ${pad(h)}:${pad(m)}:${pad(s)}`;
      else txt = `${pad(h)}:${pad(m)}:${pad(s)}`;
    }
    if (txt === lastTxt) return;
    const chars = Array.from(txt);
    if (chars.length !== Array.from(lastTxt).length || !box.children.length) {
      box.innerHTML = chars.map((c) => `<span class="${/\d/.test(c) ? "dg" : "sep"}">${esc(c)}</span>`).join("");
    } else {
      const old = Array.from(lastTxt);
      chars.forEach((c, i) => {
        if (c === old[i]) return;
        const sp = box.children[i];
        sp.textContent = c;
        if (App.motion && sp.animate) sp.animate([{ transform: "translateY(40%)", opacity: .15 }, { transform: "none", opacity: 1 }], { duration: 380, easing: App.SPRING_SOFT });
      });
    }
    lastTxt = txt;
  }
  App.tick = tick;
  App.fmtDate = (d) => `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()]}`;

  App.quizSheet = () => {
    const d = App.quizDate();
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    App.openSheet(`
      <div class="sh-title" id="sheet-title">Quiz 计划日</div>
      <div class="stack" style="margin-top:20px">
        <div class="field"><label for="qd">日期</label><input class="input" type="date" id="qd" value="${date}"></div>
        <div class="field"><label for="qt">开考时间</label><input class="input" type="time" id="qt" value="${time}"></div>
      </div>
      <p class="faint small" id="qd-preview" style="margin:12px 0 0"></p>
      <div class="sh-actions">
        <button class="btn primary" id="qd-save">保存日期</button>
        <button class="btn ghost" id="qd-reset">恢复 12 月 16 日</button>
      </div>
    `, {
      mount(root) {
        const qd = root.querySelector("#qd"), qt = root.querySelector("#qt"), pv = root.querySelector("#qd-preview");
        const val = () => `${qd.value}T${qt.value || "08:00"}`;
        const upd = () => { const x = new Date(val()); pv.textContent = isNaN(x) ? "请选择日期" : (calDays(x) > 0 ? `${App.fmtDate(x)}，还有 ${calDays(x)} 天` : calDays(x) === 0 ? `${App.fmtDate(x)}，就是今天` : `${App.fmtDate(x)}，这一天已经过去了`); };
        qd.addEventListener("input", upd); qt.addEventListener("input", upd); upd();
        root.querySelector("#qd-save").addEventListener("click", () => {
          const x = new Date(val());
          if (isNaN(x)) return App.toast("请选择有效的日期");
          App.S.quiz = val(); App.save(true); tick(); App.closeSheet(); App.toast("Quiz 日期已更新"); App.rerender && App.rerender();
        });
        root.querySelector("#qd-reset").addEventListener("click", () => { qd.value = "2026-12-16"; qt.value = "08:00"; upd(); });
      }
    });
  };

  /* ---------- 全局点击：词、短语、重点句、注释、发音、收藏 ---------- */
  document.addEventListener("click", (e) => {
    const t = e.target;
    const close = t.closest("[data-close-sheet]");
    if (close) { App.closeSheet(); return; }
    const say = t.closest("[data-say]");
    if (say) {
      e.preventDefault();
      $$(".saying").forEach((x) => x.classList.remove("saying"));
      say.classList.add("saying");
      App.tts.speak(say.dataset.say, { onend: () => say.classList.remove("saying"), onstop: () => say.classList.remove("saying") });
      return;
    }
    const star = t.closest("[data-star]");
    if (star) {
      e.preventDefault();
      const on = App.toggleStar(star.dataset.star);
      star.innerHTML = (on ? App.icon.starFill : App.icon.star) + (on ? "已收藏" : "收藏");
      return;
    }
    const ks = t.closest("[data-ks]");
    if (ks && t.closest(".ks-tag")) { App.sentSheet(ks.dataset.ks); return; }
    const fn = t.closest("[data-fn]");
    if (fn) { App.noteSheet(fn.dataset.fn); return; }
    const vw = t.closest("[data-v]");
    if (vw) { mark(vw); App.vocabSheet(vw.dataset.v, { fromReader: !!t.closest(".reader") }); return; }
    const ph = t.closest("[data-ph]");
    if (ph) { mark(t.closest(".w") || ph); App.phraseSheet(ph.dataset.ph); return; }
    const w = t.closest("[data-w]");
    if (w) {
      mark(w);
      const host = w.closest("[data-para]");
      let ctx = null;
      if (host) {
        const [aid, pn] = host.dataset.para.split(":");
        const p = App.artById[aid].paras.find((x) => x.n === +pn);
        const off = +w.dataset.o;
        const s = p.sents.find((s) => off >= s.s && off < s.e);
        if (s) {
          const i = off - s.s, n = w.dataset.w.length;
          ctx = { text: s.text, src: App.srcLabel(aid, p.n), html: esc(s.text.slice(0, i)) + `<mark class="m">${esc(s.text.slice(i, i + n))}</mark>` + esc(s.text.slice(i + n)) };
        }
      }
      App.wordSheet(w.dataset.w, ctx);
      return;
    }
    const sk = t.closest("[data-sent]");
    if (sk) { App.sentSheet(sk.dataset.sent); return; }
    // 桌面端：点到弹层以外的地方关闭
    if (App.sheetOpen && !t.closest("#sheet") && !t.closest("button, a, input, textarea, select")) App.closeSheet();
  });
  function mark(el) { $$(".sel").forEach((e) => e.classList.remove("sel")); el && el.classList.add("sel"); }

  document.addEventListener("keydown", (e) => { if (e.key === "Escape") App.closeSheet(); });

  // 手机端下滑关闭弹层
  (function () {
    let y0 = null, dy = 0;
    document.addEventListener("touchstart", (e) => {
      const g = e.target.closest(".sheet");
      if (!g || $("#sheet-body").scrollTop > 0) { y0 = null; return; }
      y0 = e.touches[0].clientY; dy = 0;
    }, { passive: true });
    document.addEventListener("touchmove", (e) => {
      if (y0 == null) return;
      dy = e.touches[0].clientY - y0;
      if (dy > 0) { const s = $("#sheet"); s.style.transition = "none"; s.style.transform = `translateY(${dy}px)`; }
    }, { passive: true });
    document.addEventListener("touchend", () => {
      if (y0 == null) return;
      const s = $("#sheet"); s.style.transition = ""; s.style.transform = "";
      if (dy > 90) App.closeSheet();
      y0 = null;
    });
  })();
})();
