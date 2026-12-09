/* 我的：统计、错题本、收藏与生词本、设置 */
(function () {
  "use strict";
  const { esc, icon } = App;
  const PNAME = Object.fromEntries(window.STUDY.examParts.map((p) => [p.id, p.part + " " + p.name]));

  function statsHTML() {
    const P = App.plan();
    const acc = P.q ? Math.round((P.c / P.q) * 100) : 0;
    const streak = (() => { let n = 0; const d = new Date(); for (;;) { const k = App.todayKey(d); const l = App.S.log[k]; if (l && (l.cards || l.q || l.para)) { n++; d.setDate(d.getDate() - 1); } else break; } return n; })();
    const meter = (label, a, b, cls = "") => `<div><div class="meter-top"><span>${label}</span><b>${a} / ${b}</b></div><div class="progress ${cls}"><i style="width:${b ? (a / b) * 100 : 0}%"></i></div></div>`;
    return `<div class="stats4">
      <div class="stat card"><div class="si">${icon.hl}</div><b data-count="${P.mv}">${P.mv}<small>/ ${App.vocab.length}</small></b><span>加粗词已掌握</span></div>
      <div class="stat card"><div class="si">${icon.book}</div><b data-count="${P.readN}">${P.readN}<small>/ ${P.totalParas}</small></b><span>课文段落已读</span></div>
      <div class="stat card"><div class="si">${icon.target}</div><b>${P.q ? acc + "%" : "—"}</b><span>题目正确率${P.q ? `（${P.c} / ${P.q}）` : ""}</span></div>
      <div class="stat card"><div class="si">${icon.fire}</div><b>${streak}<small>天</small></b><span>连续学习</span></div>
    </div>
    <div class="meters card">
      ${meter("加粗词汇已掌握", P.mv, App.vocab.length, "hl")}
      ${meter("重点句已掌握", P.ms, App.sents.length)}
      ${meter("课文段落已读", P.readN, P.totalParas)}
    </div>`;
  }

  function mistakesHTML(filter) {
    const all = App.S.mistakes;
    const list = filter ? all.filter((m) => m.p === filter) : all;
    const parts = Array.from(new Set(all.map((m) => m.p))).sort();
    if (!all.length) return `<div class="empty card">错题本是空的。去<a class="link" href="#/drill">题型训练</a>做几组，做错的会自动收进来。</div>`;
    return `
      <div class="chips scroll" style="margin-bottom:12px">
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
      ${st.length ? `<div class="pt-list" style="grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr))">${st.map(([id, c]) => id[0] === "w" ? `<button class="pt" data-v="${esc(c.k)}"><b>${esc(c.head)}</b><span>${esc(c.z)}</span></button>` : `<button class="pt s" data-sent="${id}"><b>${esc(c.en)}</b></button>`).join("")}</div>` : `<p class="faint small">在卡片或词条上点星号收藏。</p>`}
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
    const row = (ic, title, sub, ctl) => `<div class="set-row"><span class="si">${ic}</span><div class="grow"><b>${title}</b><span>${sub}</span></div><div class="set-ctl">${ctl}</div></div>`;
    return `<div class="settings card">
      ${row(icon.cal, "Quiz 日期", `${App.fmtDate(qd)} ${App.pad(qd.getHours())}:${App.pad(qd.getMinutes())}`, `<button class="btn sm" data-act="quiz">${icon.edit}修改</button>`)}
      ${row(icon.sun, "外观", "跟随系统时，手机切到深色也会跟着变", `<div class="seg">${[["auto", "跟随系统"], ["light", "浅色"], ["dark", "深色"]].map(([k, l]) => `<button class="${App.S.theme === k ? "on" : ""}" data-theme-set="${k}">${l}</button>`).join("")}</div>`)}
      ${row(icon.headphones, "课文朗读", `内置 ${App.tts.clips} 段英语朗读（加粗词、短语、重点句和全部课文），静音模式下也能播放`, `<button class="btn sm" data-say="The answer lies in the power of stories.">${icon.speak}试听</button>`)}
      ${row(icon.wave, "朗读语速", "抽卡、精读、听写都用这个语速", `<label class="rate-ctl"><input type="range" min="0.6" max="1.4" step="0.05" value="${App.S.rate}" data-set="rate" aria-label="朗读语速"><span class="num">${(+App.S.rate).toFixed(2)}×</span></label>`)}
      ${row(icon.download, "离线可用", "把全部朗读和页面存进这台设备，没网也能复习（约 12 MB）", `<div class="dl-bar progress hide" id="dl-bar"><i style="width:0"></i></div><button class="btn sm" data-act="offline" id="dl-btn">下载</button>`)}
      ${voices.length ? row(icon.ear, "备用系统语音", "只在内置朗读里没有的词句上使用", `<select class="select" data-set="voice" style="max-width:200px;min-height:38px;padding:6px 12px"><option value="">自动选择</option>${voices.map((v) => `<option ${App.S.voice === v.name ? "selected" : ""} value="${esc(v.name)}">${esc(v.name)}</option>`).join("")}</select>`) : ""}
      ${row(icon.upload, "在手机和电脑之间同步进度", "进度存在本机浏览器里。复制进度码，到另一台设备的这里粘贴", `<button class="btn sm" data-act="export">${icon.copy}复制进度码</button><button class="btn sm" data-act="import">粘贴进度码</button>`)}
      ${row(icon.redo, "重置学习进度", "清空卡片记录、已读段落、错题和收藏，Quiz 日期保留", `<button class="btn sm ghost red" data-act="reset">重置</button>`)}
    </div>`;
  }

  async function goOffline(btn) {
    if (!("caches" in window)) return App.toast("这个浏览器不支持离线存储");
    const bar = document.getElementById("dl-bar");
    const urls = App.audioUrls();
    btn.disabled = true; bar.classList.remove("hide");
    const c = await caches.open("hzd-audio");
    let done = 0, fail = 0;
    const step = 6;
    for (let i = 0; i < urls.length; i += step) {
      await Promise.all(urls.slice(i, i + step).map((u) => c.match(u).then((hit) => hit || fetch(u).then((r) => { if (!r.ok) throw 0; return c.put(u, r); })).catch(() => { fail++; })));
      done = Math.min(urls.length, i + step);
      const el = bar.querySelector("i"); if (el) el.style.width = (done / urls.length) * 100 + "%";
    }
    btn.disabled = false;
    if (fail) App.toast(`有 ${fail} 段没下载成功，联网后再点一次`, "no");
    else { App.toast("朗读已全部存到本机，没网也能用", "ok"); btn.textContent = "已下载"; }
  }

  App.views.me = {
    title: "我的",
    render(params) {
      const tab = params[0] || "mistakes";
      const mf = App.pref("mf") || "";
      const tabs = [["mistakes", `错题本 ${App.S.mistakes.length}`], ["stars", "收藏与生词"], ["settings", "设置"]];
      return `
        <div class="page-head"><h1 class="h-l">我的</h1></div>
        ${statsHTML()}
        <div class="sec" style="margin-top:32px">
          <div class="seg" style="margin-bottom:16px">${tabs.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-tab="${k}">${l}</button>`).join("")}</div>
          ${tab === "mistakes" ? mistakesHTML(mf) : tab === "stars" ? starsHTML() : settingsHTML()}
        </div>
        <p class="faint small" style="margin-top:40px;line-height:1.7">所有数据只保存在这台设备的浏览器里，不会上传。课文内容来自课程讲义 English Readings Units 5–8。朗读由开源模型 Kokoro-82M 生成；字体 Geist、Newsreader、得意黑，图标 Phosphor。</p>`;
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
        if (act === "offline") goOffline(t.closest("[data-act]"));
        if (act === "reset") App.ask("重置全部学习进度？卡片记录、已读段落、错题和收藏都会清空，不能撤销。", "重置进度", () => { App.resetAll(); App.toast("已重置"); App.rerender(true); }, true);
        if (act === "export") {
          const code = "HZD1:" + btoa(unescape(encodeURIComponent(JSON.stringify(App.S))));
          const done = () => App.toast("进度码已复制，发到另一台设备粘贴即可");
          if (navigator.clipboard) navigator.clipboard.writeText(code).then(done, () => showCode(code));
          else showCode(code);
        }
        if (act === "import") {
          App.openSheet(`<div class="sh-title" id="sheet-title">粘贴进度码</div>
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
        if (k === "rate") { App.S.rate = +e.target.value; e.target.nextElementSibling.textContent = (+e.target.value).toFixed(2) + "×"; App.save(); }
      });
      root.addEventListener("change", (e) => {
        if (e.target.dataset.set === "voice") { App.S.voice = e.target.value; App.save(); App.toast("已切换备用语音"); }
      });
      function showCode(code) {
        App.openSheet(`<div class="sh-title" id="sheet-title">进度码</div><p class="muted small">长按全选复制。</p><textarea class="textarea" readonly style="font-size:12px;min-height:200px">${esc(code)}</textarea>`);
      }
    }
  };
})();
