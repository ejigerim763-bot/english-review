/* 首页：今日任务 + 两种复习方式 + 题型分值 */
(function () {
  "use strict";
  const { esc, icon } = App;
  const W = { p1: 10, p2: 15, p3: 10, p4: 10, p5: 10, p6: 5 };

  App.plan = function () {
    const S = App.S, now = Date.now();
    const ids = App.vocab.map((v) => v.id).concat(App.sents.map((s) => s.id));
    let seen = 0, due = 0;
    ids.forEach((id) => { const c = S.cards[id]; if (c) { seen++; if (c.d <= now) due++; } });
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
    if (S.last) {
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

  const ROMAN = (part) => part.replace(/^Part\s+/, "");

  App.views.home = {
    title: "首页",
    render() {
      const P = App.plan();
      const S = App.S;
      const qd = App.quizDate();
      const now = new Date();
      const t = P.today;
      const cardsDone = (t.cards || 0) >= (t.gc || 1) && t.gc > 0;
      const paraDone = (t.para || 0) >= (t.gp || 1) && t.gp > 0;
      const drillDone = (t.drills || 0) >= 1;
      const doneN = [cardsDone, paraDone, drillDone].filter(Boolean).length;
      const unit = P.days > 1 ? "天后考试" : P.days === 1 ? "明天考试" : "今天考试";
      const cardLine = t.gc > 0
        ? `到期 ${P.due} 张，新卡 ${Math.max(0, (t.gc || 0) - P.due)} 张，已复习 ${t.cards || 0} / ${t.gc}`
        : "卡片都过了一遍，抽空看看收藏和不熟的";
      const next = P.next;
      const paraLine = next ? `从《${esc(next.a.title)}》第 ${next.pn} 段读起，已读 ${t.para || 0} / ${t.gp} 段` : "8 篇课文都读完了，可以回头重读重点句";
      const pick = P.pick;
      const task = (done, ic, title, line, href) => `
        <li><a class="task ${done ? "done" : ""}" href="${href}">
          <span class="task-ic">${done ? icon.check : ic}</span>
          <div><h3>${title}</h3><p>${line}</p></div>
          <span class="chev">${icon.right}</span>
        </a></li>`;
      const sampleWords = App.vocab.filter((v) => !v.x && v.single && v.head.length <= 9);
      const w3 = [sampleWords[7], sampleWords[31], sampleWords[3]].filter(Boolean).map((v) => esc(v.head));

      return `
      <section class="home">
        <div class="hero card spec">
          <div class="hero-row">
            <span class="hero-date">${App.fmtDate(now)}</span>
            <button class="btn sm ghost" data-act="quiz">${icon.cal}改日期</button>
          </div>
          <div class="hero-count">
            <span class="hero-n">${P.days > 1 ? P.days : P.days === 1 ? "1" : "0"}</span>
            <div class="hero-u"><b>${unit}</b><span>${App.fmtDate(qd)} ${App.pad(qd.getHours())}:${App.pad(qd.getMinutes())} 开考</span></div>
          </div>
          <div class="today">
            <div class="today-head"><h2>今天的三件事</h2><span class="today-n">${doneN} / 3</span></div>
            <ol class="tasks">
              ${task(cardsDone, icon.cards, "抽卡复习", cardLine, "#/cards?go=plan")}
              ${task(paraDone, icon.book, "课文精读", paraLine, next ? `#/read/${next.a.id}/${next.pn}` : "#/read")}
              ${task(drillDone, icon.target, `练一组${pick.name}`, `${pick.part}，占 ${pick.w}%`, `#/drill/${pick.id}`)}
            </ol>
          </div>
        </div>
        <div class="tiles">
          <a class="tile tile-cards card spec" href="#/cards">
            <div class="tile-art cards-art" aria-hidden="true">${w3.map((w) => `<span>${w}</span>`).join("")}</div>
            <h3>抽卡复习</h3>
            <p>${App.vocab.length} 个加粗词和 ${App.sents.length} 个重点句，左滑不认识，右滑认识</p>
            <div class="tile-foot"><span class="tag hl">已掌握 ${P.mv + P.ms} / ${P.total}</span><span class="tag">到期 ${P.due}</span></div>
          </a>
          <a class="tile tile-read card spec" href="#/read">
            <div class="tile-art read-art" aria-hidden="true">
              <p>The answer lies in the</p><p><mark>power</mark> of stories. Good</p><p>books <span class="ph">open a window</span></p><p>into other lives.</p>
            </div>
            <h3>文章精读</h3>
            <p>8 篇课文一屏一段，点词看考点，可以逐句朗读</p>
            <div class="tile-foot"><span class="tag blue">已读 ${P.readN} / ${P.totalParas} 段</span></div>
          </a>
        </div>
      </section>

      <section class="sec">
        <div class="sec-head"><h2 class="h-l">题型训练</h2><a class="link" href="#/drill">全部题型${icon.right}</a></div>
        <div class="parts card">
          ${window.STUDY.examParts.map((p) => {
            const d = S.drills[p.id];
            return `<a class="part" href="#/drill/${p.id}">
              <span class="part-id">${ROMAN(p.part)}</span>
              <div><div class="part-name">${p.name}</div><div class="part-scope">${d ? `已练 ${d.n} 组，正确率 ${d.q ? Math.round((d.c / d.q) * 100) : 0}%` : esc(p.desc)}</div></div>
              <div class="part-w"><span class="wbar"><i style="--w:${(p.w / 15) * 100}%"></i></span><span>${p.w}%</span></div>
              <span class="chev">${icon.right}</span>
            </a>`;
          }).join("")}
        </div>
      </section>`;
    },
    mount(root) {
      root.querySelector('[data-act="quiz"]').addEventListener("click", App.quizSheet);
    }
  };
})();
