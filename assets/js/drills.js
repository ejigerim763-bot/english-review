/* 题型训练：Part I – VI */
(function () {
  "use strict";
  const { esc, icon, shuffle, sample } = App;
  const PARTS = window.STUDY.examParts;
  const partById = Object.fromEntries(PARTS.map((p) => [p.id, p]));
  const st = {}; // 每个题型当前这一组的状态

  const DEF_SCOPE = { p1: App.units, p2: App.units, p3: App.units, p4: App.units, p5: App.units };
  // 只保留还存在的单元（以前选过 Unit 8 的设置自动去掉）
  const scopeOf = (pid) => { const sc = (App.pref("scope_" + pid) || []).filter((u) => App.units.includes(u)); return sc.length ? sc : DEF_SCOPE[pid]; };
  const firstUpper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const reEsc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // 一个词（整词、不分大小写）在一段文字里出现几次
  const occ = (text, w) => (String(text).match(new RegExp("(^|[^A-Za-z'’-])" + reEsc(w) + "(?![A-Za-z'’-])", "gi")) || []).length;
  // 原句里答案只出现一次，挖空后才不会在别处露出来
  const testable = (units) => App.vocab.filter((v) => !v.x && v.ctx && units.includes(v.unit) && occ(v.ctx.text, v.ans) === 1);
  // 判分时忽略大小写、弯引号、首尾空格和句末标点
  const normAns = (x) => String(x || "").trim().toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, " ").replace(/[.,!?;:"]+$/, "");

  // 近义：中文释义里有相同的实义字（永恒 / 永久、深刻 / 深远），这样的两个词不同时出现在选项里，免得两个都说得通
  const STOPZH = new Set("的地得了着之某人使被性化者物子一不有于与和或及是在为对把从个们其所这那很更最太等".split(""));
  const zhSet = (v) => new Set(Array.from(String(v.z || "").replace(/[（(][^）)]*[）)]/g, "")).filter((c) => /[\u4e00-\u9fff]/.test(c) && !STOPZH.has(c)));
  const near = (a, b) => { const A = zhSet(a); for (const c of zhSet(b)) if (A.has(c)) return true; return false; };
  // 同一词族（词条的“词族”“搭配”里提到对方）
  const related = (a, b) => occ((a.f || "") + " " + (a.c || ""), b.head) > 0 || occ((b.f || "") + " " + (b.c || ""), a.head) > 0;

  // 抽题：错过的、抽卡里还没记牢的更常出现（按权重随机抽，不重复）
  function weightOf(ref, pid) {
    let w = 1;
    if (App.S.mistakes.some((m) => m.p === pid && m.ref === ref)) w += 3;
    const id = "w:" + ref, c = App.cardState(id);
    if (c) {
      if (!c.known) w += 1.5;
      if (c.lapses) w += 1;
      const r = App.srs.recall(id);
      if (r != null && r < 0.85) w += 1;
    }
    return w;
  }
  const pickW = (pool, n, refOf, pid) => pool.map((x) => ({ x, key: Math.pow(Math.random(), 1 / weightOf(refOf(x), pid)) }))
    .sort((a, b) => b.key - a.key).slice(0, n).map((o) => o.x);

  function formClass(v) {
    const s = v.ans;
    if (v.p.startsWith("v")) return /ed$/.test(s) ? "ved" : /ing$/.test(s) ? "ving" : /s$/.test(s) && v.l !== v.k ? "vs" : "v";
    if (v.p.startsWith("n")) return /s$/.test(s) && v.l !== v.k ? "npl" : "n";
    if (v.p.startsWith("adj")) return /ing$/.test(s) ? "aing" : /ed$/.test(s) ? "aed" : "adj";
    return v.p;
  }
  function distractors(v, n, units) {
    const all = App.vocab.filter((x) => !x.x && !x.custom && x.k !== v.k && x.ans.toLowerCase() !== v.ans.toLowerCase() && x.single === v.single
      && !near(x, v) && !related(x, v) && !occ(v.ctx.text, x.ans));
    const fc = formClass(v);
    const tiers = [
      all.filter((x) => formClass(x) === fc && units.includes(x.unit)),
      all.filter((x) => formClass(x) === fc),
      all.filter((x) => x.p === v.p),
      all
    ];
    const out = [];
    for (const t of tiers) {
      for (const x of shuffle(t)) { if (out.length >= n) break; if (!out.some((o) => o.k === x.k || near(o, x))) out.push(x); }
      if (out.length >= n) break;
    }
    return out;
  }
  function blankSentence(v, fill) {
    const t = v.ctx.text, i = v.ctx.i, n = v.ctx.len;
    return esc(t.slice(0, i)) + `<span class="blank-line">${fill ? esc(fill) : "&nbsp;"}</span>` + esc(t.slice(i + n));
  }
  function plainBlank(v) { const t = v.ctx.text; return t.slice(0, v.ctx.i) + "______" + t.slice(v.ctx.i + v.ctx.len); }

  function scopeHTML(pid) {
    const sc = scopeOf(pid);
    return `<div class="scope">${App.units.map((u) => `<button class="chip ${sc.includes(u) ? "on" : ""}" data-scope="${u}">Unit ${u}</button>`).join("")}</div>`;
  }
  function toggleScope(pid, u) {
    let sc = scopeOf(pid).slice();
    sc = sc.includes(u) ? sc.filter((x) => x !== u) : sc.concat(u).sort();
    if (!sc.length) return App.toast("至少保留一个单元");
    App.pref("scope_" + pid, sc);
    delete st[pid];
    App.rerender(true);
  }
  function headHTML(pid, extra = "") {
    const p = partById[pid];
    return `<div class="drill-head">
      <a class="icon-btn" href="#/drill" aria-label="返回题型列表">${icon.left}</a>
      <h1>${p.name}</h1>${extra}
    </div>`;
  }
  function summaryHTML(pid, total, correct, wrongList) {
    const pct = total ? Math.round((correct / total) * 100) : 0;
    return `<div class="summary card" data-celebrate="${total && correct / total >= 0.8 ? 1 : 0}">
      <div class="big">${correct}<small> / ${total}</small></div>
      <div class="muted">正确率 ${pct}%</div>
      <div class="sh-actions" style="justify-content:center;margin-top:24px">
        <button class="btn primary" data-act="new">再来一组</button>
        ${wrongList && wrongList.length ? `<a class="btn" href="#/me">看错题本</a>` : ""}
        <a class="btn ghost" href="#/drill">换个题型</a>
      </div>
    </div>`;
  }

  /* ================= 老师的复习卷 =================
   * Part II 词汇复习 30 题、Part IV 拼写 20 题、Part V 选词填空 3 篇（数据在 data/review.js）。
   * 每个题型页顶部可以在“随机出题”和“复习卷”之间切换。 */
  const RV = window.REVIEW || { vocab: [], spell: [], cloze: [] };
  const rvOn = (pid) => App.pref("rv_" + pid) === true;
  const findVocab = (w) => { w = String(w).toLowerCase(); return App.vByKey.get(w) || App.vocab.find((v) => v.head.toLowerCase() === w || v.l.toLowerCase() === w); };
  const findPhrase = (w) => { w = String(w).toLowerCase().replace(/\b(my|your|one's)\b/, "one's"); return App.phrases.find((p) => p.h.toLowerCase() === w || p.m.toLowerCase() === String(w).toLowerCase()); };
  const fixHTML = (t) => (t ? `<div class="explain fix">${icon.info}<span>${esc(t)}</span></div>` : "");

  /* ================= Part II 词汇与结构 ================= */
  // 结构题：固定搭配里的介词 / 副词、固定句型。干扰项逐个核对过：放回原句都不成立
  // （比如 make it to 也对，所以 make it into 不拿 to 当干扰项；in contrast 也对，by contrast 不拿 in）
  const STRUCT = [
    [6, "to", ["at", "for", "on"]], [7, "with", ["to", "for", "at"]], [8, "for", ["to", "at", "on"]],
    [9, "for", ["at", "with", "of"]], [13, "to", ["for", "from", "with"]], [14, "between", ["among", "from", "of"]],
    [16, "into", ["for", "at", "on"]], [18, "as", ["than", "but", "like"]], [20, "with", ["to", "for", "at"]],
    [22, "on", ["to", "for", "at"]], [25, "to", ["with", "on", "into"]], [26, "to", ["at", "with", "on"]],
    [28, "to become", ["becoming", "became", "become"]], [31, "with", ["to", "for", "about"]], [33, "in", ["to", "with", "at"]],
    [34, "for", ["to", "with", "at"]], [35, "with", ["to", "for", "at"]], [36, "to", ["of", "with", "by"]],
    [37, "with", ["to", "by", "for"]], [39, "to", ["for", "at", "in"]], [41, "of", ["at", "with", "for"]],
    [42, "at", ["in", "on", "for"]], [44, "noticing", ["to notice", "notice", "noticed"]], [45, "from", ["to", "of", "with"]],
    [46, "on", ["in", "at", "to"]], [47, "for", ["as", "to", "with"]], [5, "reflecting", ["to reflect", "reflect", "reflected"]],
    [50, "of", ["from", "with", "for"]], [53, "to ask", ["asking", "ask", "asked"]], [54, "in", ["on", "at", "to"]],
    [55, "on", ["in", "at", "to"]], [57, "into", ["onto", "for", "at"]], [60, "to", ["with", "at", "in"]],
    [63, "against", ["to", "for", "with"]], [64, "to", ["with", "at", "for"]], [67, "to", ["for", "with", "into"]],
    [68, "for", ["at", "on", "by"]], [70, "out", ["off", "over", "up"]], [21, "out", ["up", "off", "over"]],
    [62, "in", ["at", "on", "by"]], [49, "for", ["in", "at", "on"]], [23, "on", ["in", "at", "by"]],
    [66, "by", ["on", "at", "for"]], [30, "from", ["by", "at", "in"]], [56, "on", ["in", "at", "for"]],
    [10, "in", ["on", "at", "by"]], [4, "in", ["at", "to", "on"]]
  ];
  // 在原文里找到短语所在的句子，定位要挖掉的那一段
  function structItem([pi, b, o]) {
    const ph = App.phrases[pi];
    if (!ph) return null;
    const m = ph.m.toLowerCase();
    for (const para of App.artById[ph.a].paras) {
      const at = para.plain.toLowerCase().indexOf(m);
      if (at < 0) continue;
      const seg = para.plain.slice(at, at + m.length);
      const re = new RegExp("\\b" + reEsc(b) + "\\b", "gi");
      let mm, rel = -1;
      while ((mm = re.exec(seg))) rel = mm.index;
      const sen = para.sents.find((x) => at >= x.s && at < x.e);
      if (rel < 0 || !sen) return null;
      const i = at + rel - sen.s, ans = para.plain.substr(at + rel, b.length);
      const cap = i === 0;
      const opts = shuffle([ans].concat(o.map((x) => (cap ? firstUpper(x) : x))));
      return { kind: "s", ref: "p:" + pi, unit: ph.unit, text: sen.text, i, len: b.length, opts, zh: null, r: opts.indexOf(ans),
        head: ph.h, z: ph.z, src: App.srcLabel(ph.a, para.n), pick: null };
    }
    return null;
  }
  // 词汇题的干扰项：每个词人工挑了 3 个放回原句一定不成立的（词性、单复数、时态一致；
  // a / an 后面的空也照顾到了）。没有挑过的（比如自己加的词）才用自动挑选。
  const DIST = {
    "console": ["overcook", "migrate", "impose"],
    "heal": ["overtake", "migrate", "overcook"],
    "coincidence": ["selfie", "lexicon", "monologue"],
    "therapy": ["despair", "coincidence", "acronym"],
    "proposed": ["munched", "backfired", "thrived"],
    "fleeting": ["eligible", "interior", "accelerated"],
    "betrayal": ["acronym", "crowdfunding", "linguistics"],
    "companionship": ["acronym", "grief", "bibliotherapist"],
    "insight": ["acronym", "appearance", "excess"],
    "monologue": ["cyberbullying", "appearance", "coincidence"],
    "interior": ["worrisome", "prevalent", "dainty"],
    "universality": ["jargon", "plot", "bibliotherapist"],
    "timelessness": ["slang", "retirement", "linguistics"],
    "subconscious": ["fictional", "empathetic", "timeless"],
    "ease": ["overcook", "flop", "console"],
    "empathetic": ["coastal", "subconscious", "eligible"],
    "mild symptoms": ["chafing dishes", "iceberg lettuce", "directory assistance"],
    "bibliotherapist": ["lexicon", "monologue", "memoir"],
    "grieving": ["spawning", "spraying", "skittering"],
    "plot": ["selfie", "longevity", "timelessness"],
    "fictional": ["moist", "tropical", "worrisome"],
    "retirement": ["crowdfunding", "linguistics", "monologue"],
    "transience": ["acronym", "selfie", "bibliotherapist"],
    "messy": ["organic", "windup", "interior"],
    "grief": ["crowdfunding", "jargon", "longevity"],
    "despair": ["memoir", "acronym", "appearance"],
    "memoir": ["retirement", "acronym", "jargon"],
    "narrative": ["selfie", "cyberbullying", "acronym"],
    "optimistic": ["eligible", "unworldly", "accelerated"],
    "slang": ["despair", "companionship", "betrayal"],
    "abbreviations": ["cucumbers", "triangles", "highways"],
    "stretched": ["munched", "backfired", "originated"],
    "crowdfunding": ["companionship", "memoir", "despair"],
    "selfie": ["longevity", "coincidence", "memoir"],
    "cyberbullying": ["monologue", "longevity", "transience"],
    "pre-existing": ["messy", "subconscious", "accelerated"],
    "engagement": ["bibliotherapist", "transience", "coincidence"],
    "accelerated": ["eligible", "interior", "empathetic"],
    "lexicon": ["memoir", "transience", "grief"],
    "traced": ["perused", "thrived", "blurred"],
    "directory assistance": ["mild symptoms", "golden yolks", "chafing dishes"],
    "blurred": ["thrived", "backfired", "perused"],
    "distinction": ["selfie", "bibliotherapist", "despair"],
    "prevalent": ["fuzzy", "messy", "empathetic"],
    "linguistics": ["memoir", "betrayal", "crowdfunding"],
    "acronym": ["longevity", "retirement", "despair"],
    "longevity": ["monologue", "bibliotherapist", "cyberbullying"],
    "eligible": ["worrisome", "messy", "timeless"],
    "revisited": ["munched", "thrived", "blurred"],
    "usage": ["retirement", "acronym", "distinction"],
    "mainstream": ["pinkish", "grave", "worrisome"],
    "fuzzy": ["empathetic", "rocky", "subconscious"],
    "appearance": ["memoir", "bibliotherapist", "grief"],
    "jargon": ["therapy", "memoir", "betrayal"],
    "timeless": ["pinkish", "messy", "interior"],
    "impose": ["overcook", "melt", "migrate"],
    "dislikes": ["diners", "triangles", "cucumbers"],
    "worrisome": ["rocky", "dainty", "empathetic"],
    "fascinating": ["pre-existing", "interior", "prevalent"],
    "remaking": ["spawning", "skittering", "grieving"],
    "whole wheat": ["mild symptoms", "directory assistance", "domesticated breed"],
    "ham": ["loyalty", "dime", "conservatism"],
    "grilled": ["devoted", "far-reaching", "permanent"],
    "toasted": ["profound", "cultured", "unworldly"],
    "historians": ["earbuds", "triangles", "predictions"],
    "resourcefulness": ["toothpick", "zucchini", "disposal"],
    "immigration": ["dime", "mayonnaise", "calculus"],
    "globalization": ["mayonnaise", "dime", "ham"],
    "tuna": ["conscience", "calculus", "loyalty"],
    "originated": ["perused", "munched", "blurred"],
    "conserve": ["melt", "flop", "overtake"],
    "excess": ["gravy", "doctorate", "dime"],
    "leftovers": ["earbuds", "historians", "predictions"],
    "mayonnaise": ["elegance", "conservatism", "realization"],
    "lettuce": ["combination", "excess", "globalization"],
    "conventions": ["cucumbers", "wrappers", "toxins"],
    "turnover": ["mayonnaise", "environmentalism", "confession"],
    "canned": ["profound", "far-reaching", "cultured"],
    "downside": ["zucchini", "doctorate", "dorm"],
    "popularity": ["dime", "gravy", "zucchini"],
    "unintended": ["mealy", "toasted", "cultured"],
    "scraps": ["conventions", "historians", "expats"],
    "conscience": ["dorm", "toothpick", "mayonnaise"],
    "environmentalism": ["toothpick", "mayonnaise", "elegance"],
    "chafing dishes": ["mild symptoms", "directory assistance", "sea turtles"],
    "triangles": ["historians", "canteens", "conventions"],
    "toothpick": ["popularity", "loyalty", "motivation"],
    "combination": ["tuna", "doctorate", "dorm"],
    "elegance": ["conscience", "realization", "calculus"],
    "permanent": ["pinkish", "mealy", "tropical"],
    "cuisine": ["motivation", "doctorate", "dime"],
    "conservatism": ["dorm", "zucchini", "calculus"],
    "loyalty": ["mayonnaise", "doctorate", "turnover"],
    "dainty": ["unworldly", "permanent", "profound"],
    "doctorate": ["gravy", "turnover", "crunch"],
    "mystery": ["dime", "sustenance", "disposal"],
    "bun": ["conscience", "dorm", "conservatism"],
    "gravy": ["loyalty", "conscience", "environmentalism"],
    "classic": ["unworldly", "grave", "pinkish"],
    "filling": ["profound", "far-reaching", "devoted"],
    "munched": ["granted", "proposed", "traced"],
    "canteens": ["earbuds", "predictions", "historians"],
    "dime": ["confession", "dorm", "doctorate"],
    "expats": ["earbuds", "triangles", "wrappers"],
    "confession": ["zucchini", "gravy", "loyalty"],
    "devoted": ["mealy", "grilled", "toasted"],
    "insatiable cravings": ["chafing dishes", "directory assistance", "sea turtles"],
    "tropical": ["unworldly", "empathetic", "permanent"],
    "challenging": ["grilled", "pinkish", "free-range"],
    "calculus": ["gravy", "dime", "toothpick"],
    "adjusting": ["spawning", "spraying", "remaking"],
    "dorm": ["calculus", "loyalty", "dime"],
    "zucchini": ["mayonnaise", "doctorate", "loyalty"],
    "cucumbers": ["historians", "earbuds", "highways"],
    "disposal": ["popularity", "gravy", "tuna"],
    "perused": ["granted", "thrived", "originated"],
    "mealy": ["profound", "unworldly", "coastal"],
    "pinkish": ["unworldly", "profound", "mainstream"],
    "iceberg lettuce": ["insatiable cravings", "directory assistance", "mild symptoms"],
    "wrappers": ["expats", "conventions", "predictions"],
    "peels": ["canteens", "predictions", "expats"],
    "unworldly": ["pinkish", "free-range", "windup"],
    "cultured": ["toasted", "canned", "pinkish"],
    "realization": ["toothpick", "mayonnaise", "disposal"],
    "granted": ["munched", "thrived", "blurred"],
    "motivation": ["globalization", "conservatism", "doctorate"],
    "golden yolks": ["chafing dishes", "directory assistance", "mild symptoms"],
    "crunch": ["toothpick", "downside", "conscience"],
    "organic": ["permanent", "profound", "unworldly"],
    "free-range": ["profound", "unworldly", "grave"],
    "participating": ["spawning", "skittering", "spraying"],
    "earbuds": ["predictions", "canteens", "conventions"],
    "melt": ["overcook", "console", "impose"],
    "sustenance": ["downside", "mystery", "crunch"],
    "profound": ["pinkish", "mealy", "tropical"],
    "far-reaching": ["pinkish", "toasted", "dainty"],
    "grave": ["mealy", "dainty", "tropical"],
    "predictions": ["cucumbers", "earbuds", "peels"],
    "cabin": ["belly", "fattiness", "surplus"],
    "rhythm": ["belly", "cabin", "fattiness"],
    "migrate": ["overcook", "incorporate", "impose"],
    "sea turtles": ["directory assistance", "whole wheat", "mild symptoms"],
    "habitat": ["cod", "marketing", "surplus"],
    "solitude": ["surplus", "marketing", "flesh"],
    "salmon": ["marketing", "rhythm", "blessing"],
    "pals": ["triangles", "antibiotics", "predictions"],
    "skittering": ["grieving", "remaking", "participating"],
    "highways": ["toxins", "antibiotics", "abbreviations"],
    "windup": ["moist", "coastal", "mainstream"],
    "spraying": ["grieving", "remaking", "participating"],
    "flop": ["overcook", "console", "impose"],
    "magnetic": ["moist", "windup", "subconscious"],
    "classification": ["flesh", "cabin", "habitat"],
    "rainbow trout": ["golden yolks", "whole wheat", "directory assistance"],
    "rocky": ["windup", "profound", "fictional"],
    "staple": ["belly", "rhythm", "fattiness"],
    "spawning": ["grieving", "remaking", "participating"],
    "cod": ["joyride", "blessing", "cabin"],
    "backfired": ["perused", "munched", "revisited"],
    "coastal": ["worrisome", "pinkish", "timeless"],
    "thrived": ["perused", "proposed", "blurred"],
    "abundance": ["habitat", "belly", "marketing"],
    "blessing": ["flesh", "cabin", "classification"],
    "diners": ["triangles", "toxins", "conventions"],
    "fattiness": ["joyride", "blessing", "staple"],
    "moist": ["coastal", "empathetic", "unworldly"],
    "overcook": ["flop", "migrate", "impose"],
    "roasted": ["magnetic", "accelerated", "timeless"],
    "surplus": ["solitude", "cabin", "belly"],
    "incorporate": ["flop", "migrate", "console"],
    "flesh": ["habitat", "joyride", "cabin"],
    "marketing": ["belly", "solitude", "rhythm"],
    "antibiotics": ["highways", "dislikes", "triangles"],
    "toxins": ["abbreviations", "pals", "expats"],
    "overtake": ["flop", "melt", "console"],
    "fragile": ["windup", "magnetic", "optimistic"],
    "belly": ["rhythm", "classification", "staple"],
    "domesticated breed": ["directory assistance", "whole wheat", "mild symptoms"],
    "joyride": ["cod", "habitat", "staple"]
  };
  // 副词、感叹词放回原句几乎都说得通，四选一不够准，只在 Part IV 拼写里考
  const NO_P2 = new Set(["paradoxically", "continually", "grimly", "specifically", "exquisitely", "alas"]);
  const byAns = (w) => App.vocab.find((x) => x.ans.toLowerCase() === w);
  function vocabItem(v, units) {
    const atStart = v.ctx.i === 0;
    const lab = (x) => (atStart ? firstUpper(x.ans) : x.ans);
    const cur = (DIST[v.k] || []).map(byAns).filter((x) => x && x.k !== v.k);
    const all = shuffle([v].concat(cur.length === 3 ? cur : distractors(v, 3, units)));
    return { kind: "v", ref: v.k, unit: v.unit, text: v.ctx.text, i: v.ctx.i, len: v.ctx.len, opts: all.map(lab), zh: all.map((x) => x.zh1),
      r: all.indexOf(v), head: v.head, p: v.p, z: v.z, c: v.c, src: v.exNote || App.srcLabel(v.a, v.pn), pick: null };
  }
  const blankText = (it) => it.text.slice(0, it.i) + "______" + it.text.slice(it.i + it.len);

  function reviewItem2(x, n) {
    const i = x.q.indexOf("______");
    const ans = x.o[x.a], v = findVocab(ans), ph = v ? null : findPhrase(ans);
    return { kind: "r", ref: "rv2:" + n, tag: `复习卷 第 ${n + 1} 题`, text: x.q, i, len: 6, opts: x.o.slice(), zh: null, r: x.a,
      head: ans, z: x.z, fix: x.fix, src: "老师的词汇复习卷", link: v ? { v: v.k } : ph ? { ph: ph.id } : null, pick: null };
  }
  const P2 = {
    gen(q) {
      if (rvOn("p2")) return { items: RV.vocab.map(reviewItem2), i: 0, done: false, rv: true };
      const units = scopeOf("p2");
      let vpool = testable(units).filter((v) => !NO_P2.has(v.k)), spool = STRUCT.map(structItem).filter((x) => x && units.includes(x.unit));
      if (q.from === "mistakes") {
        const refs = new Set(App.S.mistakes.filter((m) => m.p === "p2").map((m) => m.ref));
        vpool = App.vocab.filter((v) => refs.has(v.k) && v.ctx);
        spool = STRUCT.map(structItem).filter((x) => x && refs.has(x.ref));
      }
      // 一组 10 题：7 道词汇 + 3 道结构（像试卷一样两类都练到）
      let ns = Math.min(spool.length, q.from === "mistakes" ? Math.max(3, 10 - vpool.length) : 3);
      const nv = Math.min(vpool.length, 10 - ns);
      ns = Math.min(spool.length, 10 - nv);
      const vs = pickW(vpool, nv, (v) => v.k, "p2").map((v) => vocabItem(v, units));
      const ss = pickW(spool, ns, (x) => x.ref, "p2");
      return { items: shuffle(vs.concat(ss)), i: 0, done: false, from: q.from };
    },
    render(s) {
      if (!s.items.length) return `<div class="empty card">错题都练完了</div>`;
      if (s.i >= s.items.length) return summaryHTML("p2", s.items.length, s.items.filter((x) => x.pick === x.r).length, s.items.filter((x) => x.pick !== x.r));
      const it = s.items[s.i], answered = it.pick != null;
      const t = it.text;
      const sent = esc(t.slice(0, it.i)) + `<span class="blank-line">${answered ? esc(it.opts[it.r]) : "&nbsp;"}</span>` + esc(t.slice(it.i + it.len));
      return `<div class="qcard card">
        <div class="q-meta"><span class="num">${s.i + 1} / ${s.items.length}</span><div class="progress"><i style="width:${(s.i / s.items.length) * 100}%"></i></div><span>${it.tag || (it.kind === "s" ? "结构" : "词汇") + " · Unit " + it.unit}</span></div>
        <div class="q-sent">${sent}</div>
        <div class="opts ${answered ? "done" : ""}">
          ${it.opts.map((o, j) => {
            const cls = answered ? (j === it.r ? "right" : j === it.pick ? "wrong" : "") : "";
            return `<button class="opt ${cls}" data-pick="${j}"><span class="L">${"ABCD"[j]}</span>${esc(o)}${answered && it.zh ? `<span class="oz">${esc(it.zh[j])}</span>` : ""}</button>`;
          }).join("")}
        </div>
        ${answered ? `<div class="q-foot">
          <span class="verdict ${it.pick === it.r ? "ok" : "no"}">${it.pick === it.r ? icon.ok + "答对了" : icon.no + "答错了"}</span>
          <span class="spacer"></span>
          ${it.kind === "r" ? (it.link ? `<button class="btn sm" ${it.link.v ? `data-v="${esc(it.link.v)}"` : `data-ph="${esc(it.link.ph)}"`}>考点</button>` : "")
            : `<button class="btn sm" ${it.kind === "s" ? `data-ph="${esc(it.ref)}"` : `data-v="${esc(it.ref)}"`}>考点</button>`}
          <button class="btn primary" data-act="next">${s.i + 1 < s.items.length ? "下一题" : "看结果"}</button>
        </div>
        <div class="explain"><b>${esc(it.head)}</b> ${it.p ? esc(it.p) + " " : ""}${esc(it.z)}${it.c ? `　搭配：${esc(it.c)}` : ""}<br><span class="faint">出自 ${esc(it.src)}</span></div>${fixHTML(it.fix)}` : ""}
      </div>`;
    },
    pick(s, j) {
      const it = s.items[s.i];
      if (it.pick != null) return;
      it.pick = j;
      if (j !== it.r) App.addMistake({ p: "p2", ref: it.ref, q: blankText(it), a: it.opts[it.r], u: it.opts[j] });
      else if (s.from === "mistakes") App.clearMistake("p2", it.ref);
    },
    next(s) {
      s.i++;
      if (s.i >= s.items.length && !s.done) { s.done = true; App.drillDone("p2", s.items.length, s.items.filter((x) => x.pick === x.r).length); }
    },
    key(s, e) {
      if (s.i >= s.items.length) return;
      const it = s.items[s.i];
      const n = "1234".indexOf(e.key) >= 0 ? "1234".indexOf(e.key) : "abcd".indexOf(e.key.toLowerCase());
      if (n >= 0 && n < it.opts.length && it.pick == null && e.key.length === 1) { this.pick(s, n); return true; }
      if (e.key === "Enter" && it.pick != null) { this.next(s); return true; }
    }
  };

  /* ================= Part IV 句子填空 ================= */
  function reviewItem4(x, n) {
    const i = x.s.indexOf("___"), v = findVocab(x.w);
    return { k: "rv4:" + n, vk: v ? v.k : null, ans: x.w, alts: x.alt || [], z: x.zh, zh1: x.zh, p: "", f: v ? v.f : "", fix: x.fix,
      tag: `复习卷 第 ${n + 1} 题`, ctx: { text: x.s.replace("___", x.w), i, len: x.w.length } };
  }
  const P4 = {
    gen(q) {
      if (rvOn("p4")) return { items: RV.spell.map((x, n) => ({ v: reviewItem4(x, n), val: "", ok: null })), i: 0, done: false, rv: true, showLen: App.pref("p4len") === true };
      const units = scopeOf("p4");
      let pool = testable(units).filter((v) => v.single && v.ans.length > 2);
      if (q.from === "mistakes") { const keys = new Set(App.S.mistakes.filter((m) => m.p === "p4").map((m) => m.ref)); pool = App.vocab.filter((v) => keys.has(v.k) && v.ctx); }
      return { items: pickW(pool, 10, (v) => v.k, "p4").map((v) => ({ v, val: "", ok: null })), i: 0, done: false, from: q.from, showLen: App.pref("p4len") === true };
    },
    render(s) {
      if (!s.items.length) return `<div class="empty card">错题都练完了</div>`;
      if (s.i >= s.items.length) return summaryHTML("p4", s.items.length, s.items.filter((x) => x.ok).length, s.items.filter((x) => !x.ok));
      const it = s.items[s.i], v = it.v;
      const t = v.ctx.text, i = v.ctx.i, n = v.ctx.len;
      const pre = v.ans[0];
      const startCap = i === 0;
      const state = it.ok == null ? "" : it.ok ? "ok" : "no";
      return `<div class="qcard card">
        <div class="q-meta"><span class="num">${s.i + 1} / ${s.items.length}</span><div class="progress"><i style="width:${(s.i / s.items.length) * 100}%"></i></div><span>${v.tag || "Unit " + v.unit}</span></div>
        <div class="q-sent">${esc(t.slice(0, i))}<span class="inl ${state}"><span class="pre">${esc(startCap ? pre.toUpperCase() : pre)}</span><input id="p4in" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" size="${Math.max(4, v.ans.length)}" value="${esc(it.val)}" ${it.ok != null ? "readonly" : ""} aria-label="填写单词"></span>${it.ok === false ? `<span class="ans-fix">${esc(v.ans)}</span>` : ""}${esc(t.slice(i + n))}</div>
        <div class="hintline"><span class="tag blue">中文</span><b>${esc(v.z)}</b><span class="faint">${esc(v.p)}</span>${s.showLen ? `<span class="tag">${v.ans.length} 个字母</span>` : ""}</div>
        <div class="q-foot">
          ${it.ok == null ? `<button class="btn sm ghost" data-act="len">${s.showLen ? "隐藏字母数" : "字母数"}</button><span class="spacer"></span><button class="btn sm" data-act="skip">看答案</button><button class="btn primary" data-act="check">提交</button>`
            : `<span class="verdict ${it.ok ? "ok" : "no"}">${it.ok ? icon.ok + "拼写正确" : icon.no + "正确答案：" + esc(v.ans)}</span><span class="spacer"></span>${v.tag ? (v.vk ? `<button class="btn sm" data-v="${esc(v.vk)}">看考点</button>` : "") : `<button class="btn sm" data-v="${esc(v.k)}">看考点</button>`}<button class="btn primary" data-act="next">${s.i + 1 < s.items.length ? "下一题" : "看结果"}</button>`}
        </div>
        ${it.ok != null && v.f ? `<div class="explain">词族：${esc(v.f)}</div>` : ""}
        ${it.ok != null ? fixHTML(v.fix) : ""}
      </div>`;
    },
    check(s, give) {
      const it = s.items[s.i], v = it.v;
      if (it.ok != null) return;
      const inp = document.getElementById("p4in");
      const raw = normAns(inp ? inp.value : "");
      const ans = normAns(v.ans);
      it.val = raw;
      // 只写后半截（首字母已给）或写整个词都算对
      const okAs = (w) => { const a = normAns(w); return raw === a || normAns(v.ans[0] + raw) === a; };
      it.ok = !give && !!raw && [v.ans].concat(v.alts || []).some(okAs);
      const ref = v.tag ? v.vk || v.k : v.k;
      if (!it.ok) App.addMistake({ p: "p4", ref, q: plainBlank(v) + `（${v.ans[0]}…，${v.zh1}）`, a: v.ans, u: give ? "（不会）" : v.ans[0] + raw });
      else if (s.from === "mistakes") App.clearMistake("p4", v.k);
    },
    next(s) { s.i++; if (s.i >= s.items.length && !s.done) { s.done = true; App.drillDone("p4", s.items.length, s.items.filter((x) => x.ok).length); } },
    key(s, e) {
      if (s.i >= s.items.length || e.key !== "Enter") return;
      const it = s.items[s.i];
      if (it.ok == null) this.check(s); else this.next(s);
      return true;
    },
    after() { const i = document.getElementById("p4in"); if (i && !i.readOnly) i.focus({ preventScroll: true }); }
  };

  /* ================= Part III 翻译 ================= */
  const STOP = new Set("the a an and or but of to in on at for with by from as is are was were be been being that this these those it its we our you your i my me he his she her they their them not no so than then there here which who whom what when where how why can could will would should may might must do does did have has had into out up about over just more most very only also too".split(" "));
  const P3 = {
    gen() {
      const units = scopeOf("p3");
      return { items: sample(App.sents.filter((s) => units.includes(s.unit)), 8).map((s) => ({ s, val: "", shown: false, self: null, hint: false })), i: 0, done: false };
    },
    render(s) {
      if (s.i >= s.items.length) return summaryHTML("p3", s.items.length, s.items.filter((x) => x.self === true).length, s.items.filter((x) => x.self !== true));
      const it = s.items[s.i], x = it.s;
      let compare = "";
      if (it.shown) {
        const user = it.val.toLowerCase();
        const words = x.en.split(/(\s+)/);
        let tot = 0, hit = 0;
        const html = words.map((w) => {
          const core = w.toLowerCase().replace(/[^a-z'-]/g, "");
          if (!core || core.length < 3 || STOP.has(core)) return esc(w);
          tot++;
          const ok = user.indexOf(core.slice(0, Math.max(4, core.length - 2))) >= 0;
          if (ok) hit++;
          return `<span class="${ok ? "ok" : "miss"}">${esc(w)}</span>`;
        }).join("");
        compare = `<div class="sh-sec"><h4>参考译文</h4><div class="diff">${html}</div>
          <p class="faint small" style="margin:8px 0 0">实词 ${hit} / ${tot}</p></div>
          <div class="sh-sec"><div class="chips">${x.k.map((k) => `<span class="tag hl">${esc(k)}</span>`).join("")}</div></div>`;
      }
      return `<div class="qcard card">
        <div class="q-meta"><span class="num">${s.i + 1} / ${s.items.length}</span><div class="progress"><i style="width:${(s.i / s.items.length) * 100}%"></i></div><span>Unit ${x.unit}</span></div>
        <div class="q-zh">${esc(x.zh)}</div>
        ${it.hint && !it.shown ? `<div class="chips" style="margin-top:14px">${x.k.map((k) => `<span class="tag hl">${esc(k)}</span>`).join("")}</div>` : ""}
        <textarea class="textarea serif" id="p3in" style="margin-top:18px;font-size:18px" placeholder="在这里写英文译文" ${it.shown ? "readonly" : ""}>${esc(it.val)}</textarea>
        ${compare}
        <div class="q-foot">
          ${!it.shown ? `<button class="btn sm ghost" data-act="hint">${it.hint ? "收起提示" : "提示"}</button><span class="spacer"></span><button class="btn primary" data-act="show">对照答案</button>`
            : it.self == null ? `<span class="spacer"></span><button class="btn red" data-self="0">还要再练</button><button class="btn blue" data-self="1">基本写对了</button>`
            : `<span class="verdict ${it.self ? "ok" : "no"}">${it.self ? icon.ok + "记为正确" : icon.no + "已加入错题本"}</span><span class="spacer"></span><button class="btn sm" data-say="${esc(x.en)}">${icon.speak}朗读</button><button class="btn primary" data-act="next">${s.i + 1 < s.items.length ? "下一句" : "看结果"}</button>`}
        </div>
      </div>`;
    },
    sync(s) { const el = document.getElementById("p3in"); if (el && !s.items[s.i].shown) s.items[s.i].val = el.value; },
    self(s, ok) {
      const it = s.items[s.i];
      it.self = ok;
      if (!ok) App.addMistake({ p: "p3", ref: it.s.id, q: it.s.zh, a: it.s.en, u: it.val || "（未作答）" });
      else App.clearMistake("p3", it.s.id);
    },
    next(s) { s.i++; if (s.i >= s.items.length && !s.done) { s.done = true; App.drillDone("p3", s.items.length, s.items.filter((x) => x.self === true).length); } }
  };

  /* ================= Part V 选词填空 ================= */
  // 复习卷的选词填空：把 [1]…[10] 拆成文字和空
  function reviewCloze(ci) {
    const c = RV.cloze[ci];
    const paras = c.text.split("\n").map((p) => p.split(/\[(\d+)\]/).map((x, j) => (j % 2 ? { b: +x - 1 } : x)));
    return { rev: true, ci, c, paras, bank: c.bank.map((w) => ({ ans: w })), blanks: c.key.map((w, i) => ({ ans: w, k: `rv5:${ci}:${i + 1}` })),
      fills: Array(10).fill(null), active: 0, done: false };
  }
  function renderCloze(s) {
    const c = s.c;
    const blank = (i) => {
      const f = s.fills[i];
      const word = f != null ? s.bank[f].ans : "";
      let cls = f != null ? "filled" : "", extra = "";
      if (s.done) { const right = f != null && s.bank[f].ans === s.blanks[i].ans; cls = right ? "right" : "wrong"; if (!right) extra = ` <span class="fix">${esc(s.blanks[i].ans)}</span>`; }
      if (!s.done && s.active === i) cls += " active";
      return `<button class="blank ${cls}" data-blank="${i}">${i + 1}${word ? ". " + esc(word) : ""}${extra}</button>`;
    };
    const body = s.paras.map((p) => `<p>${p.map((x) => (typeof x === "string" ? esc(x) : blank(x.b))).join("")}</p>`).join("");
    const usedSet = new Set(s.fills.filter((x) => x != null));
    const correct = s.done ? s.fills.filter((f, i) => f != null && s.bank[f].ans === s.blanks[i].ans).length : 0;
    const fixes = s.done && c.fix ? Object.entries(c.fix).map(([n, t]) => fixHTML(`第 ${n} 空：${t}`)).join("") : "";
    return `
      <div class="chips" style="margin-bottom:14px">${RV.cloze.map((x, j) => `<button class="chip ${j === s.ci ? "on" : ""}" data-rvp="${j}">${esc(x.title)}</button>`).join("")}</div>
      <div class="qcard card">
        <div class="q-meta"><span>复习卷 · ${esc(c.title)} · ${esc(App.srcLabel(c.a))}</span></div>
        ${c.note ? `<p class="faint small" style="margin:0 0 12px">${esc(c.note)}</p>` : ""}
        <div class="cloze-text">${body}</div>
        ${fixes}
        ${s.done ? `<div class="q-foot"><span class="verdict ${correct === 10 ? "ok" : "no"}">${correct} / 10</span><span class="spacer"></span><button class="btn" data-rvp="${s.ci}">重做</button><button class="btn primary" data-rvp="${(s.ci + 1) % RV.cloze.length}">下一篇</button></div>` :
        `<div class="q-foot"><span class="spacer"></span><button class="btn sm ghost" data-act="clear">清空</button><button class="btn primary" data-act="submit">提交</button></div>`}
      </div>
      <div class="bank glass ${s.done ? "done" : ""}">
        ${s.bank.map((b, i) => `<button data-bank="${i}" class="${usedSet.has(i) ? "used" : ""}" ${s.done ? "disabled" : ""}><b>${"ABCDEFGHIJKLMNO"[i]}</b><span>${esc(b.ans)}</span></button>`).join("")}
      </div>`;
  }
  // 错题本里显示的那一空：前后各取一小段原文
  function clozeSnippet(s, i) {
    const flat = s.paras.flat();
    const at = flat.findIndex((x) => typeof x !== "string" && x.b === i);
    const before = flat.slice(0, at).map((x) => (typeof x === "string" ? x : "___")).join("").slice(-60);
    const after = flat.slice(at + 1).map((x) => (typeof x === "string" ? x : "___")).join("").slice(0, 40);
    return `${s.c.title} 第 ${i + 1} 空：…${before}______${after}…`;
  }

  const P5 = {
    gen(q) {
      if (rvOn("p5")) return reviewCloze(Math.min(RV.cloze.length - 1, App.num(q && q.rvn != null ? q.rvn : App.pref("rv5n"), 0, 0)));
      const units = scopeOf("p5");
      const ok = (v) => v && !v.x && v.single;
      const arts = shuffle(App.arts.filter((a) => units.includes(a.unit)));
      for (const a of arts) {
        const starts = shuffle(a.paras.map((_, i) => i));
        for (const st0 of starts) {
          let cands = [], j = st0, text = "";
          while (j < a.paras.length) {
            j++;
            text = a.paras.slice(st0, j).map((p) => p.plain).join(" ");
            cands = [];
            a.paras.slice(st0, j).forEach((p) => p.toks.forEach((t) => {
              if (t.t !== "b") return;
              const v = App.vByKey.get(t.x.toLowerCase());
              if (ok(v) && !cands.some((c) => c.k === v.k) && occ(text, v.ans) === 1) cands.push(v);
            }));
            if (cands.length >= 10) break;
          }
          if (cands.length < 10) continue;
          const paras = a.paras.slice(st0, j);
          const words = paras.reduce((n, p) => n + p.plain.split(/\s+/).length, 0);
          if (words > 420 && st0 !== starts[starts.length - 1]) continue;
          let blanks = cands;
          if (cands.length > 10) blanks = Array.from({ length: 10 }, (_, i) => cands[Math.round((i * (cands.length - 1)) / 9)]);
          const used = new Set(cands.map((c) => c.ans));
          const fine = (v) => ok(v) && !v.custom && !used.has(v.ans) && !occ(text, v.ans) && !blanks.some((b) => near(v, b));
          const pool = App.vocab.filter((v) => fine(v) && v.unit === a.unit && v.a !== a.id);
          const pool2 = App.vocab.filter((v) => fine(v) && units.includes(v.unit));
          const dis = [];
          shuffle(blanks).forEach((b) => {
            if (dis.length >= 5) return;
            const same = shuffle(pool.filter((x) => formClass(x) === formClass(b) && !dis.includes(x) && !dis.some((d) => near(d, x))));
            if (same[0]) dis.push(same[0]);
          });
          for (const x of shuffle(pool.concat(pool2))) { if (dis.length >= 5) break; if (!dis.includes(x) && !dis.some((d) => d.ans === x.ans)) dis.push(x); }
          const bank = blanks.concat(dis.slice(0, 5)).sort((x, y) => x.ans.localeCompare(y.ans));
          return { a, paras, blanks, bank, fills: Array(10).fill(null), active: 0, done: false };
        }
      }
      return null;
    },
    render(s) {
      if (s && s.rev) return renderCloze(s);
      if (!s) return `<div class="empty card">这个范围里的课文凑不出 10 个空，换个单元试试。</div>`;
      let bi = 0;
      const blankIdx = new Map(s.blanks.map((b, i) => [b.k, i]));
      const body = s.paras.map((p) => {
        const h = p.toks.map((t) => {
          if (t.t === "fn") return "";
          if (t.t === "b") {
            const i = blankIdx.get(t.x.toLowerCase());
            if (i != null && bi <= i) {
              bi = i + 1;
              const f = s.fills[i];
              const word = f != null ? s.bank[f].ans : "";
              let cls = f != null ? "filled" : "";
              let extra = "";
              if (s.done) { const right = f != null && s.bank[f].ans === s.blanks[i].ans; cls = right ? "right" : "wrong"; if (!right) extra = ` <span class="fix">${esc(s.blanks[i].ans)}</span>`; }
              if (!s.done && s.active === i) cls += " active";
              return `<button class="blank ${cls}" data-blank="${i}">${i + 1}${word ? ". " + esc(word) : ""}${extra}</button>`;
            }
          }
          return esc(t.x);
        }).join("");
        return `<p>${h}</p>`;
      }).join("");
      const usedSet = new Set(s.fills.filter((x) => x != null));
      const correct = s.done ? s.fills.filter((f, i) => f != null && s.bank[f].ans === s.blanks[i].ans).length : 0;
      return `
        <div class="qcard card">
          <div class="cloze-text">${body}</div>
          ${s.done ? `<div class="q-foot"><span class="verdict ${correct === 10 ? "ok" : "no"}">${correct} / 10</span><span class="spacer"></span><button class="btn primary" data-act="new">下一篇</button></div>` :
          `<div class="q-foot"><span class="spacer"></span><button class="btn sm ghost" data-act="clear">清空</button><button class="btn primary" data-act="submit">提交</button></div>`}
        </div>
        <div class="bank glass ${s.done ? "done" : ""}">
          ${s.bank.map((b, i) => `<button data-bank="${i}" class="${usedSet.has(i) ? "used" : ""}" ${s.done ? "disabled" : ""}><b>${"ABCDEFGHIJKLMNO"[i]}</b><span>${esc(b.ans)}</span></button>`).join("")}
        </div>`;
    },
    blank(s, i) {
      if (s.done) return;
      if (s.fills[i] != null) s.fills[i] = null;
      s.active = i;
    },
    bank(s, b) {
      if (s.done || s.fills.includes(b)) return;
      let i = s.active;
      if (i == null || s.fills[i] != null) i = s.fills.indexOf(null);
      if (i < 0) return;
      s.fills[i] = b;
      const nx = s.fills.findIndex((f, k) => f == null && k > i);
      s.active = nx >= 0 ? nx : s.fills.indexOf(null);
    },
    submit(s, force) {
      const left = s.fills.filter((f) => f == null).length;
      if (left && !force) return App.ask(`还有 ${left} 个空没填，确定提交吗？`, "仍然提交", () => { P5.submit(s, true); App.rerender(true); });
      s.done = true;
      let c = 0;
      s.blanks.forEach((b, i) => {
        const f = s.fills[i];
        if (f != null && s.bank[f].ans === b.ans) c++;
        else App.addMistake({ p: "p5", ref: b.k, q: s.rev ? clozeSnippet(s, i) : plainBlank(b), a: b.ans, u: f != null ? s.bank[f].ans : "（未填）" });
      });
      App.drillDone("p5", 10, c);
    }
  };

  /* ================= Part I 听写 ================= */
  function lcsDiff(exp, got) {
    const n = exp.length, m = got.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = exp[i].n === got[j].n ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n && j < m) {
      if (exp[i].n === got[j].n) { out.push(["ok", exp[i].w]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push(["miss", exp[i].w]); i++; }
      else { out.push(["extra", got[j].w]); j++; }
    }
    while (i < n) out.push(["miss", exp[i++].w]);
    while (j < m) out.push(["extra", got[j++].w]);
    return { out, hit: dp[0][0] };
  }
  const words = (t) => (t.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).map((w) => ({ w, n: w.toLowerCase().replace(/’/g, "'") }));
  const P1 = {
    gen() {
      const units = scopeOf("p1");
      const mode = App.pref("p1mode") || "para";
      if (mode === "sent") {
        const s = sample(App.sents.filter((x) => units.includes(x.unit)), 1)[0];
        return { mode, s, val: "", done: false, plays: 0 };
      }
      const paras = [];
      App.arts.filter((a) => units.includes(a.unit)).forEach((a) => a.paras.forEach((p) => {
        const vs = p.vocab.filter((v, i, arr) => !v.x && v.single && arr.indexOf(v) === i && occ(p.plain, v.ans) === 1);
        if (vs.length >= 3 && p.plain.length <= 900) paras.push({ a, p, vs });
      }));
      const pick = sample(paras, 1)[0];
      let vs = pick.vs;
      if (vs.length > 8) vs = Array.from({ length: 8 }, (_, i) => vs[Math.round((i * (vs.length - 1)) / 7)]);
      return { mode, a: pick.a, p: pick.p, blanks: vs, vals: vs.map(() => ""), done: false, plays: 0 };
    },
    render(s) {
      const playing = App.tts.busy;
      const n = s.mode === "sent" ? App.sentencesOf(s.s.en).length : s.p.sents.length;
      const top = `
        <div class="listen">
          <div class="player">
            ${n > 1 ? `<button class="icon-btn" data-act="prevS" aria-label="上一句">${icon.prev}</button>` : ""}
            <button class="play ${playing ? "on" : ""}" data-act="play" aria-label="${playing ? "暂停" : "播放"}">${playing ? icon.pause : icon.play}</button>
            ${n > 1 ? `<button class="icon-btn" data-act="nextS" aria-label="下一句">${icon.next}</button>` : ""}
          </div>
          <span class="p1pos" id="p1pos">${n > 1 ? `${n} 句` : ""}</span>
          <label class="rate-ctl">${icon.wave}<input type="range" min="0.6" max="1.4" step="0.05" value="${App.num(App.S.rate, 1)}" data-act="rate" aria-label="语速"><span class="num">${(+App.S.rate).toFixed(2)}×</span></label>
        </div>`;
      if (s.mode === "sent") {
        let res = "";
        if (s.done) {
          const d = lcsDiff(words(s.s.en), words(s.val));
          const tot = words(s.s.en).length;
          res = `<div class="sh-sec"><h4>对照（绿色写对，红色漏写或拼错，灰色多写）</h4><div class="diff">${d.out.map(([c, w]) => `<span class="${c}">${esc(w)}</span>`).join(" ")}</div>
            <p class="muted small" style="margin:10px 0 0">写对 ${d.hit} / ${tot} 个词。${esc(s.s.zh)}</p></div>`;
        }
        return `<div class="qcard card">${top}
          <textarea class="textarea serif" id="p1in" style="font-size:18px" placeholder="边听边写，可以多播几遍" ${s.done ? "readonly" : ""}>${esc(s.val)}</textarea>
          ${res}
          <div class="q-foot"><span class="spacer"></span>${s.done ? `<button class="btn primary" data-act="new">下一句</button>` : `<button class="btn primary" data-act="submit">提交</button>`}</div>
        </div>`;
      }
      const idx = new Map(s.blanks.map((v, i) => [v.k, i]));
      let seen = new Set();
      const body = s.p.toks.map((t) => {
        if (t.t === "fn") return "";
        if (t.t === "b") {
          const i = idx.get(t.x.toLowerCase());
          if (i != null && !seen.has(i)) {
            seen.add(i);
            const v = s.blanks[i];
            let cls = "";
            if (s.done) cls = normAns(s.vals[i]) === normAns(v.ans) ? "ok" : "no";
            return `<span class="inl ${cls}"><span class="pre">${i + 1}</span><input data-i="${i}" size="${Math.max(5, v.ans.length)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(s.vals[i])}" ${s.done ? "readonly" : ""} aria-label="第 ${i + 1} 空"></span>${s.done && cls === "no" ? `<span class="ans-fix">${esc(v.ans)}</span>` : ""}`;
          }
        }
        return esc(t.x);
      }).join("");
      const c = s.done ? s.blanks.filter((v, i) => normAns(s.vals[i]) === normAns(v.ans)).length : 0;
      return `<div class="qcard card">${top}
        <div class="q-sent" style="font-size:19px;line-height:2.1">${body}</div>
        <div class="q-foot">${s.done ? `<span class="verdict ${c === s.blanks.length ? "ok" : "no"}">写对 ${c} / ${s.blanks.length}</span><span class="spacer"></span><button class="btn primary" data-act="new">换一段</button>`
          : `<span class="spacer"></span><button class="btn primary" data-act="submit">提交</button>`}</div>
      </div>`;
    },
    sync(s) {
      if (s.done) return;
      if (s.mode === "sent") { const el = document.getElementById("p1in"); if (el) s.val = el.value; }
      else document.querySelectorAll(".qcard input[data-i]").forEach((el) => { s.vals[+el.dataset.i] = el.value; });
    },
    play(s, jump) {
      // 只更新按钮，不重绘，避免打断正在输入的空格
      const setBtn = (on) => {
        const b = document.querySelector(".listen .play");
        if (b) { b.innerHTML = on ? icon.pause : icon.play; b.classList.toggle("on", on); b.setAttribute("aria-label", on ? "暂停" : "播放"); }
      };
      const pos = (i, n) => { const el = document.getElementById("p1pos"); if (el && n > 1) el.textContent = `${i + 1} / ${n}`; };
      if (jump) {
        if (App.tts.busy && App.tts.jump(jump)) return;
        s.at = Math.max(0, (s.at || 0) + jump);
      } else if (App.tts.busy) { App.tts.stop(); setBtn(false); return; }
      s.plays++;
      const text = s.mode === "sent" ? s.s.en : s.p.plain;
      App.tts.speak(text, { start: Math.min(s.at || 0, App.sentencesOf(text).length - 1), onsent: (i, n) => { s.at = i; pos(i, n); }, onend: () => { s.at = 0; setBtn(false); }, onstop: () => setBtn(false) });
      setBtn(true);
    },
    submit(s) {
      App.tts.stop();
      s.done = true;
      if (s.mode === "sent") {
        const exp = words(s.s.en), d = lcsDiff(exp, words(s.val));
        const ok = d.hit / exp.length >= 0.85;
        if (!ok) App.addMistake({ p: "p1", ref: s.s.id, q: "整句听写：" + s.s.zh, a: s.s.en, u: s.val || "（未作答）" });
        App.drillDone("p1", 1, ok ? 1 : 0);
      } else {
        let c = 0;
        s.blanks.forEach((v, i) => {
          if (normAns(s.vals[i]) === normAns(v.ans)) c++;
          else App.addMistake({ p: "p1", ref: v.k, q: plainBlank(v), a: v.ans, u: s.vals[i] || "（未填）" });
        });
        App.drillDone("p1", s.blanks.length, c);
      }
    }
  };

  /* ================= Part VI 阅读 ================= */
  const P6 = {
    gen(q) {
      const a = App.artById[q.a] || App.artById[App.pref("p6a")] || App.arts[0];
      App.pref("p6a", a.id);
      const qs = window.STUDY.reading.map((x, i) => Object.assign({ i }, x)).filter((x) => x.a === a.id);
      return { a, qs, picks: qs.map(() => null), done: false, open: !matchMedia("(max-width: 640px)").matches };
    },
    render(s) {
      const c = s.done ? s.qs.filter((q, i) => s.picks[i] === q.r).length : 0;
      return `
        <div class="chips" style="margin-bottom:16px">${App.arts.map((a) => `<button class="chip ${a.id === s.a.id ? "on" : ""}" data-art="${a.id}">U${a.unit} ${esc(a.title.length > 22 ? a.title.slice(0, 20) + "…" : a.title)}</button>`).join("")}</div>
        <div class="passage card">
          <div class="row"><div class="grow"><div class="h-m serif">${esc(s.a.title)}</div><div class="faint small">${esc(s.a.zh)}</div></div><button class="btn sm ghost" data-act="toggle">${s.open ? "收起原文" : "展开原文"}</button></div>
          ${s.open ? `<div class="body" style="margin-top:14px" tabindex="0" role="region" aria-label="原文">${s.a.paras.map((p) => `<p>${s.a.id === "u7a" ? "" : `<b>${p.n}</b>`}${esc(p.plain)}</p>`).join("")}</div>` : ""}
        </div>
        <div class="qcard card">
          ${s.qs.map((q, qi) => `<div class="rq">
            <div class="q"><span class="faint">${qi + 1}.</span> ${esc(q.q)}</div>
            <div class="opts ${s.done ? "done" : ""}">${q.o.map((o, j) => {
              let cls = "";
              if (s.done) cls = j === q.r ? "right" : j === s.picks[qi] ? "wrong" : "";
              else if (s.picks[qi] === j) cls = "pick";
              return `<button class="opt ${cls}" data-q="${qi}" data-o="${j}"><span class="L">${"ABCD"[j]}</span>${esc(o)}</button>`;
            }).join("")}</div>
            ${s.done ? `<div class="explain">${esc(q.why)}</div>` : ""}
          </div>`).join("")}
          <div class="q-foot">${s.done ? `<span class="verdict ${c === s.qs.length ? "ok" : "no"}">答对 ${c} / ${s.qs.length}</span><span class="spacer"></span><a class="btn" href="#/read/${s.a.id}/1">回去精读这篇</a><button class="btn primary" data-act="new">重做</button>`
            : `<span class="spacer"></span><button class="btn primary" data-act="submit">提交答案</button>`}</div>
        </div>`;
    },
    submit(s, force) {
      const left = s.picks.filter((p) => p == null).length;
      if (left && !force) return App.ask(`还有 ${left} 道题没选，确定提交吗？`, "仍然提交", () => { P6.submit(s, true); App.rerender(true); });
      s.done = true;
      let c = 0;
      s.qs.forEach((q, i) => {
        if (s.picks[i] === q.r) c++;
        else App.addMistake({ p: "p6", ref: s.a.id + "-" + q.i, q: q.q, a: q.o[q.r], u: s.picks[i] != null ? q.o[s.picks[i]] : "（未选）" });
      });
      App.drillDone("p6", s.qs.length, c);
    }
  };

  /* ================= 路由 ================= */
  const MODS = { p1: P1, p2: P2, p3: P3, p4: P4, p5: P5, p6: P6 };
  App.drillGen = (pid, q) => MODS[pid].gen(q || {}); // 自动测试用：生成一组题

  function hubHTML() {
    return `
      <div class="page-head"><h1 class="h-l">题型训练</h1></div>
      <div class="drill-hub">
        ${PARTS.map((p) => {
          const d = App.S.drills[p.id];
          return `<a class="drill-card card spec" href="#/drill/${p.id}">
            <div class="dc-top"><span class="dc-num">${p.part.replace(/^Part\s+/, "")}</span><span class="dc-w">${p.w}%</span></div>
            <div><h2><span>${p.name}</span></h2>${["p2", "p4", "p5"].includes(p.id) ? `<span class="dc-rv">含复习卷</span>` : ""}${d ? `<span class="dc-done">${App.num(d.n)} 组，${App.num(d.q) ? Math.round((App.num(d.c) / App.num(d.q)) * 100) : 0}%</span>` : ""}</div>
          </a>`;
        }).join("")}
      </div>`;
  }

  App.views.drill = {
    title: "题型",
    render(params, query) {
      const pid = params[0];
      const M = MODS[pid];
      if (!M) return hubHTML();
      // #/drill/p5?rv=2：直接打开复习卷第 2 篇
      if (query.rv && ["p2", "p4", "p5"].includes(pid)) { App.pref("rv_" + pid, true); if (pid === "p5") App.pref("rv5n", Math.max(0, App.num(query.rv, 1) - 1)); delete st[pid]; }
      if (query.from) App.pref("rv_" + pid, false);
      if (query.from || query.a) { delete st[pid]; }
      if (!(pid in st)) st[pid] = M.gen(query);
      if (query.from || query.a || query.rv) history.replaceState(null, "", "#/drill/" + pid);
      const s = st[pid];
      let extra = "";
      if (pid === "p1") extra = `<div class="seg"><button class="${s.mode === "para" ? "on" : ""}" data-mode="para">段落填空</button><button class="${s.mode === "sent" ? "on" : ""}" data-mode="sent">整句听写</button></div>`;
      if ((pid === "p2" || pid === "p4") && !rvOn(pid)) {
        const n = App.S.mistakes.filter((m) => m.p === pid && !/^rv/.test(m.ref)).length;
        if (n) extra = `<a class="btn sm ${s && s.from === "mistakes" ? "blue" : "ghost"}" href="#/drill/${pid}?from=mistakes">只练错题（${n}）</a>`;
      }
      // 随机出题 / 老师的复习卷
      const rvSeg = ["p2", "p4", "p5"].includes(pid) ? `<div class="seg rv-seg"><button class="${rvOn(pid) ? "" : "on"}" data-rv="0">随机出题</button><button class="${rvOn(pid) ? "on" : ""}" data-rv="1">复习卷</button></div>` : "";
      const scoped = ["p1", "p2", "p3", "p4", "p5"].includes(pid) && !(s && s.from === "mistakes") && !rvOn(pid);
      return `<div class="drill-page">${headHTML(pid, extra)}${rvSeg}${scoped ? scopeHTML(pid) : ""}${M.render(s)}</div>`;
    },
    mount(root, params) {
      const pid = params[0];
      const M = MODS[pid];
      if (!M) return;
      const s = () => st[pid];
      const re = () => App.rerender(true);
      root.addEventListener("click", (e) => {
        const t = e.target;
        const sc = t.closest("[data-scope]");
        if (sc) return toggleScope(pid, +sc.dataset.scope);
        const rvb = t.closest("[data-rv]");
        if (rvb) { App.tts.stop(); App.pref("rv_" + pid, rvb.dataset.rv === "1"); delete st[pid]; return re(); }
        const rvp = t.closest("[data-rvp]");
        if (rvp && pid === "p5") { App.pref("rv5n", +rvp.dataset.rvp); st.p5 = M.gen({ rvn: +rvp.dataset.rvp }); return re(); }
        const md = t.closest("[data-mode]");
        if (md) { App.tts.stop(); App.pref("p1mode", md.dataset.mode); delete st.p1; return re(); }
        const act = t.closest("[data-act]");
        const a = act && act.dataset.act;
        if (a === "new") { App.tts.stop(); st[pid] = M.gen({}); return re(); }
        if (pid === "p2") {
          const pk = t.closest("[data-pick]");
          if (pk) { M.pick(s(), +pk.dataset.pick); return re(); }
          if (a === "next") { M.next(s()); return re(); }
        }
        if (pid === "p4") {
          if (a === "check") { M.check(s()); return re(); }
          if (a === "skip") { M.check(s(), true); return re(); }
          if (a === "next") { M.next(s()); return re(); }
          if (a === "len") { s().showLen = !s().showLen; App.pref("p4len", s().showLen); return re(); }
        }
        if (pid === "p3") {
          M.sync(s());
          if (a === "hint") { s().items[s().i].hint = !s().items[s().i].hint; return re(); }
          if (a === "show") { s().items[s().i].shown = true; return re(); }
          const sf = t.closest("[data-self]");
          if (sf) { M.self(s(), sf.dataset.self === "1"); return re(); }
          if (a === "next") { M.next(s()); return re(); }
        }
        if (pid === "p5" && s()) {
          const b = t.closest("[data-blank]");
          if (b) { M.blank(s(), +b.dataset.blank); return re(); }
          const k = t.closest("[data-bank]");
          if (k) { M.bank(s(), +k.dataset.bank); return re(); }
          if (a === "clear") { s().fills = Array(10).fill(null); s().active = 0; return re(); }
          if (a === "submit") { M.submit(s()); return re(); }
        }
        if (pid === "p1") {
          M.sync(s());
          if (a === "play") return M.play(s());
          if (a === "prevS") return M.play(s(), -1);
          if (a === "nextS") return M.play(s(), 1);
          if (a === "submit") { M.submit(s()); return re(); }
        }
        if (pid === "p6") {
          const ar = t.closest("[data-art]");
          if (ar) { st.p6 = M.gen({ a: ar.dataset.art }); return re(); }
          const op = t.closest("[data-q]");
          if (op && !s().done) { s().picks[+op.dataset.q] = +op.dataset.o; return re(); }
          if (a === "toggle") { s().open = !s().open; return re(); }
          if (a === "submit") { M.submit(s()); return re(); }
        }
      });
      root.addEventListener("input", (e) => {
        if (e.target.dataset.act === "rate") { App.S.rate = +e.target.value; App.save(); const sp = e.target.nextElementSibling; if (sp) sp.textContent = (+e.target.value).toFixed(2) + "×"; return; }
        if (pid === "p1") M.sync(s());
        if (pid === "p3") M.sync(s());
      });
      if (M.after) M.after();
      const party = root.querySelector("[data-celebrate='1']") || (st[pid] && st[pid].done && root.querySelector(".q-foot .verdict.ok"));
      if (party && st[pid] && !st[pid]._party) { st[pid]._party = 1; setTimeout(() => App.confetti(), 200); }
      this._key = (e) => {
        if (App.sheetOpen) return;
        if (M.key) {
          if (e.target.closest("textarea")) return;
          if (e.target.closest("input") && !(pid === "p4" && e.key === "Enter")) return;
          if (M.key(s(), e)) { e.preventDefault(); re(); }
        } else if (pid === "p1" && e.key === "Enter" && e.target.closest("input[data-i]")) {
          const all = Array.from(document.querySelectorAll(".qcard input[data-i]"));
          const nx = all[all.indexOf(e.target) + 1];
          if (nx) nx.focus(); else e.target.blur();
        }
      };
      document.addEventListener("keydown", this._key);
    },
    leave() { App.tts.stop(); if (this._key) document.removeEventListener("keydown", this._key); this._key = null; }
  };
})();
