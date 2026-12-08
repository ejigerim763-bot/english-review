/* 首页：今日任务 + 两种复习方式 + 题型分值 */
(function () {
  "use strict";
  const { esc, icon } = App;
  const W = { p1: 10, p2: 15, p3: 10, p4: 10, p5: 10, p6: 5, p7: 15 };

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
      const head = P.days > 1 ? `还有 ${P.days} 天，今天先做这三件事` : P.days === 1 ? "明天考试，今天把重点过一遍" : "考试就在眼前，最后再看一眼重点";
      const cardLine = t.gc > 0
        ? `到期 ${P.due} 张，新卡 ${Math.max(0, (t.gc || 0) - P.due)} 张；今天已复习 ${t.cards || 0} / ${t.gc} 张`
        : "全部卡片都已经过了一遍，抽空复习收藏和不熟的卡";
      const next = P.next;
      const paraLine = next ? `从《${esc(next.a.title)}》第 ${next.pn} 段读起；今天已读 ${t.para || 0} / ${t.gp} 段` : "8 篇课文都读完了，可以回头重读重点句";
      const pick = P.pick;
      const task = (n, done, title, line, href, cta) => `
        <li><a class="task ${done ? "done" : ""}" href="${href}">
          <span class="task-n">${done ? icon.check : n}</span>
          <div><h3>${title}</h3><p>${line}</p></div>
          <span class="btn sm ${done ? "" : "primary"}">${done ? "再来一组" : cta}</span>
          <span class="chev" aria-hidden="true">${icon.right}</span>
        </a></li>`;
      const acc = P.q ? Math.round((P.c / P.q) * 100) : null;
      const meter = (label, a, b, cls = "") => `
        <div><div class="meter-top"><span>${label}</span><b>${a} / ${b}</b></div><div class="progress ${cls}"><i style="width:${b ? (a / b) * 100 : 0}%"></i></div></div>`;

      return `
      <section class="hero">
        <div class="hero-main glass">
          <div class="eyebrow-date">${App.fmtDate(now)}</div>
          <h1 class="h-xl">${head}</h1>
          <ol class="tasks">
            ${task(1, cardsDone, "抽卡复习", cardLine, "#/cards?go=plan", "开始抽卡")}
            ${task(2, paraDone, "课文精读", paraLine, next ? `#/read/${next.a.id}/${next.pn}` : "#/read", "继续读")}
            ${task(3, drillDone, `练一组 ${pick.part} ${pick.name}`, `占 ${pick.w}%，${esc(pick.desc)}`, `#/drill/${pick.id}`, "去练习")}
          </ol>
        </div>
        <div class="hero-side">
          <div class="pace glass">
            <div class="muted small">距离 Quiz 日</div>
            <div class="pace-big">${P.days}<small>天</small></div>
            <div class="row" style="margin-top:10px">
              <span class="muted small grow">${App.fmtDate(qd)} ${App.pad(qd.getHours())}:${App.pad(qd.getMinutes())}</span>
              <button class="btn sm ghost" data-act="quiz">${icon.edit}改日期</button>
            </div>
          </div>
          <div class="pace glass">
            <div class="meters" style="margin-top:0">
              ${meter("加粗词汇已掌握", P.mv, App.vocab.length, "hl")}
              ${meter("重点句已掌握", P.ms, App.sents.length)}
              ${meter("课文段落已读", P.readN, P.totalParas)}
              <div class="meter-top" style="margin:2px 0 0"><span>题目正确率</span><b>${acc == null ? "还没做题" : acc + "%（" + P.c + " / " + P.q + "）"}</b></div>
            </div>
          </div>
        </div>
      </section>

      <section class="sec">
        <div class="sec-head"><h2 class="h-l">两种复习方式</h2></div>
        <div class="modes">
          <a class="mode glass" href="#/cards">
            <span class="mode-art" aria-hidden="true">Aa</span>
            <h3>抽卡复习</h3>
            <p>只过两样东西：课文里的 ${App.vocab.length} 个加粗词和 ${App.sents.length} 个重点句。认识就右滑，不认识左滑，忘了的会再出现。</p>
            <div class="mode-foot"><span class="tag hl">已掌握 ${P.mv + P.ms} / ${P.total}</span><span class="tag">到期 ${P.due}</span></div>
          </a>
          <a class="mode glass" href="#/read">
            <span class="mode-art" aria-hidden="true">¶</span>
            <h3>文章精读</h3>
            <p>挑一篇课文，一屏只看一段。点任意单词看释义和可能考点，黄色是加粗词，点线是短语，蓝底是重点句。</p>
            <div class="mode-foot"><span class="tag blue">已读 ${P.readN} / ${P.totalParas} 段</span><span class="tag">8 篇课文</span></div>
          </a>
        </div>
      </section>

      <section class="sec">
        <div class="sec-head"><h2 class="h-l">题型与分值</h2><p class="faint small">按考试说明整理，点一行开始练</p></div>
        <div class="parts">
          ${window.STUDY.examParts.map((p) => {
            const d = S.drills[p.id];
            return `<a class="part glass" href="#/drill/${p.id}">
              <span class="part-id">${p.part}</span>
              <div><div class="part-name">${p.name}</div><div class="part-scope">${esc(p.scope)}${d ? `　已练 ${d.n} 组` : ""}</div></div>
              <div class="part-w"><span class="wbar"><i style="width:${(p.w / 15) * 100}%"></i></span><span>${p.w}%</span></div>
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
