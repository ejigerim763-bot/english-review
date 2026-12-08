/* 我的：统计、错题本、收藏与生词本、设置 */
(function () {
  "use strict";
  const { esc, icon } = App;
  const PNAME = Object.fromEntries(window.STUDY.examParts.map((p) => [p.id, p.part + " " + p.name]));

  function statsHTML() {
    const P = App.plan();
    const acc = P.q ? Math.round((P.c / P.q) * 100) : 0;
    const streak = (() => { let n = 0; const d = new Date(); for (;;) { const k = App.todayKey(d); const l = App.S.log[k]; if (l && (l.cards || l.q || l.para)) { n++; d.setDate(d.getDate() - 1); } else break; } return n; })();
    return `<div class="stats4">
      <div class="stat glass"><b>${P.mv}<small> / ${App.vocab.length}</small></b><span>加粗词已掌握</span></div>
      <div class="stat glass"><b>${P.readN}<small> / ${P.totalParas}</small></b><span>课文段落已读</span></div>
      <div class="stat glass"><b>${P.q ? acc + "%" : "—"}</b><span>题目正确率（${P.c} / ${P.q}）</span></div>
      <div class="stat glass"><b>${streak}<small> 天</small></b><span>连续学习</span></div>
    </div>`;
  }

  function mistakesHTML(filter) {
    const all = App.S.mistakes;
    const list = filter ? all.filter((m) => m.p === filter) : all;
    const parts = Array.from(new Set(all.map((m) => m.p))).sort();
    if (!all.length) return `<div class="empty glass">错题本是空的。去<a class="blue" href="#/drill" style="color:var(--blue)">题型训练</a>做几组，做错的会自动收进来。</div>`;
    return `
      <div class="chips" style="margin-bottom:12px">
        <button class="chip ${!filter ? "on" : ""}" data-mf="">全部 ${all.length}</button>
        ${parts.map((p) => `<button class="chip ${filter === p ? "on" : ""}" data-mf="${p}">${PNAME[p]} ${all.filter((m) => m.p === p).length}</button>`).join("")}
      </div>
      ${filter === "p2" || filter === "p4" ? `<a class="btn sm primary" href="#/drill/${filter}?from=mistakes" style="margin-bottom:12px">把这些错题重练一遍</a>` : ""}
      <div class="rows">
        ${list.slice(0, 120).map((m) => `<div class="mistake">
          <div class="row"><span class="tag red">${PNAME[m.p] || m.p}</span><span class="faint small">${new Date(m.t).toLocaleDateString("zh-CN")}</span><span class="spacer"></span>
            ${App.vByKey.get(m.ref) ? `<button class="btn sm ghost" data-v="${esc(m.ref)}">考点</button>` : ""}
            <button class="icon-btn" data-rm="${esc(m.p)}|${esc(m.ref)}" aria-label="移出错题本">${icon.trash}</button></div>
          <div class="q">${esc(m.q)}</div>
          <div class="a">正确：<b>${esc(m.a)}</b>　你的：<s>${esc(m.u)}</s></div>
        </div>`).join("")}
      </div>
      <div class="row" style="margin-top:12px"><span class="spacer"></span><button class="btn sm ghost red" data-act="clearm">清空错题本</button></div>`;
  }

  function starsHTML() {
    const st = App.S.stars.map((id) => [id, App.cardById(id)]).filter((x) => x[1]);
    const nb = App.S.notebook;
    return `
      <div class="sec-head"><h3 class="h-m">收藏的卡片 <span class="faint">${st.length}</span></h3>${st.length ? `<a class="btn sm" href="#/cards" data-act="starcards">只抽收藏</a>` : ""}</div>
      ${st.length ? `<div class="pt-list" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">${st.map(([id, c]) => id[0] === "w" ? `<button class="pt" data-v="${esc(c.k)}"><b>${esc(c.head)}</b><span>${esc(c.z)}</span></button>` : `<button class="pt s" data-sent="${id}"><b>${esc(c.en)}</b></button>`).join("")}</div>` : `<p class="faint small">在卡片或词条上点星号收藏。</p>`}
      <div class="sec-head" style="margin-top:28px"><h3 class="h-m">生词本 <span class="faint">${nb.length}</span></h3></div>
      ${nb.length ? `<div class="rows">${nb.map((n, i) => `<div class="mistake">
          <div class="row"><b class="serif" style="font-size:20px">${esc(n.w)}</b><span class="spacer"></span>
            <button class="icon-btn" data-say="${esc(n.w)}" aria-label="发音">${icon.speak}</button>
            <a class="icon-btn" href="https://dict.youdao.com/result?word=${encodeURIComponent(n.w)}&lang=en" target="_blank" rel="noopener" aria-label="有道词典">${icon.ext}</a>
            <button class="icon-btn" data-rmn="${i}" aria-label="删除">${icon.trash}</button></div>
          ${n.s ? `<div class="q">${esc(n.s)}</div><div class="a faint">${esc(n.src)}</div>` : ""}
        </div>`).join("")}</div>` : `<p class="faint small">精读时点一个非加粗词，可以把它加进生词本。</p>`}`;
  }

  function settingsHTML() {
    const qd = App.quizDate();
    const voices = App.tts.ok ? App.tts.voices() : [];
    return `<div class="panel glass settings">
      <div class="set-row"><div class="grow"><b>Quiz 日期</b><span>${App.fmtDate(qd)} ${App.pad(qd.getHours())}:${App.pad(qd.getMinutes())}</span></div><button class="btn sm" data-act="quiz">${icon.edit}修改</button></div>
      <div class="set-row"><div class="grow"><b>外观</b><span>跟随系统时，手机切到深色也会跟着变</span></div>
        <div class="seg">${[["auto", "跟随系统"], ["light", "浅色"], ["dark", "深色"]].map(([k, l]) => `<button class="${App.S.theme === k ? "on" : ""}" data-theme-set="${k}">${l}</button>`).join("")}</div></div>
      <div class="set-row"><div class="grow"><b>朗读语速</b><span>抽卡、精读、听写都用这个语速</span></div>
        <label class="rate-ctl"><input type="range" min="0.6" max="1.2" step="0.05" value="${App.S.rate}" data-set="rate" aria-label="朗读语速"><span class="num">${(+App.S.rate).toFixed(2)}</span></label></div>
      <div class="set-row"><div class="grow"><b>朗读声音</b><span>${App.tts.ok ? (voices.length ? "选一个听着舒服的英语声音" : "系统语音还在加载，稍后刷新") : "当前浏览器不支持系统朗读，会用有道在线发音"}</span></div>
        ${voices.length ? `<select class="select" data-set="voice" style="max-width:220px"><option value="">自动选择</option>${voices.map((v) => `<option ${App.S.voice === v.name ? "selected" : ""} value="${esc(v.name)}">${esc(v.name)}</option>`).join("")}</select>` : ""}
        <button class="btn sm" data-say="The answer lies in the power of stories.">${icon.speak}试听</button></div>
      <div class="set-row"><div class="grow"><b>在手机和电脑之间同步进度</b><span>进度存在本机浏览器里。复制进度码，在另一台设备的这里粘贴即可。</span></div>
        <button class="btn sm" data-act="export">复制进度码</button><button class="btn sm" data-act="import">粘贴进度码</button></div>
      <div class="set-row"><div class="grow"><b>重置学习进度</b><span>清空卡片记录、已读段落、错题和收藏，Quiz 日期保留</span></div><button class="btn sm ghost red" data-act="reset">重置</button></div>
    </div>`;
  }

  App.views.me = {
    title: "我的",
    render(params) {
      const tab = params[0] || "mistakes";
      const mf = App.pref("mf") || "";
      const tabs = [["mistakes", `错题本 ${App.S.mistakes.length}`], ["stars", "收藏与生词"], ["settings", "设置"]];
      return `
        <div class="sec-head" style="margin-top:8px"><h1 class="h-l">我的</h1></div>
        ${statsHTML()}
        <div class="sec" style="margin-top:28px">
          <div class="seg" style="margin-bottom:16px">${tabs.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-tab="${k}">${l}</button>`).join("")}</div>
          ${tab === "mistakes" ? mistakesHTML(mf) : tab === "stars" ? starsHTML() : settingsHTML()}
        </div>
        <p class="faint small" style="margin-top:40px">所有数据只保存在这台设备的浏览器里，不会上传。课文内容来自课程讲义 English Readings Units 5–8。</p>`;
    },
    mount(root) {
      root.addEventListener("click", (e) => {
        const t = e.target;
        const tab = t.closest("[data-tab]");
        if (tab) { location.hash = "#/me/" + tab.dataset.tab; return; }
        const mf = t.closest("[data-mf]");
        if (mf) { App.pref("mf", mf.dataset.mf); App.rerender(true); return; }
        const rm = t.closest("[data-rm]");
        if (rm) { const [p, ref] = rm.dataset.rm.split("|"); App.clearMistake(p, ref); App.rerender(true); return; }
        const rmn = t.closest("[data-rmn]");
        if (rmn) { App.S.notebook.splice(+rmn.dataset.rmn, 1); App.save(); App.rerender(true); return; }
        const th = t.closest("[data-theme-set]");
        if (th) { App.S.theme = th.dataset.themeSet; document.documentElement.dataset.theme = App.S.theme; App.save(true); App.rerender(true); return; }
        const a = (t.closest("[data-act]") || {}).dataset;
        if (!a) return;
        const act = a.act;
        if (act === "starcards") { const o = Object.assign({}, App.pref("cards") || {}, { order: "star", unit: "all", art: "" }); App.pref("cards", o); }
        if (act === "clearm") App.ask("清空全部错题？", "清空错题本", () => { App.S.mistakes = []; App.save(); App.rerender(true); }, true);
        if (act === "quiz") App.quizSheet();
        if (act === "reset") App.ask("重置全部学习进度？卡片记录、已读段落、错题和收藏都会清空，不能撤销。", "重置进度", () => { App.resetAll(); App.toast("已重置"); App.rerender(true); }, true);
        if (act === "export") {
          const code = "HZD1:" + btoa(unescape(encodeURIComponent(JSON.stringify(App.S))));
          const done = () => App.toast("进度码已复制，发到另一台设备粘贴即可");
          if (navigator.clipboard) navigator.clipboard.writeText(code).then(done, () => showCode(code));
          else showCode(code);
        }
        if (act === "import") {
          App.openSheet(`<div class="sh-word" id="sheet-title" style="font-family:var(--font-ui);font-size:24px;font-weight:740">粘贴进度码</div>
            <p class="muted small">会覆盖这台设备上的进度。</p>
            <textarea class="textarea" id="imp" placeholder="HZD1:..." style="margin-top:10px;font-size:13px"></textarea>
            <div class="sh-actions"><button class="btn primary" id="imp-go">导入进度</button></div>`, {
            mount(r) {
              r.querySelector("#imp-go").addEventListener("click", () => {
                const v = r.querySelector("#imp").value.trim();
                try {
                  const data = JSON.parse(decodeURIComponent(escape(atob(v.replace(/^HZD1:/, "")))));
                  if (!data || typeof data !== "object" || !data.cards) throw 0;
                  App.S = Object.assign(App.S, data); App.save(true);
                  document.documentElement.dataset.theme = App.S.theme || "auto";
                  App.closeSheet(); App.toast("进度已导入"); App.rerender(true); App.tick();
                } catch (err) { App.toast("进度码无效，请完整复制后再粘贴"); }
              });
            }
          });
        }
      });
      root.addEventListener("input", (e) => {
        const k = e.target.dataset.set;
        if (k === "rate") { App.S.rate = +e.target.value; e.target.nextElementSibling.textContent = (+e.target.value).toFixed(2); App.save(); }
      });
      root.addEventListener("change", (e) => {
        if (e.target.dataset.set === "voice") { App.S.voice = e.target.value; App.save(); App.tts.speak("Hello, this is my voice."); }
      });
      function showCode(code) {
        App.openSheet(`<div class="sh-word" id="sheet-title" style="font-family:var(--font-ui);font-size:24px;font-weight:740">进度码</div><p class="muted small">长按全选复制。</p><textarea class="textarea" readonly style="font-size:12px;min-height:200px">${esc(code)}</textarea>`);
      }
    }
  };
})();
