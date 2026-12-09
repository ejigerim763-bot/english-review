/* 记忆算法与单词库数据
 *
 * 参考 Anki（SM-2）和墨墨、不背单词一类软件的做法：
 * - 本轮里点“不认识”，隔 3–5 张再出现；点“模糊”，隔 5–8 张再出现；从不连着出现，直到点“认识”。
 * - 点“认识”才在单词库里打勾。这一轮里错过的词，明天一定再复习一次。
 * - 复习间隔按“难度系数”增长：1 天、2 天，再往后约 ×2.5；复习时答错，系数下降、间隔重来。
 * - 每天从已学会的词里随机抽几个来考，答错的取消打勾、重新学。
 * - 离考试不远时，所有已学会的词的下次复习都不会晚于考前一天。
 * - 每天学会了哪些词，都记在单词库里。
 */
(function () {
  "use strict";
  const { DAY, todayKey } = App;
  const S = () => App.S;
  const START_EF = 2.5, MIN_EF = 1.3, MAX_EF = 3.0;
  const SPOT_PER_DAY = 10;

  /* ---------- 日期 ---------- */
  const sod = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const eod = (t = Date.now()) => sod(t) + DAY - 1;
  // 第 n 天后的凌晨 4 点到期；离考试近时不晚于考前一天
  function dueAfter(days) {
    let due = sod() + days * DAY + 4 * 3600e3;
    const qDay = sod(App.quizDate().getTime());
    const cap = qDay - DAY + 4 * 3600e3;
    if (Date.now() < cap && due > cap) due = cap;
    return due;
  }
  App.dueAfter = dueAfter;

  /* ---------- 旧数据迁移（莱特纳盒子 → 新算法） ---------- */
  (function migrate() {
    const cards = S().cards || {};
    const IV = [0, 0.5, 1, 2, 4, 7];
    Object.keys(cards).forEach((id) => {
      const c = cards[id];
      if (c && c.b !== undefined && c.st === undefined) {
        cards[id] = { st: c.b >= 1 ? 2 : 1, known: c.b >= 1, ivl: Math.max(1, Math.round(IV[c.b] || 1)), ef: START_EF, due: c.d || 0, reps: c.n || 0, lapses: c.l || 0, seen: c.d || 0 };
      }
    });
    const s = S();
    s.wlog = s.wlog || {};
    s.wedit = s.wedit || {};
    s.custom = s.custom || [];
    s.hidden = s.hidden || [];
  })();

  /* ---------- 单词库：修改、自定义词、隐藏 ---------- */
  const vmap = App.vByKey;
  App.vocab.forEach((v) => { v._orig = { z: v.z, p: v.p, c: v.c, t: v.t }; });
  function applyEdit(v) {
    const e = S().wedit[v.k];
    Object.assign(v, v._orig || {}, e || {});
    v.zh1 = String(v.z || "").split(/[，；,;]/)[0];
    v.edited = !!e;
  }
  function addCustomObj(cw) {
    const v = { id: "w:" + cw.k, k: cw.k, p: cw.p || "", z: cw.z || "", l: cw.w, head: cw.w, surf: cw.w, ans: cw.w, single: !/\s/.test(cw.w), custom: true, ex: cw.ex || "", c: cw.c || "", t: cw.t || "" };
    v._orig = { z: v.z, p: v.p, c: v.c, t: v.t };
    v.zh1 = v.z.split(/[，；,;]/)[0];
    App.vocab.push(v); vmap.set(v.k, v);
    return v;
  }
  S().custom = S().custom.filter((cw) => cw && cw.k && !vmap.has(cw.k)); // 不能覆盖讲义里的词
  S().custom.forEach(addCustomObj);
  App.vocab.forEach(applyEdit);

  const W = (App.words = {
    isHidden: (id) => S().hidden.includes(id),
    setHidden(id, on) { const h = S().hidden, i = h.indexOf(id); if (on && i < 0) h.push(id); if (!on && i >= 0) h.splice(i, 1); App.save(); },
    edit(k, data) {
      const v = vmap.get(k); if (!v) return;
      if (v.custom) { const cw = S().custom.find((x) => x.k === k); Object.assign(cw, data); v._orig = Object.assign({}, v._orig, data); }
      else {
        const e = {};
        ["z", "p", "c", "t"].forEach((f) => { if (data[f] != null && data[f] !== (v._orig[f] || "")) e[f] = data[f]; });
        if (Object.keys(e).length) S().wedit[k] = e; else delete S().wedit[k];
      }
      applyEdit(v); App.save();
    },
    restore(k) { delete S().wedit[k]; const v = vmap.get(k); v && applyEdit(v); App.save(); },
    add(w, p, z, ex) {
      w = String(w).trim().replace(/\s+/g, " ");
      if (!w) return { err: "先写单词" };
      const k = w.toLowerCase();
      if (vmap.has(k)) return { err: "单词库里已经有 " + w };
      const cw = { k, w, p: p.trim(), z: z.trim(), ex: (ex || "").trim(), t0: Date.now() };
      S().custom.push(cw);
      const v = addCustomObj(cw);
      App.save();
      return { v };
    },
    remove(k) {
      const v = vmap.get(k); if (!v || !v.custom) return;
      S().custom = S().custom.filter((x) => x.k !== k);
      App.vocab.splice(App.vocab.indexOf(v), 1); vmap.delete(k);
      delete S().cards[v.id];
      App.save();
    }
  });

  /* ---------- 卡片状态 ---------- */
  const st = (id) => S().cards[id];
  App.cardState = st;
  App.mastered = (id) => { const c = st(id); return !!c && !!c.known; };
  App.isDue = (id, t = Date.now()) => { const c = st(id); return !!c && c.st === 2 && c.due <= t; };

  function dayLog(k = todayKey()) { const L = S().wlog; return (L[k] = L[k] || { n: [], r: [], rev: 0, spot: 0 }); }
  App.srs = { dayLog, sod, eod };

  // 打勾：记进今天的“学会”名单（第一次学会记在 n，忘了又学会记在 r）
  function tick(id, c, first) {
    c.known = true;
    const L = dayLog();
    const arr = first ? L.n : L.r;
    if (!L.n.includes(id) && !L.r.includes(id)) arr.push(id);
    c.kd = todayKey();
  }

  /* 评分：r = 0 不认识，1 模糊，2 认识
   * info.failed：这一轮里它是不是错过；info.kind：new / review / learn / spot */
  App.srs.rate = (id, r, info = {}) => {
    const now = Date.now();
    const s = S();
    let c = s.cards[id];
    const isNew = !c;
    if (!c) c = s.cards[id] = { st: 1, known: false, ivl: 0, ef: START_EF, due: now, reps: 0, lapses: 0 };
    c.reps++; c.seen = now;
    App.log("cards");
    if (r === 2) {
      const wasKnown = c.known, everKnown = c.st === 2 || !!c.kd;
      if (info.failed) {
        c.ivl = 1; // 这一轮错过：明天再来
      } else if (info.kind === "spot") {
        dayLog().spot++;
        if (c.due < now) { c.ivl = Math.max(c.ivl + 1, Math.round(c.ivl * c.ef)); c.due = dueAfter(c.ivl); }
      } else if (isNew || c.st !== 2) {
        c.ivl = 2; // 一眼就认识的新词，隔一天抽查
      } else {
        c.ivl = Math.max(c.ivl + 1, Math.round(c.ivl * c.ef * (0.95 + Math.random() * 0.1)));
        c.ef = Math.min(MAX_EF, c.ef + 0.05);
      }
      if (info.failed || info.kind !== "spot" || !c.due) c.due = dueAfter(c.ivl);
      if (c.st === 2 && info.kind !== "spot") dayLog().rev++;
      c.st = 2;
      if (!wasKnown) tick(id, c, !everKnown);
    } else {
      if (!info.failed) {
        if (c.st === 2) { c.lapses++; c.ef = Math.max(MIN_EF, c.ef - (r === 0 ? 0.2 : 0.15)); }
        else c.ef = Math.max(MIN_EF, c.ef - (r === 0 ? 0.1 : 0.05));
        if (info.kind === "spot") dayLog().spot++;
      }
      c.known = false; // 取消打勾，本轮认识后再打回来
      c.st = 1; c.due = now;
    }
    App.save();
    return c;
  };

  // 在单词库里手动打勾 / 取消
  App.srs.setKnown = (id, on) => {
    const s = S();
    let c = s.cards[id];
    if (on) {
      const first = !c || (c.st !== 2 && !c.kd);
      if (!c) c = s.cards[id] = { st: 2, known: false, ivl: 2, ef: START_EF, due: 0, reps: 0, lapses: 0 };
      c.st = 2; c.ivl = Math.max(2, c.ivl || 0); c.due = dueAfter(c.ivl);
      if (!c.known) tick(id, c, first);
    } else if (c) { c.known = false; c.st = 1; c.due = Date.now(); }
    App.save();
  };
  App.srs.reset = (id) => { delete S().cards[id]; App.save(); };

  /* ---------- 组一轮 ----------
   * 顺序：上次没学完的 → 今天到期的复习 → 随机抽查已学会的 → 新词，总数是“每组张数” */
  App.srs.buildRound = (ids, o) => {
    const now = Date.now(), end = eod();
    const size = o.size === "all" ? ids.length : +o.size || 20;
    const kind = {};
    const L = dayLog();
    if (o.order === "weak" || o.order === "star") {
      const q = App.shuffle(o.order === "weak" ? ids.filter((id) => { const c = st(id); return c && (c.lapses > 0 || c.st === 1 || c.ef < START_EF); }) : ids).slice(0, size);
      q.forEach((id) => { kind[id] = st(id) ? "review" : "new"; });
      return { queue: q, kind };
    }
    const learn = ids.filter((id) => { const c = st(id); return c && c.st === 1; }).sort((a, b) => st(a).seen - st(b).seen);
    const due = ids.filter((id) => { const c = st(id); return c && c.st === 2 && c.due <= end; }).sort((a, b) => st(a).due - st(b).due);
    let fresh = ids.filter((id) => !st(id));
    if (o.order === "random") fresh = App.shuffle(fresh);
    const reviewedToday = (c) => c.seen && c.seen >= sod();
    const spotPool = ids.filter((id) => { const c = st(id); return c && c.known && c.due > end && !reviewedToday(c); });
    const spotN = Math.min(Math.max(0, SPOT_PER_DAY - L.spot), spotPool.length, Math.max(2, Math.round(size / 6)));
    const spots = App.sample(spotPool, spotN);
    const q = [];
    const push = (arr, k) => arr.forEach((id) => { if (q.length < size && !kind[id]) { q.push(id); kind[id] = k; } });
    push(learn, "learn");
    push(o.order === "random" ? App.shuffle(due) : due, "review");
    const room = size - q.length;
    const spotTake = spots.slice(0, Math.min(spots.length, Math.max(1, Math.floor(room / 4))));
    const tail = [];
    fresh.forEach((id) => { if (q.length + tail.length + spotTake.length < size) { tail.push(id); kind[id] = "new"; } });
    // 抽查的词均匀插进新词里
    spotTake.forEach((id, j) => { kind[id] = "spot"; tail.splice(Math.round(((j + 1) * tail.length) / (spotTake.length + 1)) + j, 0, id); });
    return { queue: q.concat(tail), kind };
  };
  // 本轮没有别的卡可隔开时，找一个已学会的词来当“隔板”（顺便抽查）
  App.srs.filler = (ids, exclude) => {
    const pool = ids.filter((id) => { const c = st(id); return c && c.known && !exclude.has(id); });
    return pool.length ? pool[(Math.random() * pool.length) | 0] : null;
  };

  /* ---------- 统计 ---------- */
  App.srs.stats = (ids) => {
    const end = eod(), tomorrowEnd = end + DAY;
    let known = 0, learning = 0, fresh = 0, dueToday = 0, dueTomorrow = 0;
    ids.forEach((id) => {
      const c = st(id);
      if (!c) { fresh++; return; }
      if (c.known) known++; else learning++;
      if (c.st === 1 || c.due <= end) dueToday++;
      else if (c.due <= tomorrowEnd) dueTomorrow++;
    });
    return { known, learning, fresh, dueToday, dueTomorrow, total: ids.length };
  };
})();
