/* 我的：统计、错题本、收藏与生词本、设置 */
(function () {
  "use strict";
  const { esc, icon } = App;
  const PNAME = Object.fromEntries(window.STUDY.examParts.map((p) => [p.id, p.part + " " + p.name]));

  function statsHTML() {
    const P = App.plan();
    const acc = P.q ? Math.round((P.c / P.q) * 100) : 0;
    const streak = (() => { let n = 0; const d = new Date(); for (;;) { const k = App.todayKey(d); const l = App.S.log[k]; if (l && (l.cards || l.q || l.para)) { n++; d.setDate(d.getDate() - 1); } else break; } return n; })();
    const bar = (a, b, cls = "") => `<div class="progress ${cls}"><i style="width:${b ? (a / b) * 100 : 0}%"></i></div>`;
    return `<div class="stats4">
      <div class="stat card"><b>${P.mv}<small>/ ${App.vocab.length}</small></b><span>加粗词</span>${bar(P.mv, App.vocab.length, "hl")}</div>
      <div class="stat card"><b>${P.ms}<small>/ ${App.sents.length}</small></b><span>重点句</span>${bar(P.ms, App.sents.length, "hl")}</div>
      <div class="stat card"><b>${P.readN}<small>/ ${P.totalParas}</small></b><span>段落</span>${bar(P.readN, P.totalParas)}</div>
      <div class="stat card"><b>${P.q ? acc + "%" : "—"}</b><span>正确率</span><span class="faint" style="margin-top:4px">连续 ${streak} 天</span></div>
    </div>`;
  }

  function mistakesHTML(filter) {
    const all = App.S.mistakes;
    const list = filter ? all.filter((m) => m.p === filter) : all;
    const parts = Array.from(new Set(all.map((m) => m.p))).sort();
    if (!all.length) return `<div class="empty card">还没有错题</div>`;
    return `
      <div class="chips scroll" style="margin-bottom:12px">
        <button class="chip ${!filter ? "on" : ""}" data-mf="">全部 ${all.length}</button>
        ${parts.map((p) => `<button class="chip ${filter === p ? "on" : ""}" data-mf="${p}">${PNAME[p]} ${all.filter((m) => m.p === p).length}</button>`).join("")}
      </div>
      ${filter === "p2" || filter === "p4" ? `<a class="btn sm primary" href="#/drill/${filter}?from=mistakes" style="margin-bottom:12px">重练</a>` : ""}
      <div class="rows">
        ${list.slice(0, 120).map((m) => `<div class="mistake card">
          <div class="row"><span class="tag">${PNAME[m.p] || m.p}</span><span class="spacer"></span>
            ${App.vByKey.get(m.ref) ? `<button class="btn sm ghost" data-v="${esc(m.ref)}">考点</button>` : App.phById[m.ref] ? `<button class="btn sm ghost" data-ph="${esc(m.ref)}">考点</button>` : ""}
            <button class="icon-btn" data-rm="${esc(m.p)}|${esc(m.ref)}" aria-label="移出错题本">${icon.trash}</button></div>
          <div class="q">${esc(m.q)}</div>
          <div class="a"><b>${esc(m.a)}</b>　<s>${esc(m.u)}</s></div>
        </div>`).join("")}
      </div>
      <div class="row" style="margin-top:12px"><span class="spacer"></span><button class="btn sm ghost red" data-act="clearm">清空</button></div>`;
  }

  function starsHTML() {
    const st = App.S.stars.map((id) => [id, App.cardById(id)]).filter((x) => x[1]);
    const nb = App.S.notebook;
    return `
      <div class="sec-head"><h2 class="h-m">收藏 <span class="faint">${st.length}</span></h2>${st.length ? `<a class="btn sm" href="#/cards" data-act="starcards">抽这些</a>` : ""}</div>
      ${st.length ? `<div class="pt-list" style="grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr))">${st.map(([id, c]) => id[0] === "w" ? `<button class="pt" data-v="${esc(c.k)}"><b>${esc(c.head)}</b><span>${esc(c.z)}</span></button>` : `<button class="pt s" data-sent="${id}"><b>${esc(c.en)}</b></button>`).join("")}</div>` : ""}
      <div class="sec-head" style="margin-top:28px"><h2 class="h-m">生词本 <span class="faint">${nb.length}</span></h2></div>
      ${nb.length ? `<div class="rows">${nb.map((n, i) => `<div class="mistake card">
          <div class="row"><b class="serif" style="font-size:20px">${esc(n.w)}</b><span class="spacer"></span>
            <button class="icon-btn" data-say="${esc(n.w)}" aria-label="发音">${icon.speak}</button>
            <a class="icon-btn" href="https://dict.youdao.com/result?word=${encodeURIComponent(n.w)}&lang=en" target="_blank" rel="noopener" aria-label="有道词典">${icon.ext}</a>
            <button class="icon-btn" data-rmn="${i}" aria-label="删除">${icon.trash}</button></div>
          ${n.s ? `<div class="q">${esc(n.s)}</div>` : ""}
        </div>`).join("")}</div>` : ""}`;
  }

  function settingsHTML() {
    const qd = App.quizDate();
    const voices = App.tts.ok ? App.tts.voices() : [];
    const row = (ic, title, ctl) => `<div class="set-row"><span class="si">${ic}</span><b>${title}</b><div class="set-ctl">${ctl}</div></div>`;
    return `<div class="settings card">
      ${row(icon.cal, "Quiz 日期", `<button class="btn sm" data-act="quiz">${App.fmtDate(qd)} ${App.pad(qd.getHours())}:${App.pad(qd.getMinutes())}</button>`)}
      ${row(icon.sun, "外观", `<div class="seg">${[["auto", "自动"], ["light", "白"], ["dark", "黑"]].map(([k, l]) => `<button class="${App.S.theme === k ? "on" : ""}" data-theme-set="${k}">${l}</button>`).join("")}</div>`)}
      ${row(icon.speak, "抽卡自动朗读", `<div class="seg">${[[true, "开"], [false, "关"]].map(([k, l]) => `<button class="${(App.S.autoplay !== false) === k ? "on" : ""}" data-auto-set="${k ? 1 : 0}">${l}</button>`).join("")}</div>`)}
      ${row(icon.wave, "语速", `<label class="rate-ctl"><input type="range" min="0.6" max="1.4" step="0.05" value="${App.num(App.S.rate, 1)}" data-set="rate" aria-label="朗读语速"><span class="num">${App.num(App.S.rate, 1).toFixed(2)}×</span></label>`)}
      ${row(icon.download, "离线朗读", `<div class="dl-bar progress hide" id="dl-bar"><i style="width:0"></i></div><button class="btn sm" data-act="offline" id="dl-btn">下载</button>`)}
      ${voices.length ? row(icon.ear, "备用语音", `<select class="select" data-set="voice" style="max-width:200px;min-height:38px;padding:6px 12px"><option value="">自动</option>${voices.map((v) => `<option ${App.S.voice === v.name ? "selected" : ""} value="${esc(v.name)}">${esc(v.name)}</option>`).join("")}</select>`) : ""}
      ${row(icon.upload, "备份进度", `<button class="btn sm" data-act="backup">${icon.download}备份</button><button class="btn sm" data-act="restore">恢复</button>`)}
      ${row(icon.redo, "重置进度", `<button class="btn sm ghost red" data-act="reset">重置</button>`)}
    </div>`;
  }

  async function goOffline(btn) {
    if (!("caches" in window)) return App.toast("这个浏览器不支持离线存储");
    const bar = document.getElementById("dl-bar");
    const urls = App.audioUrls();
    btn.disabled = true; bar.classList.remove("hide");
    const c = await caches.open("hzd-audio-3"); // 名字要和 sw.js 的 AUDIO_CACHE 一致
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

  /* ---------- 备份与恢复 ----------
   * 进度码 = "HZD1:" + base64(JSON)。存成文件：手机上弹出系统分享（存到“文件”、iCloud，或发给微信文件传输助手），
   * 电脑上直接下载；恢复时选这个文件，或粘贴进度码。导入前用 sanitizeState 逐项检查。 */
  const progressCode = () => "HZD1:" + btoa(unescape(encodeURIComponent(JSON.stringify(App.S))));
  const markBackup = () => { App.S.lastBackup = Date.now(); App.save(true); };
  async function backupFile() {
    const code = progressCode();
    const d = new Date();
    const name = `hzd-backup-${App.todayKey(d)}.txt`; // 用英文文件名：有的浏览器会丢掉中文文件名
    const file = new File([code], name, { type: "text/plain" });
    try {
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "划重点进度备份" });
        markBackup(); App.toast("已备份", "ok"); App.rerender(true);
        return;
      }
    } catch (e) {
      if (e && e.name === "AbortError") return; // 用户取消了分享
    }
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file); a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      markBackup(); App.toast("备份文件已下载，换设备时选这个文件恢复", "ok"); App.rerender(true);
    } catch (e) { showCode(code); } // 内置浏览器不支持下载：退回复制进度码
  }
  function importCode(text) {
    try {
      const v = String(text || "").trim();
      if (!v || v.length > 3e6) return false;
      const data = App.sanitizeState(JSON.parse(decodeURIComponent(escape(atob(v.replace(/^HZD1:/, "").replace(/\s+/g, ""))))));
      if (!data) return false;
      App.S = data; App.save(true);
      App.closeSheet(); App.toast("进度已恢复", "ok");
      setTimeout(() => location.reload(), 700); // 重新加载，让单词库的修改和自定义词生效
      return true;
    } catch (err) { return false; }
  }
  function showCode(code) {
    markBackup();
    App.openSheet(`<div class="sh-title" id="sheet-title">进度码</div><p class="muted small">长按全选复制，存到备忘录或发给自己。</p><textarea class="textarea" readonly style="font-size:12px;min-height:200px">${esc(code)}</textarea>`);
  }
  function backupSheet() {
    App.openSheet(`<div class="sh-title" id="sheet-title">备份进度</div>
      <p class="muted small">进度只存在这台设备上。存一份备份，换手机、清了浏览器数据都能找回来。</p>
      <div class="sh-actions"><button class="btn primary" data-bk="file">${icon.download}存成文件</button><button class="btn" data-bk="code">${icon.copy}复制进度码</button></div>`, {
      mount(r) {
        r.addEventListener("click", (e) => {
          const b = e.target.closest("[data-bk]");
          if (!b) return;
          if (b.dataset.bk === "file") { App.closeSheet(); backupFile(); return; }
          const code = progressCode();
          const done = () => { markBackup(); App.closeSheet(); App.toast("进度码已复制，存好它就是备份", "ok"); App.rerender(true); };
          if (navigator.clipboard) navigator.clipboard.writeText(code).then(done, () => showCode(code)); else showCode(code);
        });
      }
    });
  }
  function restoreSheet() {
    App.openSheet(`<div class="sh-title" id="sheet-title">恢复进度</div>
      <p class="muted small">会覆盖这台设备上现在的进度。</p>
      <div class="sh-actions" style="margin-top:10px"><button class="btn primary" id="rs-file">选择备份文件</button></div>
      <p class="muted small" style="margin:16px 0 6px">或者粘贴进度码：</p>
      <textarea class="textarea" id="imp" placeholder="HZD1:..." style="font-size:13px"></textarea>
      <div class="sh-actions"><button class="btn" id="imp-go">导入进度码</button></div>`, {
      mount(r) {
        r.querySelector("#rs-file").addEventListener("click", () => {
          const inp = document.createElement("input");
          inp.type = "file"; inp.accept = ".txt,text/plain";
          inp.addEventListener("change", () => {
            const f = inp.files && inp.files[0];
            if (!f || f.size > 3e6) return App.toast("这不是网站的备份文件");
            f.text().then((t) => { if (!importCode(t)) App.toast("这不是网站的备份文件"); }, () => App.toast("读不了这个文件"));
          });
          inp.click();
        });
        r.querySelector("#imp-go").addEventListener("click", () => { if (!importCode(r.querySelector("#imp").value)) App.toast("进度码无效，请完整复制后再粘贴"); });
      }
    });
  }

  // 有进度、但 3 天没备份时提醒
  App.needsBackup = () => Object.keys(App.S.cards).length >= 10 && (!App.S.lastBackup || Date.now() - App.S.lastBackup > 3 * App.DAY);
  function safetyHTML() {
    const show = App.needsBackup() || (!App.standalone && Object.keys(App.S.cards).length >= 10);
    if (!show) return "";
    const lb = App.S.lastBackup ? new Date(App.S.lastBackup) : null;
    return `<section class="safety card">
      <div class="safety-top"><span class="entry-ic">${icon.upload}</span><div class="grow"><b>进度只存在这台设备上</b><span>${lb ? `上次备份 ${lb.getMonth() + 1}月${lb.getDate()}日` : "还没备份过"}</span></div></div>
      <p>浏览器会清理长期不用的网站数据，iPhone 上 7 天不打开就可能清掉。添加到主屏幕，再隔几天备份一次（存成文件，换设备时选它恢复）。</p>
      <div class="sh-actions" style="margin-top:12px">
        <button class="btn sm primary" data-act="backupfile">${icon.download}备份到文件</button>
        ${App.standalone ? "" : `<button class="btn sm" data-act="install">${icon.download}添加到主屏幕</button>`}
      </div>
    </section>`;
  }
  function installSheet() {
    if (App.installPrompt) {
      const p = App.installPrompt;
      p.prompt();
      p.userChoice && p.userChoice.then((r) => { if (r && r.outcome === "accepted") { App.toast("已添加到主屏幕", "ok"); App.installPrompt = null; } });
      return;
    }
    App.openSheet(`
      <div class="sh-title" id="sheet-title">添加到主屏幕</div>
      <div class="steps">
        <div><b>iPhone</b><span>用 Safari 打开网站，点底部的分享按钮，选“添加到主屏幕”。</span></div>
        <div><b>安卓</b><span>用 Chrome 或系统浏览器打开，点右上角菜单，选“添加到主屏幕”或“安装应用”。</span></div>
        <div><b>微信里</b><span>先点右上角的三个点，选“在浏览器打开”，再按上面的步骤。</span></div>
      </div>`);
  }

  App.views.me = {
    title: "我的",
    render(params) {
      const tab = params[0] || "mistakes";
      const mf = App.pref("mf") || "";
      const tabs = [["mistakes", `错题 ${App.S.mistakes.length}`], ["stars", "收藏"], ["settings", "设置"]];
      return `
        <div class="page-head"><h1 class="h-l">我的</h1></div>
        ${safetyHTML()}
        <a class="wb-entry card spec" href="#/words"><span class="entry-ic">${icon.words}</span><b>单词库</b><span class="faint">${App.vocab.filter((v) => App.mastered(v.id)).length} / ${App.vocab.length}</span><span class="chev">${icon.right}</span></a>
        ${statsHTML()}
        <div class="sec" style="margin-top:28px">
          <div class="seg" style="margin-bottom:16px">${tabs.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-tab="${k}">${l}</button>`).join("")}</div>
          ${tab === "mistakes" ? mistakesHTML(mf) : tab === "stars" ? starsHTML() : settingsHTML()}
        </div>
`;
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
        const au = t.closest("[data-auto-set]");
        if (au) { App.S.autoplay = au.dataset.autoSet === "1"; App.save(); App.rerender(true); return; }
        const th = t.closest("[data-theme-set]");
        if (th) { App.S.theme = th.dataset.themeSet; document.documentElement.dataset.theme = App.S.theme; App.save(true); App.rerender(true); return; }
        const a = (t.closest("[data-act]") || {}).dataset;
        if (!a) return;
        const act = a.act;
        if (act === "starcards") { const o = Object.assign({}, App.pref("cards") || {}, { order: "star", unit: "all", art: "" }); App.pref("cards", o); App.resetCards(); }
        if (act === "clearm") App.ask("清空全部错题？", "清空错题本", () => { App.S.mistakes = []; App.save(); App.rerender(true); }, true);
        if (act === "quiz") App.quizSheet();
        if (act === "install") installSheet();
        if (act === "offline") goOffline(t.closest("[data-act]"));
        if (act === "reset") App.ask("重置全部学习进度？卡片记录、已读段落、错题和收藏都会清空，不能撤销。", "重置进度", () => { App.resetAll(); App.toast("已重置"); App.rerender(true); }, true);
        if (act === "backup") backupSheet();
        if (act === "backupfile") backupFile();
        if (act === "restore") restoreSheet();
      });
      root.addEventListener("input", (e) => {
        const k = e.target.dataset.set;
        if (k === "rate") { App.S.rate = +e.target.value; e.target.nextElementSibling.textContent = (+e.target.value).toFixed(2) + "×"; App.save(); }
      });
      root.addEventListener("change", (e) => {
        if (e.target.dataset.set === "voice") { App.S.voice = e.target.value; App.save(); App.toast("已切换备用语音"); }
      });
    }
  };
})();
