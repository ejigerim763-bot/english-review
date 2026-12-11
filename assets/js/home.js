/* 首页：今日任务 + 两种复习方式 + 题型分值 */
(function () {
  "use strict";
  const { esc, icon } = App;
  const W = { p1: 10, p2: 15, p3: 10, p4: 10, p5: 10, p6: 5 };

  App.plan = function () {
    const S = App.S, now = Date.now();
    const ids = App.vocab.map((v) => v.id).concat(App.sents.map((s) => s.id));
    let seen = 0, due = 0;
    ids.forEach((id) => { const c = S.cards[id]; if (c) { seen++; if (c.ph === "prob" || c.due <= now) due++; } });
    const fresh = ids.length - seen;
    const days = App.daysLeft();
    const studyDays = Math.max(1, days - 1);
    const newPer = Math.min(fresh, Math.max(Math.min(15, fresh), Math.min(80, Math.ceil(fresh / studyDays))));
    const totalParas = App.arts.reduce((n, a) => n + a.paras.length, 0);
    const readN = Object.values(S.read).reduce((n, r) => n + r.length, 0);
    const unread = totalParas - readN;
    const paraPer = Math.min(unread, Math.max(Math.min(6, unread), Math.ceil(unread / studyDays)));
    const today = App.today();
    const k = App.todayKey();
    if (today.gc == null || today.gp == null) {
      S.log[k] = Object.assign(S.log[k] || {}, { gc: today.gc == null ? Math.min(120, due + newPer) : today.gc, gp: today.gp == null ? paraPer : today.gp });
      App.save();
    }
    const t = App.today();
    // 下一段要读的
    let next = null;
    if (S.last && App.artById[S.last.a]) {
      const a = App.artById[S.last.a];
      const r = S.read[a.id] || [];
      const un = a.paras.find((p) => !r.includes(p.n));
      if (un) next = { a, pn: r.includes(S.last.p) ? un.n : S.last.p };
    }
    if (!next) for (const a of App.arts) { const r = S.read[a.id] || []; const un = a.paras.find((p) => !r.includes(p.n)); if (un) { next = { a, pn: un.n }; break; } }
    // 最该练的题型：练得少、分值高的优先
    const parts = window.STUDY.examParts;
    const pick = parts.slice().sort((x, y) => ((S.drills[x.id] || {}).n || 0) / W[x.id] - ((S.drills[y.id] || {}).n || 0) / W[y.id])[0];
    const mv = App.vocab.filter((v) => App.mastered(v.id)).length;
    const ms = App.sents.filter((s) => App.mastered(s.id)).length;
    let q = 0, c = 0; Object.values(S.drills).forEach((d) => { q += d.q; c += d.c; });
    return { due, fresh, newPer, days, totalParas, readN, unread, today: t, next, pick, mv, ms, q, c, seen, total: ids.length };
  };

  App.views.home = {
    title: "首页",
    mount() { clearTimeout(this._w); this._w = setTimeout(() => App.cardsWarm && App.cardsWarm(), 1200); },
    leave() { clearTimeout(this._w); },
    render() {
      const entry = (href, ic, title, en) => `
        <a class="entry card lg spec" href="${href}">
          <div class="entry-top"><span class="entry-ic">${ic}</span><span class="go">${icon.go}</span></div>
          <div class="entry-main"><div class="entry-t"><span>${title}</span></div><div class="entry-en">${en}</div></div>
        </a>`;
      return `<section class="home">
        ${entry("#/cards", icon.cards, "抽卡复习", "Flashcards")}
        ${entry("#/read", icon.book, "文章精读", "Close reading")}
        ${entry("#/drill", icon.list, "题型训练", "Exam drills")}
      </section>`;
    }
  };
})();
