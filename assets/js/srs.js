/* 记忆算法与单词库数据
 *
 * 长期安排用 FSRS-6（Anki 现在的默认算法，墨墨背单词团队参与开发），参数用官方默认值：
 *   每个词有“稳定度 S”（多少天后记住的概率降到 90%）和“难度 D”（1–10），
 *   每次测验后按公式更新，下次复习定在记住概率降到 90% 的那天。
 *
 * 在此之上加了本站的规则：
 *   1. 一轮里第一次见到就点“不认识”或“模糊”的词，本轮之后还要再点两次“认识”才放行；
 *      中途又点“不认识”，就重新要求两次。这些词不会随机连着出现。
 *   2. 这样的词本轮结束后仍是“没学会”，进入考察期；之后的测验里，要有两次（不同的天）
 *      第一眼就认识，才在单词库里打勾。
 *   3. 已学会的词复习时答错，取消打勾，同样进入考察期。
 *   4. 每天从已学会的词里随机抽几个来考；离考试近时，下次复习不晚于考前一天。
 *   5. 认出来花了多久也算进去：翻面前想得很快记为“很熟”，想了很久记为“吃力”（FSRS 的 Easy / Hard），
 *      间隔随之拉长或缩短。
 *   6. 复习顺序按“考试那天还记得的概率”从低到高；答错的词当天 3 小时后再练一次。
 *   7. 每一轮给新词留三到五成名额，旧词再多也照样学新词；复习、再学、新词、抽查均匀混在一起出。
 */
(function () {
  "use strict";
  const { DAY, todayKey } = App;
  const S = () => App.S;
  const SPOT_PER_DAY = 10;
  const RETENTION = 0.9;

  /* ---------- FSRS-6 ---------- */
  const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
  const DECAY = -W[20], FACTOR = Math.pow(0.9, 1 / DECAY) - 1;
  const clampD = (d) => Math.min(10, Math.max(1, d));
  const D0 = (g) => clampD(W[4] - Math.exp(W[5] * (g - 1)) + 1);
  const S0 = (g) => W[g - 1];
  const Rt = (t, s) => Math.pow(1 + (FACTOR * t) / s, DECAY);
  const intervalOf = (s) => (s / FACTOR) * (Math.pow(RETENTION, 1 / DECAY) - 1);
  function nextD(d, g) {
    const dd = -W[6] * (g - 3);
    const d1 = d + (dd * (10 - d)) / 9;
    return clampD(W[7] * D0(4) + (1 - W[7]) * d1);
  }
  function sRecall(d, s, r, g) {
    const hard = g === 2 ? W[15] : 1, easy = g === 4 ? W[16] : 1;
    return s * (Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy + 1);
  }
  function sForget(d, s, r) {
    return Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
  }
  const sSameDay = (s, g) => s * Math.exp(W[17] * (g - 3 + W[18])) * Math.pow(s, -W[19]);
  // 更新记忆状态。g 是 FSRS 评分：1 忘了，2 吃力，3 认识，4 很熟；pass：这一次算不算想起来了。
  // “模糊”按没想起来算（pass = false），难度却只按 2 加，比“不认识”罚得轻
  function fsrs(c, g, now, pass = g >= 2) {
    if (!c.s) { c.s = S0(pass ? g : 1); c.d = D0(g); c.last = now; return; }
    const days = Math.max(0, (now - (c.last || now)) / DAY);
    const sameDay = App.todayKey(new Date(c.last || 0)) === App.todayKey(new Date(now));
    if (sameDay) c.s = Math.max(0.05, sSameDay(c.s, pass ? g : 1));
    else {
      const r = Rt(days, c.s);
      c.s = pass ? sRecall(c.d, c.s, r, g) : sForget(c.d, c.s, r);
    }
    c.d = nextD(c.d, g);
    c.last = now;
  }
  App.fsrs = { W, Rt, intervalOf, D0, S0 };

  /* ---------- 日期 ---------- */
  const sod = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const eod = (t = Date.now()) => sod(t) + DAY - 1;
  // 第 n 天后的凌晨 4 点到期；离考试近时不晚于考前一天
  function dueAfter(days) {
    let due = sod() + days * DAY + 4 * 3600e3;
    const cap = sod(App.quizDate().getTime()) - DAY + 4 * 3600e3;
    if (Date.now() < cap && due > cap) due = cap;
    return due;
  }
  App.dueAfter = dueAfter;
  // 按稳定度算下一次间隔（天），超过 2.5 天加一点随机，避免一大批词挤在同一天
  function daysFor(s) {
    let ivl = Math.max(1, Math.round(intervalOf(s)));
    if (ivl > 2) ivl = Math.max(2, Math.round(ivl * (0.95 + Math.random() * 0.1)));
    return ivl;
  }

  /* ---------- 旧数据迁移 ---------- */
  (function migrate() {
    const cards = S().cards || {};
    const IV = [0, 0.5, 1, 2, 4, 7];
    Object.keys(cards).forEach((id) => {
      let c = cards[id];
      if (!c) return;
      if (c.b !== undefined && c.st === undefined) c = { st: c.b >= 1 ? 2 : 1, known: c.b >= 1, ivl: Math.max(1, Math.round(IV[c.b] || 1)), ef: 2.5, due: c.d || 0, reps: c.n || 0, lapses: c.l || 0, seen: c.d || 0 };
      if (c.ph === undefined) {
        const known = !!c.known;
        cards[id] = { ph: known ? "rev" : "prob", known, ok: 0, s: known ? Math.max(1, c.ivl || 1) : 0.5, d: known ? clampD(5 - ((c.ef || 2.5) - 2.5) * 4) : 6.5, last: c.seen || Date.now(), due: c.due || Date.now(), reps: c.reps || 0, lapses: c.lapses || 0, seen: c.seen || 0 };
        if (c.kd) cards[id].kd = c.kd;
      }
    });
    const s = S();
    s.wlog = s.wlog || {}; s.wedit = s.wedit || {}; s.custom = s.custom || []; s.hidden = s.hidden || [];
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

  /* ---------- 讲义删掉的内容（比如 Unit 8）：清掉对应的学习记录 ---------- */
  (function prune() {
    const s = S();
    const has = (id) => !!App.cardById(id);
    const before = JSON.stringify([Object.keys(s.cards).length, s.stars.length, s.hidden.length, s.mistakes.length]);
    Object.keys(s.cards).forEach((id) => { if (!has(id)) delete s.cards[id]; });
    s.stars = s.stars.filter(has);
    s.hidden = s.hidden.filter(has);
    Object.values(s.wlog).forEach((l) => { if (l && Array.isArray(l.n)) { l.n = l.n.filter(has); l.r = (l.r || []).filter(has); } });
    s.mistakes = s.mistakes.filter((m) => {
      if (m.p === "p6") return !!App.artById[String(m.ref).split("-")[0]];
      if (/^s:/.test(m.ref)) return has(m.ref);
      if (/^p:/.test(m.ref)) return !!App.phById[m.ref]; // 结构题
      if (/^rv\d/.test(m.ref)) return true; // 老师复习卷里的题
      return vmap.has(m.ref);
    });
    if (JSON.stringify([Object.keys(s.cards).length, s.stars.length, s.hidden.length, s.mistakes.length]) !== before) App.save();
  })();

  App.words = {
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
      if (!/^[A-Za-z][A-Za-z0-9 '’-]{0,40}$/.test(w)) return { err: "单词只能包含英文字母、空格、连字符和撇号" };
      const k = w.toLowerCase();
      if (vmap.has(k)) return { err: "单词库里已经有 " + w };
      const cw = { k, w, p: String(p || "").trim().slice(0, 20), z: String(z || "").trim().slice(0, 300), ex: String(ex || "").trim().slice(0, 400), t0: Date.now() };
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
  };

  /* ---------- 卡片状态 ---------- */
  const st = (id) => S().cards[id];
  App.cardState = st;
  App.mastered = (id) => { const c = st(id); return !!c && !!c.known; };
  App.isDue = (id, t = Date.now()) => { const c = st(id); return !!c && c.due <= t; };
  App.isLeech = (id) => { const c = st(id); return !!c && (c.lapses >= 2 || c.d >= 8); }; // 单词库里的“易错”

  function dayLog(k = todayKey()) { const L = S().wlog; return (L[k] = L[k] || { n: [], r: [], rev: 0, spot: 0 }); }
  App.srs = { dayLog, sod, eod };

  // 打勾：记进今天的“学会”名单（第一次学会记在 n，忘了又学会记在 r）
  function tick(id, c) {
    const first = !c.kd;
    c.known = true; c.ph = "rev"; c.ok = 0;
    const L = dayLog();
    if (!L.n.includes(id) && !L.r.includes(id)) (first ? L.n : L.r).push(id);
    c.kd = todayKey();
  }
  function blank(now) { return { ph: "prob", known: false, ok: 0, s: 0, d: 0, last: 0, due: now, reps: 0, lapses: 0 }; }

  /* 一轮里第一次见到这张卡时的评分：r = 0 不认识，1 模糊，2 认识
   * 返回 { pass: 这一轮是否直接放行 } */
  App.srs.first = (id, r, kind, g = 3) => {
    const now = Date.now();
    const s = S();
    const isNew = !s.cards[id];
    const c = s.cards[id] || (s.cards[id] = blank(now));
    c.reps++; c.seen = now;
    App.log("cards");
    const early = kind === "spot" && c.due > eod(); // 提前抽查的，认识就不改安排
    const today = todayKey();
    if (r === 2) {
      if (!early) fsrs(c, g, now);
      if (isNew) { tick(id, c); c.due = dueAfter(daysFor(c.s)); }
      else if (c.ph === "prob") {
        // 考察期：每天最多记一次；今天刚答错过的，今天再认出来也不算（要隔天还记得）
        if (c.fd !== today && c.od !== today) { c.ok = (c.ok || 0) + 1; c.od = today; }
        if (c.ok >= 2) { tick(id, c); c.due = dueAfter(daysFor(c.s)); }
        else c.due = dueAfter(1); // 明天再考一次
      } else if (!early) { c.due = dueAfter(daysFor(c.s)); dayLog().rev++; }
      if (kind === "spot") dayLog().spot++;
      App.save();
      return { pass: true };
    }
    fsrs(c, r === 0 ? 1 : 2, now, false);
    if (c.known) c.lapses++;
    if (kind === "spot") dayLog().spot++;
    c.known = false; c.ph = "prob"; c.ok = 0; c.fd = today;
    c.due = now; // 中途退出的话，下一轮先出现
    App.save();
    return { pass: false };
  };
  // 本轮错过的词达到要求、离开这一轮：仍是没学会，明天再考
  // 本轮错过、补够了次数的词：3 小时后再练一次（当天还来得及的话），否则明天。当天的再练不计入“两次一眼认出”
  App.srs.leaveRound = (id) => {
    const c = st(id);
    if (!c || c.known) return;
    const soon = Date.now() + 3 * 3600e3;
    c.due = soon < eod() ? soon : dueAfter(1);
    App.save();
  };
  // 后面几次出现只记次数，不改长期安排
  App.srs.again = (id) => { const c = st(id); if (c) { c.reps++; c.seen = Date.now(); App.log("cards"); App.save(); } };

  // 在单词库里手动打勾 / 取消
  App.srs.setKnown = (id, on) => {
    const s = S(), now = Date.now();
    let c = s.cards[id];
    if (on) {
      if (!c) c = s.cards[id] = blank(now);
      if (!c.s) { c.s = S0(3); c.d = D0(3); c.last = now; }
      if (!c.known) tick(id, c);
      c.due = dueAfter(daysFor(c.s));
    } else if (c) {
      c.known = false; c.ph = "prob"; c.ok = 0; c.due = now;
      // 今天刚打的勾又取消（多半是点错了）：从今天的“学会”记录里拿掉
      const L = dayLog(), i = L.n.indexOf(id), j = L.r.indexOf(id);
      if (i >= 0) { L.n.splice(i, 1); delete c.kd; }
      if (j >= 0) L.r.splice(j, 1);
    }
    App.save();
  };
  App.srs.reset = (id) => { delete S().cards[id]; App.save(); };

  /* ---------- 组一轮 ----------
   * 顺序：考察期里今天该考的 → 今天到期的复习 → 新词，随机抽查的已学会词穿插在新词中间 */
  App.srs.buildRound = (ids, o) => {
    const end = eod();
    const size = o.size === "all" ? ids.length : +o.size || 20;
    const kind = {};
    const L = dayLog();
    if (o.order === "weak" || o.order === "star") {
      const q = App.shuffle(o.order === "weak" ? ids.filter((id) => { const c = st(id); return c && (c.lapses > 0 || c.ph === "prob" || c.d > 7); }) : ids).slice(0, size);
      q.forEach((id) => { kind[id] = st(id) ? (st(id).ph === "prob" ? "learn" : "review") : "new"; });
      return { queue: q, kind };
    }
    // 考察期的词按到期时刻算（不是“今天之内”）：当天答错的要过 3 小时才回来，不会下一轮就又占满名额
    const now = Date.now();
    const learn = ids.filter((id) => { const c = st(id); return c && c.ph === "prob" && c.due <= now; }).sort((a, b) => st(a).due - st(b).due);
    const due = ids.filter((id) => { const c = st(id); return c && c.ph === "rev" && c.due <= end; }).sort((a, b) => examRecall(a) - examRecall(b));
    let fresh = ids.filter((id) => !st(id));
    if (o.order === "random") fresh = App.shuffle(fresh);
    else {
      // 按课文顺序，但不出题的缩写、专有名词（TTFN、LOL 等）放最后；每 4 个词穿插 1 个重点句
      const card = (id) => App.cardById(id);
      // 老师复习资料里考到的词先出，其余按课文顺序
      const ws = fresh.filter((id) => id[0] === "w" && !card(id).x);
      const words = ws.filter((id) => card(id).rv).concat(ws.filter((id) => !card(id).rv)), extra = fresh.filter((id) => id[0] === "w" && card(id).x);
      const sents = fresh.filter((id) => id[0] === "s");
      const mixed = [];
      words.forEach((id, i) => { mixed.push(id); if (i % 4 === 3 && sents.length) mixed.push(sents.shift()); });
      fresh = mixed.concat(sents, extra);
    }
    const reviewedToday = (c) => c.seen && c.seen >= sod();
    const spotPool = ids.filter((id) => { const c = st(id); return c && c.known && c.due > end && !reviewedToday(c); });
    const spots = App.sample(spotPool, Math.min(Math.max(0, SPOT_PER_DAY - L.spot), spotPool.length));
    const dueList = o.order === "random" ? App.shuffle(due) : due;

    /* 每一轮的名额：
     * - 新词保底：只要还有没学的词，就留出三到五成给新词（没学的越多、积压越少，比例越高）。
     *   不会的词再多，也不会一直卡在旧词里；没轮到的旧词仍然到期，按紧急程度排进后面几轮。
     * - 旧词里，答错过的（考察期）和到期复习按各自数量的比例分，各自先取最急的。
     * - 抽查已学会的词约占一成。旧词不够就用新词补满，新词不够就用旧词补满。 */
    const backlog = learn.length + dueList.length;
    const nSpot = Math.min(spots.length, backlog || fresh.length ? Math.max(1, Math.round(size * 0.1)) : size);
    const room = Math.max(0, size - nSpot);
    let nNew = 0;
    if (fresh.length) {
      const share = backlog ? Math.min(0.5, Math.max(0.3, fresh.length / (fresh.length + backlog))) : 1;
      nNew = Math.min(fresh.length, Math.max(1, Math.round(room * share)));
    }
    const nOld = Math.min(backlog, room - nNew);
    nNew = Math.min(fresh.length, room - nOld);
    let nLearn = Math.min(learn.length, Math.round((nOld * learn.length) / Math.max(1, backlog)));
    const nDue = Math.min(dueList.length, nOld - nLearn);
    nLearn = Math.min(learn.length, nOld - nDue);

    // 各类均匀分散到整轮里（不是先复习、后新词）：每类按自己的数量等距排开，再加一点随机抖动
    const groups = [[learn.slice(0, nLearn), "learn"], [dueList.slice(0, nDue), "review"], [fresh.slice(0, nNew), "new"], [spots.slice(0, nSpot), "spot"]];
    const slots = [];
    groups.forEach(([arr, k], gi) => arr.forEach((id, j) => {
      if (kind[id]) return;
      kind[id] = k;
      slots.push({ id, gi, pos: (j + 0.5 + (Math.random() - 0.5) * 0.6) / arr.length });
    }));
    slots.sort((x, y) => x.pos - y.pos || x.gi - y.gi);
    return { queue: slots.map((x) => x.id), kind };
  };
  // 本轮没有别的卡可以隔开时，找一个已学会的词当“隔板”（顺便抽查）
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
      if (c.due <= end) dueToday++;
      else if (c.due <= tomorrowEnd) dueTomorrow++;
    });
    return { known, learning, fresh, dueToday, dueTomorrow, total: ids.length };
  };
  // 记住的概率（给单词库显示用）
  App.srs.recall = (id) => { const c = st(id); if (!c || !c.s) return null; return Rt(Math.max(0, (Date.now() - c.last) / DAY), c.s); };
  // 考试那天（已经考过就按现在）还记得的概率；没学过的按 0
  function examRecall(id) {
    const c = st(id);
    if (!c || !c.s) return 0;
    const t = Math.max(Date.now(), App.quizDate().getTime());
    return Rt(Math.max(0, (t - c.last) / DAY), c.s);
  }
  App.srs.examRecall = examRecall;
  App.srs.expected = (ids) => ids.reduce((n, id) => n + examRecall(id), 0);
})();
