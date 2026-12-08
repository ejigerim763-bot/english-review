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

  App.icon = {
    speak: '<svg viewBox="0 0 24 24"><path d="M11 5 6.5 8.8H3.5v6.4h3L11 19z"/><path d="M15.3 9a4.2 4.2 0 0 1 0 6M18.2 6.3a8 8 0 0 1 0 11.4"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>',
    left: '<svg viewBox="0 0 24 24"><path d="m14.5 6-6 6 6 6"/></svg>',
    right: '<svg viewBox="0 0 24 24"><path d="m9.5 6 6 6-6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
    stop: '<svg viewBox="0 0 24 24"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg>',
    redo: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4.5v4h4"/></svg>',
    ext: '<svg viewBox="0 0 24 24"><path d="M14 4.5h5.5V10M19.5 4.5 11 13M10 5.5H6A1.5 1.5 0 0 0 4.5 7v11A1.5 1.5 0 0 0 6 19.5h11a1.5 1.5 0 0 0 1.5-1.5v-4"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M3 5.5h5.5A3.5 3.5 0 0 1 12 9v11a2.8 2.8 0 0 0-2.8-2.8H3zM21 5.5h-5.5A3.5 3.5 0 0 0 12 9v11a2.8 2.8 0 0 1 2.8-2.8H21z"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4.5 19.5h4l10-10a2.8 2.8 0 0 0-4-4l-10 10z"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l1 13h9l1-13"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M12 3.5 13.9 10.1 20.5 12l-6.6 1.9L12 20.5l-1.9-6.6L3.5 12l6.6-1.9z"/></svg>'
  };

  /* ---------- 存储 ---------- */
  const KEY = "hzd.v1";
  const defaults = () => ({
    quiz: "2026-12-16T08:00",
    theme: "auto",
    rate: 0.92,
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
    prefs: {}
  });
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || "{}");
      return Object.assign(defaults(), s);
    } catch (e) { return defaults(); }
  }
  App.S = load();
  let saveT = 0;
  App.save = (now) => {
    clearTimeout(saveT);
    const run = () => { try { localStorage.setItem(KEY, JSON.stringify(App.S)); } catch (e) { App.toast("存储空间不足，进度未能保存"); } };
    if (now) run(); else saveT = setTimeout(run, 120);
  };
  window.addEventListener("pagehide", () => App.save(true));
  App.resetAll = () => { const keep = { quiz: App.S.quiz, theme: App.S.theme }; App.S = Object.assign(defaults(), keep); App.save(true); };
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
    const v = { id: "w:" + k, k, p, z, l: o.l || k, f: o.f, c: o.c, t: o.t, x: !!o.x };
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

  /* ---------- 卡片记忆（简易莱特纳盒子） ---------- */
  const IV = [0, 12 * 3600e3, DAY, 2 * DAY, 4 * DAY, 7 * DAY];
  App.cardState = (id) => App.S.cards[id];
  App.rateCard = (id, r) => {
    const now = Date.now();
    const c = App.S.cards[id] || { b: 0, d: 0, n: 0, l: 0 };
    c.n++;
    if (r === 0) { c.b = 0; c.l++; c.d = now + 60e3; }
    else if (r === 1) { c.b = Math.max(1, c.b); c.d = now + 8 * 3600e3; }
    else { c.b = Math.min(5, c.b + 1); c.d = now + IV[c.b]; }
    App.S.cards[id] = c;
    App.log("cards");
    App.save();
  };
  App.mastered = (id) => { const c = App.S.cards[id]; return !!c && c.b >= 3; };
  App.isDue = (id, now = Date.now()) => { const c = App.S.cards[id]; return !!c && c.d <= now; };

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

  /* ---------- 朗读 ---------- */
  const synth = window.speechSynthesis;
  const tts = (App.tts = { ok: !!synth && typeof SpeechSynthesisUtterance !== "undefined", busy: false });
  let voices = [];
  function loadVoices() { if (!tts.ok) return; voices = synth.getVoices().filter((v) => /^en[-_]/i.test(v.lang)); }
  if (tts.ok) { loadVoices(); synth.addEventListener && synth.addEventListener("voiceschanged", loadVoices); }
  tts.voices = () => voices;
  function pickVoice() {
    if (App.S.voice) { const v = voices.find((x) => x.name === App.S.voice); if (v) return v; }
    const pref = [/Samantha/, /Google US English/, /Microsoft (Aria|Jenny|Guy).*Online/, /Microsoft (Aria|Jenny|Zira)/, /en-US/i];
    for (const r of pref) { const v = voices.find((x) => r.test(x.name) || r.test(x.lang)); if (v) return v; }
    return voices[0];
  }
  let audio = null, seq = 0;
  tts.stop = () => { seq++; if (tts.ok) synth.cancel(); if (audio) { audio.pause(); audio = null; } tts.busy = false; };
  tts.speak = (text, opt = {}) => {
    tts.stop();
    const my = ++seq;
    const done = () => { if (my === seq) { tts.busy = false; opt.onend && opt.onend(); } };
    tts.busy = true;
    if (!tts.ok) {
      // 没有系统语音时，用有道在线发音兜底
      audio = new Audio("https://dict.youdao.com/dictvoice?type=2&audio=" + encodeURIComponent(text.slice(0, 400)));
      audio.playbackRate = Math.max(.5, Math.min(1.5, opt.rate || App.S.rate));
      audio.onended = done; audio.onerror = () => { done(); App.toast("当前浏览器无法朗读，换 Safari 或 Chrome 试试"); };
      audio.play().catch(() => { done(); App.toast("当前浏览器无法朗读，换 Safari 或 Chrome 试试"); });
      return;
    }
    // 长文本按句子排队，避免部分浏览器 15 秒截断
    const parts = text.length > 160 ? sentences(text).map((s) => s.text) : [text];
    const voice = pickVoice();
    let i = 0;
    const next = () => {
      if (my !== seq) return;
      if (i >= parts.length) return done();
      const u = new SpeechSynthesisUtterance(parts[i++]);
      u.lang = (voice && voice.lang) || "en-US";
      if (voice) u.voice = voice;
      u.rate = opt.rate || App.S.rate;
      u.onend = next; u.onerror = next;
      synth.speak(u);
    };
    next();
  };

  /* ---------- 提示 ---------- */
  let toastT = 0;
  App.toast = (msg) => {
    const el = $("#toast");
    el.textContent = msg; el.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 2200);
  };

  /* ---------- 弹层 ---------- */
  const layer = () => $("#sheet-layer");
  let sheetOnClose = null;
  App.openSheet = (html, opt = {}) => {
    const L = layer();
    $("#sheet-body").innerHTML = html;
    $("#sheet-body").scrollTop = 0;
    L.classList.add("open"); L.setAttribute("aria-hidden", "false");
    sheetOnClose = opt.onClose || null;
    opt.mount && opt.mount($("#sheet-body"));
    App.sheetOpen = true;
  };
  // 页内确认框：代替浏览器自带的 confirm（在微信等内置浏览器和嵌入页面里可能被拦截）
  App.ask = (msg, ok, fn, danger) => {
    App.openSheet(`<div class="sh-word" id="sheet-title" style="font-family:var(--font-ui);font-size:22px;font-weight:740;line-height:1.35;padding-right:36px">${esc(msg)}</div>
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
  };

  // 词条弹层
  App.vocabSheet = (key, opt = {}) => {
    const v = vmap.get(key);
    if (!v) return;
    const starred = App.S.stars.includes(v.id);
    const fm = App.formNote(v);
    const meta = [v.p, v.surf.toLowerCase() !== v.l.toLowerCase() ? `文中：${v.surf}${fm ? `（${fm}）` : ""}` : ""].filter(Boolean).join("　");
    const pts = [];
    if (!v.x) {
      pts.push(["Part II 词汇与结构", `原句挖空四选一，干扰项与它词性、形式相同，要靠词义区分。`]);
      if (v.single) pts.push(["Part IV 句子填空", `看到「${v.ans[0]}______（${v.zh1}）」要能写出 <b>${esc(v.ans)}</b>，注意拼写${fm ? "与词形" : ""}。`]);
      if (v.single && v.unit <= 7) pts.push(["Part V 选词填空", `空格需要 ${esc(v.p)}${fm ? `，且为${fm}` : ""}；本题型不用变形，直接选 <b>${esc(v.ans)}</b>。`]);
    } else {
      pts.push(["了解即可", "专有名词或缩写，读懂文章即可，一般不作为填空答案。"]);
    }
    const rows = [];
    if (v.c) rows.push(["搭配", v.c]);
    if (v.f) rows.push(["词族", v.f]);
    if (v.t) rows.push(["提示", v.t]);
    const html = `
      <div class="sh-head">
        <div class="grow"><div class="sh-word" id="sheet-title">${esc(v.head)}</div><div class="sh-meta">${esc(meta)}</div></div>
      </div>
      <div class="sh-zh">${esc(v.z)}</div>
      <div class="sh-actions" style="margin-top:14px">
        <button class="btn sm" data-say="${esc(v.head)}">${App.icon.speak}发音</button>
        <button class="btn sm ${starred ? "amber" : ""}" data-star="${v.id}">${App.icon.star}${starred ? "已收藏" : "收藏"}</button>
        <a class="btn sm ghost" href="https://dict.youdao.com/result?word=${encodeURIComponent(v.head)}&lang=en" target="_blank" rel="noopener">${App.icon.ext}有道词典</a>
      </div>
      ${rows.length ? `<div class="sh-sec"><h4>用法</h4><dl class="kv">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join("")}</dl></div>` : ""}
      <div class="sh-sec"><h4>可能考点</h4><div class="exam-pts">${pts.map(([a, b]) => `<div class="exam-pt"><span class="tag blue">${a}</span><span>${b}</span></div>`).join("")}</div></div>
      ${v.ctx ? `<div class="sh-sec"><h4>原句</h4><div class="ctx">${App.ctxHTML(v)}<span class="src">${esc(App.srcLabel(v.a, v.pn))}</span></div></div>` : ""}
      ${opt.fromReader ? "" : `<div class="sh-actions"><a class="btn sm" href="#/read/${v.a}/${v.pn}">${App.icon.book}在课文中查看</a></div>`}
    `;
    App.openSheet(html);
  };

  App.wordSheet = (word, ctx) => {
    const html = `
      <div class="sh-head"><div class="grow"><div class="sh-word" id="sheet-title">${esc(word)}</div><div class="sh-meta">不是本课加粗词汇</div></div></div>
      <div class="sh-actions">
        <button class="btn sm" data-say="${esc(word)}">${App.icon.speak}发音</button>
        <a class="btn sm" href="https://dict.youdao.com/result?word=${encodeURIComponent(word)}&lang=en" target="_blank" rel="noopener">${App.icon.ext}有道词典</a>
        <button class="btn sm blue" data-addnote="${esc(word)}">${App.icon.plus}加入生词本</button>
      </div>
      ${ctx ? `<div class="sh-sec"><h4>所在句子</h4><div class="ctx">${ctx.html}<span class="src">${esc(ctx.src)}</span></div></div>` : ""}
    `;
    App.openSheet(html, {
      mount(root) {
        const b = root.querySelector("[data-addnote]");
        b && b.addEventListener("click", () => {
          const w = word.toLowerCase();
          if (!App.S.notebook.some((n) => n.w === w)) App.S.notebook.unshift({ w, s: ctx ? ctx.text : "", src: ctx ? ctx.src : "", t: Date.now() });
          App.save(); App.toast("已加入生词本"); b.disabled = true; b.textContent = "已在生词本";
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
      <div class="sh-head"><div class="grow"><div class="sh-word" id="sheet-title">${esc(p.h)}</div><div class="sh-meta">短语 / 结构</div></div></div>
      <div class="sh-zh">${esc(p.z)}</div>
      <div class="sh-actions" style="margin-top:14px"><button class="btn sm" data-say="${esc(p.m)}">${App.icon.speak}朗读</button></div>
      <div class="sh-sec"><h4>可能考点</h4><div class="exam-pts">
        <div class="exam-pt"><span class="tag blue">Part II 词汇与结构</span><span>结构题常考固定搭配中的介词、动词形式。</span></div>
        <div class="exam-pt"><span class="tag blue">Part III 翻译</span><span>翻译句子时优先用上这个结构。</span></div>
      </div></div>
      ${ctxHtml ? `<div class="sh-sec"><h4>原句</h4><div class="ctx">${ctxHtml}<span class="src">${esc(App.srcLabel(p.a, pn))}</span></div></div>` : ""}
    `);
  };

  App.sentSheet = (id) => {
    const s = App.sentById[id];
    if (!s) return;
    const starred = App.S.stars.includes(s.id);
    App.openSheet(`
      <div class="sh-meta" style="margin-bottom:6px"><span class="tag blue">重点句</span>　${esc(App.srcLabel(s.a, s.p))}</div>
      <div class="sh-en" id="sheet-title">${esc(s.en)}</div>
      <div class="sh-zh" style="font-size:18px;font-weight:600">${esc(s.zh)}</div>
      <div class="sh-sec"><h4>关键结构</h4><div class="chips">${s.k.map((k) => `<span class="tag hl">${esc(k)}</span>`).join("")}</div></div>
      <div class="sh-actions">
        <button class="btn sm" data-say="${esc(s.en)}">${App.icon.speak}朗读</button>
        <button class="btn sm ${starred ? "amber" : ""}" data-star="${s.id}">${App.icon.star}${starred ? "已收藏" : "收藏"}</button>
        <a class="btn sm ghost" href="#/drill/p3">${App.icon.edit}练翻译</a>
      </div>
    `);
  };

  App.noteSheet = (n) => {
    const t = App.notes[n];
    if (!t) return;
    const html = esc(t).replace(/\*([^*]+)\*/g, "<i>$1</i>");
    App.openSheet(`<div class="sh-meta" style="margin-bottom:8px"><span class="tag blue">注释 ${esc(n)}</span></div><div class="serif" id="sheet-title" style="font-size:18px;line-height:1.65;padding-right:30px">${html}</div>`);
  };

  /* ---------- 倒计时 ---------- */
  App.quizDate = () => {
    const d = new Date(App.S.quiz);
    return isNaN(d) ? new Date("2026-12-16T08:00") : d;
  };
  // 按日历天数算：今天 12/8、考试 12/16 就是“还有 8 天”
  const calDays = (d) => { const a = new Date(d); a.setHours(0, 0, 0, 0); const b = new Date(); b.setHours(0, 0, 0, 0); return Math.round((a - b) / DAY); };
  App.daysLeft = () => Math.max(0, calDays(App.quizDate()));
  function tick() {
    const el = $("#cd-time"), btn = $("#countdown");
    if (!el) return;
    const ms = App.quizDate() - Date.now();
    const small = window.matchMedia("(max-width: 640px)").matches;
    let txt;
    if (ms <= 0) { txt = "已开考"; btn.classList.add("calm"); }
    else {
      const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / 3600e3), m = Math.floor((ms % 3600e3) / 60e3), s = Math.floor((ms % 60e3) / 1000);
      btn.classList.toggle("calm", d >= 7);
      if (d > 0) txt = small ? `${d} 天 ${pad(h)}:${pad(m)}` : `${d} 天 ${pad(h)}:${pad(m)}:${pad(s)}`;
      else txt = `${pad(h)}:${pad(m)}:${pad(s)}`;
    }
    el.textContent = txt;
  }
  App.tick = tick;
  App.fmtDate = (d) => `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()]}`;

  App.quizSheet = () => {
    const d = App.quizDate();
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    App.openSheet(`
      <div class="sh-word" id="sheet-title" style="font-family:var(--font-ui);font-size:26px;font-weight:740">Quiz 计划日</div>
      <p class="muted" style="margin:6px 0 0">倒计时和每日任务量都按这个时间计算。</p>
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
    if (say) { e.preventDefault(); App.tts.speak(say.dataset.say); return; }
    const star = t.closest("[data-star]");
    if (star) {
      e.preventDefault();
      const on = App.toggleStar(star.dataset.star);
      star.classList.toggle("amber", on);
      star.innerHTML = App.icon.star + (on ? "已收藏" : "收藏");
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
