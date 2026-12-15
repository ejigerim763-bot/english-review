/* 文章精读：一屏一段，点词看考点 */
(function () {
  "use strict";
  const { esc, icon } = App;

  // 预先计算每段的重点句、短语区间
  App.arts.forEach((a) => {
    a.paras.forEach((p) => {
      p.ks = App.sents.filter((s) => s.a === a.id && s.p === p.n).map((s) => {
        const i = p.plain.indexOf(s.en);
        return { id: s.id, s: i, e: i + s.en.length };
      }).filter((x) => x.s >= 0);
      const low = p.plain.toLowerCase();
      p.ph = [];
      App.phrases.filter((ph) => ph.a === a.id).forEach((ph) => {
        const m = ph.m.toLowerCase();
        let i = low.indexOf(m);
        while (i >= 0) {
          // 只在词边界匹配
          const before = i === 0 || !/[a-z0-9]/.test(low[i - 1]);
          const after = i + m.length >= low.length || !/[a-z0-9]/.test(low[i + m.length]);
          if (before && after && !p.ph.some((x) => i < x.e && i + m.length > x.s)) p.ph.push({ id: ph.id, s: i, e: i + m.length });
          i = low.indexOf(m, i + 1);
        }
      });
      p.vocab = p.toks.filter((t) => t.t === "b").map((t) => App.vByKey.get(t.x.toLowerCase())).filter(Boolean);
      p.notes = p.toks.filter((t) => t.t === "fn").map((t) => t.n);
    });
  });

  function paraHTML(a, p) {
    let vi = 0;
    const inR = (t, r) => t.s >= r.s && t.e <= r.e && !(t.s === t.e && t.s === r.e && t.t !== "fn");
    let out = "", curK = null, curP = null, curS = -1;
    const tagged = new Set();
    const closeP = () => { if (curP) { out += "</span>"; curP = null; } };
    const closeK = () => { closeP(); if (curK) { out += "</span>"; curK = null; } };
    // 每一句包在 .sn 里（句子之间的空格算前一句），朗读时整句变亮、其他句变淡
    const sentAt = (pos) => { let k = 0; p.sents.forEach((s, j) => { if (pos >= s.s) k = j; }); return k; };
    p.toks.forEach((t) => {
      const si = sentAt(t.s);
      if (si !== curS) { closeK(); if (curS >= 0) out += "</span>"; out += `<span class="sn" data-sn="${si}">`; curS = si; }
      const k = p.ks.find((r) => inR(t, r));
      const ph = p.ph.find((r) => inR(t, r));
      const kId = k ? k.id : null, pId = ph ? ph.id : null;
      if (kId !== curK) {
        closeK();
        if (kId) { out += `<span class="ks" data-ks="${kId}">${tagged.has(kId) ? "" : `<button class="ks-tag" aria-label="重点句解析">${icon.star}</button>`}`; tagged.add(kId); curK = kId; }
      }
      if (pId !== curP) { closeP(); if (pId) { out += `<span class="ph" data-ph="${pId}">`; curP = pId; } }
      let h;
      if (t.t === "b") h = `<span class="vw" style="--i:${vi++}" data-v="${esc(t.x.toLowerCase())}">${esc(t.x)}</span>`;
      else if (t.t === "w") h = `<span class="w" data-w="${esc(t.x)}" data-o="${t.s}">${esc(t.x)}</span>`;
      else if (t.t === "fn") h = `<button class="fn" data-fn="${t.n}" aria-label="注释 ${t.n}">${t.n}</button>`;
      else h = esc(t.x);
      out += t.it && t.t !== "fn" ? `<i>${h}</i>` : h;
    });
    closeK();
    if (curS >= 0) out += "</span>";
    return out;
  }

  function firstSentence(t) {
    t = t.split(" e.g.")[0];
    const i = t.indexOf(". ");
    return (i > 0 ? t.slice(0, i + 1) : t).replace(/\*/g, "");
  }

  function markRead(a, pn) {
    const r = (App.S.read[a.id] = App.S.read[a.id] || []);
    if (!r.includes(pn)) { r.push(pn); App.log("para"); }
    App.S.last = { a: a.id, p: pn };
    App.save();
  }

  function listHTML() {
    const units = App.units;
    return `
      <div class="page-head"><h1 class="h-l">文章精读</h1></div>
      ${units.map((u) => `
        <section class="unit">
          <div class="unit-head">Unit ${u}</div>
          <div class="rows">
            ${App.arts.filter((a) => a.unit === u).map((a) => {
              const r = (App.S.read[a.id] || []).length;
              const last = App.S.last && App.S.last.a === a.id ? App.S.last.p : null;
              const un = a.paras.find((p) => !(App.S.read[a.id] || []).includes(p.n));
              const go = last || (un ? un.n : 1);
              const done = r >= a.paras.length;
              return `<a class="art card spec" href="#/read/${a.id}/${App.num(go, 1)}">
                <span class="t">${esc(a.title)}</span>
                <span class="n ${done ? "done" : ""}">${done ? "读完" : r + " / " + a.paras.length}</span>
              </a>`;
            }).join("")}
          </div>
        </section>`).join("")}`;
  }

  let lastKey = "";
  function articleHTML(a, pn) {
    const p = a.paras.find((x) => x.n === pn) || a.paras[0];
    const idx = a.paras.indexOf(p);
    const read = App.S.read[a.id] || [];
    const showGist = App.pref("gist") === true;
    const prev = a.paras[idx - 1], next = a.paras[idx + 1];
    const key = a.id + ":" + p.n;
    const sweep = key !== lastKey;
    lastKey = key;
    const vocabList = p.vocab.map((v) => `<button class="pt" data-v="${esc(v.k)}"><b>${esc(v.head)}</b><span>${esc(v.p)} ${esc(v.z)}</span></button>`).join("");
    const phList = p.ph.map((r) => App.phById[r.id]).map((ph) => `<button class="pt" data-ph="${ph.id}"><b>${esc(ph.h)}</b><span>${esc(ph.z)}</span></button>`).join("");
    const ksList = p.ks.map((r) => App.sentById[r.id]).map((s) => `<button class="pt s" data-sent="${s.id}"><b>${esc(s.zh)}</b></button>`).join("");
    const noteList = p.notes.map((n) => `<button class="pt s" data-fn="${n}"><b>${n}. ${esc(firstSentence(App.notes[n]))}</b></button>`).join("");
    const grp = (title, n, body) => `<div class="grp"><h3>${title} ${n}</h3><div class="pt-list">${body}</div></div>`;
    return `
    <div class="reader">
      <div class="reader-main">
        <div class="reader-head">
          <a class="icon-btn" href="#/read" aria-label="返回文章列表">${icon.back}</a>
          <div class="reader-title grow">${esc(a.title)}</div>
        </div>
        ${window.REVIEW && window.REVIEW.cloze.some((c) => c.a === a.id && c.note) ? `<a class="rv-note" href="#/drill/p5?rv=${window.REVIEW.cloze.findIndex((c) => c.a === a.id && c.note) + 1}">${icon.info}<span>讲义里这篇只有摘要。老师的选词填空第 ${window.REVIEW.cloze.findIndex((c) => c.a === a.id && c.note) + 1} 篇是原文片段，去练</span>${icon.right}</a>` : ""}
        <div class="segbar" role="group" aria-label="段落">
          ${a.paras.map((x) => `<button class="${x.n === p.n ? "cur" : read.includes(x.n) ? "read" : ""}" data-go="${x.n}" aria-label="第 ${x.n} 段${read.includes(x.n) ? "，读过" : ""}"${x.n === p.n ? ' aria-current="step"' : ""}></button>`).join("")}
        </div>
        <article class="para-card card" id="para-card" data-morph="para:${a.id}" data-para="${a.id}:${p.n}">
          <div class="para-tools">
            <button class="icon-btn" data-act="speak" aria-label="朗读本段">${icon.headphones}</button>
            <button class="icon-btn ${showGist ? "on" : ""}" data-act="gist" aria-label="段落大意">${icon.translate}</button>
            <span class="para-num">${idx + 1} / ${a.paras.length}</span>
          </div>
          ${p.sec ? `<div class="para-sec"><h3>${esc(p.sec.h)}</h3>${p.sec.by ? `<p>${esc(p.sec.by)}</p>` : ""}</div>` : ""}
          ${showGist ? `<div class="gist">${esc(p.gist)}</div>` : ""}
          <p class="para-text ${sweep ? "sweep" : ""}" lang="en">${paraHTML(a, p)}</p>
        </article>
        <div class="pager">
          ${prev ? `<a class="btn" href="#/read/${a.id}/${prev.n}">${icon.left}上一段</a>` : `<span></span>`}
          <span class="pos">${idx + 1} / ${a.paras.length}</span>
          ${next ? `<a class="btn primary" href="#/read/${a.id}/${next.n}">下一段${icon.right}</a>` : `<a class="btn primary" href="#/drill/p6?a=${a.id}">阅读题</a>`}
        </div>
      </div>
      <aside class="points card ${p.vocab.length + p.ph.length + p.ks.length + p.notes.length ? "" : "hide"}" aria-label="本段考点">
        ${p.vocab.length ? grp("词汇", p.vocab.length, vocabList) : ""}
        ${p.ph.length ? grp("短语", p.ph.length, phList) : ""}
        ${p.ks.length ? grp("重点句", p.ks.length, ksList) : ""}
        ${p.notes.length ? grp("注释", p.notes.length, noteList) : ""}
      </aside>
    </div>`;
  }

  // 朗读时：正在读的句子亮、其他句子淡（直接切换类名，所有浏览器都立即重绘）
  let userScrollT = 0;
  const noteScroll = () => { userScrollT = Date.now(); };
  function markSentence(textEl, i) {
    if (!textEl || !textEl.isConnected) return;
    const on = i != null && i >= 0;
    let cur = null;
    textEl.querySelectorAll(".sn").forEach((s) => { const hit = on && +s.dataset.sn === i; s.classList.toggle("on", hit); if (hit) cur = s; });
    textEl.classList.toggle("reading", on && !!cur);
    if (cur) follow(cur);
  }
  // 正在读的句子跑到屏幕外（被底栏挡住或滚上去了）就把它滚回来；刚手动滚过的不打扰
  function follow(el) {
    if (Date.now() - userScrollT < 2500) return;
    const cs = getComputedStyle(document.documentElement);
    const top = (parseFloat(cs.getPropertyValue("--top-h")) || 64) + 12;
    const pager = document.querySelector(".reader .pager");
    let bottom = innerHeight - (parseFloat(cs.getPropertyValue("--tab-space")) || 100);
    if (pager) { const pt = pager.getBoundingClientRect().top; if (pt > top + 120) bottom = Math.min(bottom, pt); }
    bottom -= 12;
    const r = el.getBoundingClientRect();
    if (r.top >= top && r.bottom <= bottom) return;
    const dy = r.top < top || r.height > bottom - top ? r.top - top - 12 : r.bottom - bottom + 12;
    window.scrollBy({ top: dy, behavior: App.motion ? "smooth" : "auto" });
  }


  // 清掉不存在的文章或段号（旧版本或导入的进度里可能有）
  Object.keys(App.S.read).forEach((id) => {
    const a = App.artById[id];
    if (!a || !Array.isArray(App.S.read[id])) { delete App.S.read[id]; return; }
    App.S.read[id] = App.S.read[id].filter((n, i, arr) => a.paras.some((x) => x.n === n) && arr.indexOf(n) === i);
  });
  if (App.S.last && !App.artById[App.S.last.a]) App.S.last = null;

  // 网址里的段号不存在时（比如旧链接），回到第一段
  const paraOf = (a, n) => a.paras.find((x) => x.n === +n) || a.paras[0];

  App.views.read = {
    title: "精读",
    render(params) {
      const a = params[0] && App.artById[params[0]];
      if (!a) return listHTML();
      const p = paraOf(a, params[1]);
      markRead(a, p.n);
      return articleHTML(a, p.n);
    },
    mount(root, params) {
      const a = params[0] && App.artById[params[0]];
      if (!a) return;
      const p = paraOf(a, params[1]);
      const idx = a.paras.indexOf(p);
      const go = (n) => { location.hash = `#/read/${a.id}/${n}`; };
      const textEl = root.querySelector(".para-text");
      root.addEventListener("click", (e) => {
        const g = e.target.closest("[data-go]");
        if (g) return go(g.dataset.go);
        const b = e.target.closest("[data-act]");
        if (!b) return;
        if (b.dataset.act === "gist") { App.pref("gist", !(App.pref("gist") === true)); App.rerender(true); }
        if (b.dataset.act === "speak") {
          const reset = () => { b.classList.remove("saying"); b.innerHTML = icon.headphones; markSentence(textEl, null); };
          if (App.tts.busy && b.classList.contains("saying")) { App.tts.stop(); reset(); return; }
          b.classList.add("saying"); b.innerHTML = icon.pause;
          App.tts.speak(p.plain, {
            onsent: (i, n, part) => { const k = p.sents.findIndex((x) => x.text === part.text); markSentence(textEl, k >= 0 ? k : n === p.sents.length ? i : null); },
            onend: reset, onstop: reset
          });
        }
      });
      // 先把本段前两句的朗读取到内存，点朗读马上出声；稍后再取下一段的第一句（翻段后也能马上读）
      p.sents.slice(0, 2).forEach((s) => App.tts.prefetch(s.text));
      const nextP = a.paras[idx + 1];
      clearTimeout(this._pre);
      this._pre = setTimeout(() => { if (nextP && nextP.sents[0]) App.tts.prefetch(nextP.sents[0].text); }, 1500);
      // 横滑翻段
      const card = root.querySelector("#para-card");
      let x0 = null, y0 = 0;
      card.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
      card.addEventListener("touchend", (e) => {
        if (x0 == null) return;
        const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
        x0 = null;
        if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) {
          const t = a.paras[idx + (dx < 0 ? 1 : -1)];
          if (t) go(t.n);
        }
      }, { passive: true });
      this._key = (e) => {
        if (e.target.closest("input, textarea, select") || App.sheetOpen) return;
        if (e.key === "ArrowRight" && a.paras[idx + 1]) go(a.paras[idx + 1].n);
        if (e.key === "ArrowLeft" && a.paras[idx - 1]) go(a.paras[idx - 1].n);
      };
      document.addEventListener("keydown", this._key);
      ["wheel", "touchmove"].forEach((ev) => window.addEventListener(ev, noteScroll, { passive: true }));
      // 翻段后，如果卡片顶部被滚出屏幕，滚回来
      if (App.navDir) requestAnimationFrame(() => {
        const top = card.getBoundingClientRect().top;
        const h = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--top-h")) || 70;
        if (top < h) window.scrollBy({ top: top - h - 70, behavior: App.motion ? "smooth" : "auto" });
      });
    },
    leave() {
      App.tts.stop();
      clearTimeout(this._pre);
      ["wheel", "touchmove"].forEach((ev) => window.removeEventListener(ev, noteScroll));
      if (this._key) document.removeEventListener("keydown", this._key); this._key = null;
    }
  };
})();
