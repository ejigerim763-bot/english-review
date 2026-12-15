/* 单词库：每个加粗词的学习状态、每天学会的记录、修改与自定义 */
(function () {
  "use strict";
  const { esc, icon, $ } = App;
  let day = null; // 选中的日期（只看那天学会的词）
  let q = "";      // 搜索

  const stateOf = (id) => { const c = App.cardState(id); return !c ? "new" : c.known ? "known" : "learning"; };
  const STATE_LABEL = { new: "没学", learning: "考察中", known: "已学会" };
  const hard = App.isLeech;
  const fmtDay = (k) => { const [y, m, d] = k.split("-").map(Number); return `${m}月${d}日`; };
  const keyOf = (t) => App.todayKey(new Date(t));
  const unitPref = () => { const u = App.pref("wu") || "all"; return ["all", "custom", "rv"].includes(u) || App.units.includes(+u) ? u : "all"; };

  function heat() {
    const L = App.S.wlog;
    const cells = [];
    for (let i = 20; i >= 0; i--) {
      const k = keyOf(Date.now() - i * App.DAY);
      const n = L[k] ? L[k].n.concat(L[k].r).filter((id) => id[0] === "w").length : 0;
      const lv = n === 0 ? 0 : n < 5 ? 1 : n < 15 ? 2 : 3;
      cells.push(`<button class="cell lv${lv} ${i === 0 ? "today" : ""} ${day === k ? "sel" : ""}" data-day="${k}" aria-label="${fmtDay(k)} 学会 ${n} 个"></button>`);
    }
    return cells.join("");
  }

  function rowHTML(v) {
    const s = stateOf(v.id), hidden = App.words.isHidden(v.id);
    const ipa = App.ipa(v.head);
    return `<div class="wrow ${hidden ? "hidden" : ""}">
      <button class="tick ${s} ${s === "learning" && (App.cardState(v.id).ok || 0) >= 1 ? "half" : ""}" data-tick="${v.id}" aria-label="${STATE_LABEL[s]}，点按${s === "known" ? "取消打勾" : "打勾"}">${s === "known" ? icon.check : ""}</button>
      <button class="wmain" data-edit="${esc(v.k)}">
        <span class="ww">${esc(v.head)}</span>${ipa ? `<span class="wipa">${esc(ipa)}</span>` : ""}
        <span class="wz">${esc(v.p)} ${esc(v.z)}</span>
      </button>
      ${v.custom ? `<span class="tag">我加的</span>` : v.edited ? `<span class="tag">改过</span>` : ""}${hidden ? `<span class="wico">${icon.eyeOff}</span>` : ""}
    </div>`;
  }

  function listHTML() {
    const f = App.pref("wf") || "all", u = unitPref();
    let list = App.vocab.slice();
    if (day) {
      const L = App.S.wlog[day] || { n: [], r: [] };
      const ids = L.n.concat(L.r).filter((id) => id[0] === "w");
      list = ids.map((id) => App.cardById(id)).filter(Boolean);
    } else {
      if (u === "custom") list = list.filter((v) => v.custom);
      else if (u === "rv") list = list.filter((v) => v.rv);
      else if (u !== "all") list = list.filter((v) => v.unit === +u);
      if (f === "known") list = list.filter((v) => stateOf(v.id) === "known");
      if (f === "todo") list = list.filter((v) => stateOf(v.id) !== "known");
      if (f === "star") { const st = App.stars(); list = list.filter((v) => st.has(v.id)); }
      if (f === "hard") list = list.filter((v) => hard(v.id));
    }
    if (q) { const s = q.toLowerCase(); list = list.filter((v) => v.head.toLowerCase().includes(s) || v.k.includes(s) || String(v.z).includes(q)); }
    return list.length ? list.map(rowHTML).join("") : `<div class="empty">没有符合的词</div>`;
  }

  function pageHTML() {
    const ids = App.vocab.filter((v) => !App.words.isHidden(v.id)).map((v) => v.id);
    const st = App.srs.stats(ids);
    const L = App.srs.dayLog();
    const today = L.n.concat(L.r).filter((id) => id[0] === "w").length;
    const f = App.pref("wf") || "all", u = unitPref();
    const dl = day && App.S.wlog[day];
    const chip = (key, val, label) => `<button class="chip ${(key === "wu" ? u : f) === val ? "on" : ""}" data-${key}="${val}">${label}</button>`;
    return `
      <div class="page-head"><a class="icon-btn" href="#/cards" aria-label="返回抽卡">${icon.back}</a><h1 class="h-l">单词库</h1><button class="icon-btn glass" data-act="add" aria-label="添加单词">${icon.plus}</button></div>
      <section class="wb-sum card">
        <div class="wb-top">
          <div class="wb-big"><b>${st.known}</b><span>/ ${st.total}</span></div>
          <a class="btn primary" href="#/cards?go=1">开始背</a>
        </div>
        <div class="wb-meta"><span class="tag hl">今天 +${today}</span><span class="tag">待复习 ${st.dueToday}</span><span class="tag">明天 ${st.dueTomorrow}</span><span class="tag">没学 ${st.fresh}</span>${App.daysLeft() > 0 ? `<span class="tag" title="按每个词的记忆模型估算">考试时预计记得 ${Math.round(App.srs.expected(ids))} 个</span>` : ""}</div>
        <div class="wb-bar"><i style="width:${(st.known / Math.max(1, st.total)) * 100}%"></i><i class="l" style="width:${(st.learning / Math.max(1, st.total)) * 100}%"></i></div>
        <div class="heat" role="group" aria-label="最近 21 天每天学会的词">${heat()}</div>
        <div class="heat-label">${day ? `${fmtDay(day)}学会 ${dl ? dl.n.concat(dl.r).filter((id) => id[0] === "w").length : 0} 个${dl && dl.r.filter((id) => id[0] === "w").length ? `，其中 ${dl.r.filter((id) => id[0] === "w").length} 个是忘了又学会的` : ""}<button class="link" data-day="${day}">看全部</button>` : "最近 21 天"}</div>
      </section>
      ${day ? "" : `
      <div class="wb-tools">
        <label class="search"><span>${icon.search}</span><input class="input" id="wq" type="search" placeholder="搜索单词或释义" value="${esc(q)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <div class="seg">${[["all", "全部"], ["known", "已学会"], ["todo", "没学会"], ["hard", "易错"], ["star", "收藏"]].map(([k, l]) => `<button class="${f === k ? "on" : ""}" data-wf="${k}">${l}</button>`).join("")}</div>
      </div>
      <div class="chips scroll" style="margin-bottom:12px">${chip("wu", "all", "全部单元")}${App.units.map((x) => chip("wu", String(x), "Unit " + x)).join("")}${chip("wu", "rv", "复习卷")}${App.S.custom.length ? chip("wu", "custom", "我加的") : ""}</div>`}
      <div class="wlist card" id="wlist">${listHTML()}</div>`;
  }

  /* ---------- 单词详情与修改 ---------- */
  function editSheet(k) {
    const v = App.vByKey.get(k);
    if (!v) return;
    const c = App.cardState(v.id), s = stateOf(v.id), hidden = App.words.isHidden(v.id);
    const ipa = App.ipa(v.head);
    const next = c && c.due && c.due > Date.now() ? new Date(c.due) : null;
    App.openSheet(`
      <div class="sh-head"><button class="icon-btn glass" data-say="${esc(v.head)}" aria-label="发音">${icon.speak}</button><div class="sh-word grow" id="sheet-title">${esc(v.head)}</div></div>
      <div class="sh-meta">${ipa ? `<span class="ipa">${esc(ipa)}</span>` : ""}<span class="tag ${s === "known" ? "hl" : ""}">${STATE_LABEL[s]}</span>${s === "learning" && c ? `<span>考察 ${App.num(c.ok)} / 2</span>` : ""}${next ? `<span>下次复习 ${next.getMonth() + 1}月${next.getDate()}日</span>` : ""}${App.srs.recall(v.id) != null ? `<span>现在记得的概率 ${Math.round(App.srs.recall(v.id) * 100)}%</span>${App.daysLeft() > 0 ? `<span>考试那天 ${Math.round(App.srs.examRecall(v.id) * 100)}%</span>` : ""}` : ""}${c ? `<span>背过 ${App.num(c.reps)} 次</span>` : ""}</div>
      <form class="wform" id="wform">
        <div class="field"><label for="f-z">释义</label><input class="input" id="f-z" name="z" value="${esc(v.z)}"></div>
        <div class="wform-2">
          <div class="field"><label for="f-p">词性</label><input class="input" id="f-p" name="p" value="${esc(v.p)}"></div>
          <div class="field"><label for="f-c">搭配</label><input class="input" id="f-c" name="c" value="${esc(v.c || "")}"></div>
        </div>
        <div class="field"><label for="f-t">提示</label><input class="input" id="f-t" name="t" value="${esc(v.t || "")}"></div>
        ${v.ctx ? `<div class="ctx">${App.ctxHTML(v)}</div>` : v.ex ? `<div class="field"><label for="f-ex">例句</label><input class="input" id="f-ex" name="ex" value="${esc(v.ex)}"></div>` : ""}
        <div class="sh-actions">
          <button class="btn primary" type="submit">保存</button>
          <button class="btn" type="button" data-wact="known">${s === "known" ? "取消打勾" : `${icon.check}打勾`}</button>
          <button class="btn ghost" type="button" data-wact="hide">${hidden ? "恢复背这个词" : `${icon.eyeOff}不背这个词`}</button>
        </div>
        <div class="sh-actions" style="margin-top:8px">
          ${v.edited && !v.custom ? `<button class="btn sm ghost" type="button" data-wact="restore">恢复原释义</button>` : ""}
          ${c ? `<button class="btn sm ghost" type="button" data-wact="reset">清空学习记录</button>` : ""}
          ${v.custom ? `<button class="btn sm ghost red" type="button" data-wact="remove">${icon.trash}删除</button>` : ""}
          ${v.a ? `<a class="btn sm ghost" href="#/read/${v.a}/${v.pn}">${icon.book}原文</a>` : ""}
        </div>
      </form>`, {
      mount(root) {
        if (App.S.autoplay !== false) { const b = root.querySelector("[data-say]"); b && b.click(); }
        const done = (msg) => { App.closeSheet(); App.toast(msg, "ok"); App.rerender(true); };
        root.querySelector("#wform").addEventListener("submit", (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const data = {}; ["z", "p", "c", "t", "ex"].forEach((f) => { if (fd.has(f)) data[f] = String(fd.get(f)).trim(); });
          if (!data.z) return App.toast("释义不能为空");
          App.words.edit(k, data); done("已保存");
        });
        root.addEventListener("click", (e) => {
          const b = e.target.closest("[data-wact]");
          if (!b) return;
          const a = b.dataset.wact;
          if (a === "known") { App.srs.setKnown(v.id, s !== "known"); done(s === "known" ? "已取消打勾" : "已打勾"); }
          if (a === "hide") { App.words.setHidden(v.id, !hidden); App.cardsChanged && App.cardsChanged(v.id, !hidden); done(hidden ? "会继续背这个词" : "以后抽卡不再出现"); }
          if (a === "restore") { App.words.restore(k); done("已恢复原释义"); }
          if (a === "reset") App.ask("清空这个词的学习记录？", "清空", () => { App.srs.reset(v.id); App.toast("已清空"); App.rerender(true); }, true);
          if (a === "remove") App.ask(`删除 ${v.head}？`, "删除", () => { App.words.remove(k); App.cardsChanged && App.cardsChanged(v.id, true); App.toast("已删除"); App.rerender(true); }, true);
        });
      }
    });
  }

  function addSheet() {
    App.openSheet(`
      <div class="sh-title" id="sheet-title">添加单词</div>
      <form class="wform" id="addform">
        <div class="field"><label for="a-w">单词</label><input class="input serif" id="a-w" name="w" autocomplete="off" autocapitalize="off" spellcheck="false" style="font-size:20px"></div>
        <div class="wform-2">
          <div class="field"><label for="a-p">词性</label><input class="input" id="a-p" name="p" placeholder="n."></div>
          <div class="field"><label for="a-z">释义</label><input class="input" id="a-z" name="z"></div>
        </div>
        <div class="field"><label for="a-ex">例句</label><input class="input serif" id="a-ex" name="ex"></div>
        <div class="sh-actions"><button class="btn primary" type="submit">${icon.plus}添加</button></div>
      </form>`, {
      mount(root) {
        const w = root.querySelector("#a-w"); setTimeout(() => w.focus(), 300);
        root.querySelector("#addform").addEventListener("submit", (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          if (!String(fd.get("z")).trim()) return App.toast("写一下释义");
          const r = App.words.add(fd.get("w"), fd.get("p"), fd.get("z"), fd.get("ex"));
          if (r.err) return App.toast(r.err);
          App.cardsChanged && App.cardsChanged();
          App.closeSheet(); App.toast("已加入单词库", "ok"); App.rerender(true);
        });
      }
    });
  }

  App.views.words = {
    title: "单词库",
    render() { return pageHTML(); },
    mount(root) {
      root.addEventListener("click", (e) => {
        const t = e.target;
        const tk = t.closest("[data-tick]");
        if (tk) {
          const id = tk.dataset.tick, on = stateOf(id) !== "known";
          App.srs.setKnown(id, on);
          tk.className = "tick " + stateOf(id) + " pop"; tk.innerHTML = on ? icon.check : "";
          App.cardsChanged && App.cardsChanged();
          clearTimeout(this._t); this._t = setTimeout(() => App.rerender(true), 650);
          return;
        }
        const ed = t.closest("[data-edit]");
        if (ed) return editSheet(ed.dataset.edit);
        const d = t.closest("[data-day]");
        if (d) { day = day === d.dataset.day ? null : d.dataset.day; return App.rerender(true); }
        const wf = t.closest("[data-wf]");
        if (wf) { App.pref("wf", wf.dataset.wf); return App.rerender(true); }
        const wu = t.closest("[data-wu]");
        if (wu) { App.pref("wu", wu.dataset.wu); return App.rerender(true); }
        if (t.closest("[data-act='add']")) addSheet();
      });
      const inp = root.querySelector("#wq");
      inp && inp.addEventListener("input", () => { q = inp.value.trim(); root.querySelector("#wlist").innerHTML = listHTML(); });
    },
    leave() { App.tts.stop(); }
  };
})();
