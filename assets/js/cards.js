/* 抽卡复习：点进来就开始，卡片出现时自动朗读，左右滑动评分 */
(function () {
  "use strict";
  const { esc, icon, $ } = App;
  let sess = null;
  let anim = null; // 下一次渲染时卡片怎么进场：flip / next

  const defaults = { unit: "all", art: "", type: "mix", order: "smart", size: 20, face: "en" };
  const opts = () => Object.assign({}, defaults, App.pref("cards") || {});
  const setOpt = (k, v) => { const o = opts(); o[k] = v; if (k === "unit") o.art = ""; App.pref("cards", o); };
  const autoplay = () => App.S.autoplay !== false;

  function pool(o) {
    let items = [];
    if (o.type !== "s") items = items.concat(App.vocab.map((v) => ({ id: v.id, a: v.a, unit: v.unit })));
    if (o.type !== "w") items = items.concat(App.sents.map((s) => ({ id: s.id, a: s.a, unit: s.unit })));
    if (o.unit !== "all") items = items.filter((x) => x.unit === +o.unit);
    if (o.art) items = items.filter((x) => x.a === o.art);
    if (o.order === "star") { const st = App.stars(); items = items.filter((x) => st.has(x.id)); }
    if (o.order === "weak") items = items.filter((x) => { const c = App.S.cards[x.id]; return c && (c.b <= 1 || c.l > 0); });
    return items;
  }
  function buildQueue(o) {
    const items = pool(o);
    const now = Date.now();
    const st = (id) => App.S.cards[id];
    let q;
    if (o.order === "random") q = App.shuffle(items);
    else {
      const due = items.filter((x) => st(x.id) && st(x.id).d <= now).sort((a, b) => st(a.id).d - st(b.id).d);
      const fresh = items.filter((x) => !st(x.id));
      const rest = items.filter((x) => st(x.id) && st(x.id).d > now).sort((a, b) => st(a.id).b - st(b.id).b || st(a.id).d - st(b.id).d);
      q = o.order === "smart" ? due.concat(fresh, rest) : due.concat(App.shuffle(fresh.concat(rest)));
    }
    return q.slice(0, o.size === "all" ? q.length : +o.size).map((x) => x.id);
  }
  function newSession() {
    const o = opts();
    const queue = buildQueue(o);
    sess = queue.length ? { queue, i: 0, flipped: false, res: [[], [], []], again: {}, face: o.face, total: queue.length } : { empty: true };
  }

  /* ---------- 卡面 ---------- */
  const sayOf = (id) => { const c = App.cardById(id); return id[0] === "w" ? c.head : c.en; };
  function front(id, face) {
    const c = App.cardById(id);
    if (id[0] === "w") {
      if (face === "zh") return `<div class="fc-zh">${esc(c.z)}</div><div class="fc-pos">${esc(c.p)}</div><div class="serif" style="font-size:26px;letter-spacing:.08em">${esc(c.ans[0] + " " + "_ ".repeat(Math.max(0, c.ans.length - 1)).trim())}</div>`;
      const ipa = App.ipa(c.head);
      return `<div class="fc-word">${esc(c.head)}</div>${ipa ? `<div class="ipa">${esc(ipa)}</div>` : ""}<div class="fc-pos">${esc(c.p)}</div>`;
    }
    if (face === "zh") return `<div class="fc-sent zh">${esc(c.zh)}</div>`;
    return `<div class="fc-sent">${esc(c.en)}</div>`;
  }
  function back(id, face) {
    const c = App.cardById(id);
    if (id[0] === "w") {
      const rows = [];
      if (c.c) rows.push(["搭配", c.c]);
      if (c.f) rows.push(["词族", c.f]);
      if (c.t) rows.push(["提示", c.t]);
      const ipa = App.ipa(c.head);
      return `
        <div class="fc-head"><span class="fc-word">${esc(c.head)}</span>${ipa ? `<span class="ipa">${esc(ipa)}</span>` : ""}<span class="fc-pos">${esc(c.p)}</span></div>
        <div class="fc-zh" style="text-align:left">${esc(c.z)}</div>
        ${c.ctx ? `<div class="ctx">${App.ctxHTML(c)}</div>` : ""}
        ${rows.length ? `<dl class="kv">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join("")}</dl>` : ""}`;
    }
    return `
      ${face === "zh" ? `<div class="fc-sent">${esc(c.en)}</div><div class="muted" style="font-size:15.5px">${esc(c.zh)}</div>` : `<div class="fc-sent zh" style="font-size:19px">${esc(c.zh)}</div><div class="fc-sent" style="font-size:16.5px;color:var(--ink-2)">${esc(c.en)}</div>`}
      <div class="chips">${c.k.map((k) => `<span class="tag hl">${esc(k)}</span>`).join("")}</div>`;
  }

  function topBar(s) {
    const done = s.res[0].length + s.res[1].length + s.res[2].length;
    const total = s.total + Object.keys(s.again).length;
    return `<div class="session-top">
      <button class="icon-btn" data-act="quit" aria-label="结束本组">${icon.x}</button>
      <div class="progress"><i style="width:${(done / total) * 100}%"></i></div>
      <span class="num">${Math.min(s.i + 1, s.queue.length)} / ${s.queue.length}</span>
      <button class="icon-btn ${autoplay() ? "" : "off"}" data-act="auto" aria-label="${autoplay() ? "关闭自动朗读" : "打开自动朗读"}">${autoplay() ? icon.speak : icon.mute}</button>
      <button class="icon-btn" data-act="opts" aria-label="范围与设置">${icon.sliders}</button>
    </div>`;
  }

  function sessionHTML() {
    const s = sess;
    if (s.i >= s.queue.length) return summaryHTML();
    const id = s.queue[s.i];
    const starred = App.S.stars.includes(id);
    const left = s.queue.length - s.i;
    return `
    <div class="session">
      ${topBar(s)}
      <div class="deck" id="deck">
        ${left > 2 ? '<div class="deck-ghost g2" aria-hidden="true"></div>' : ""}${left > 1 ? '<div class="deck-ghost g1" aria-hidden="true"></div>' : ""}
        <article class="fcard" id="fcard" tabindex="0" aria-label="卡片，点按翻面">
          <span class="swipe-hint l">不认识</span><span class="swipe-hint r">认识</span>
          <div class="fc-top">
            <button class="icon-btn" data-say="${esc(sayOf(id))}" aria-label="朗读">${icon.speak}</button>
            <span class="spacer"></span>
            <button class="icon-btn ${starred ? "on" : ""}" data-act="star" aria-label="收藏">${starred ? icon.starFill : icon.star}</button>
          </div>
          <div class="fc-mid ${s.flipped ? "fc-back" : ""}">${s.flipped ? back(id, s.face) : front(id, s.face)}</div>
        </article>
      </div>
      <div class="rate">
        ${s.flipped ? `
          <button class="btn" data-rate="0">不认识</button>
          <button class="btn" data-rate="1">模糊</button>
          <button class="btn primary" data-rate="2">认识</button>` : `
          <button class="btn primary lg" data-act="flip" style="grid-column:1/-1">翻面</button>`}
      </div>
    </div>`;
  }

  function summaryHTML() {
    const s = sess;
    const n0 = s.res[0].length, n1 = s.res[1].length, n2 = s.res[2].length, n = n0 + n1 + n2 || 1;
    const weak = Array.from(new Set(s.res[0].concat(s.res[1])));
    return `
    <div class="session">
      <div class="summary card" data-celebrate="${n2 && n2 >= n * 0.7 ? 1 : 0}">
        <div class="big">${n2}<small> / ${n0 + n1 + n2}</small></div>
        <div class="bar"><i class="b2" style="width:${(n2 / n) * 100}%"></i><i class="b1" style="width:${(n1 / n) * 100}%"></i><i class="b0" style="width:${(n0 / n) * 100}%"></i></div>
        <div class="legend3"><span><i style="background:var(--hl)"></i>认识 ${n2}</span><span><i style="background:var(--ink-4)"></i>模糊 ${n1}</span><span><i style="background:var(--ink)"></i>不认识 ${n0}</span></div>
        <div class="sh-actions" style="justify-content:center;margin-top:28px">
          <button class="btn primary" data-act="again">再来一组</button>
          <a class="btn ghost" href="#/">首页</a>
        </div>
      </div>
      ${weak.length ? `<div class="sec"><div class="pt-list">${weak.map((id) => {
        const c = App.cardById(id);
        return id[0] === "w" ? `<button class="pt" data-v="${esc(c.k)}"><b>${esc(c.head)}</b><span>${esc(c.z)}</span></button>` : `<button class="pt s" data-sent="${id}"><b>${esc(c.en)}</b></button>`;
      }).join("")}</div></div>` : ""}
    </div>`;
  }

  function emptyHTML() {
    return `<div class="session"><div class="summary card">
      <div class="h-m">这个范围里没有卡片</div>
      <div class="sh-actions" style="justify-content:center"><button class="btn primary" data-act="opts">${icon.sliders}调整范围</button></div>
    </div></div>`;
  }

  /* ---------- 范围与设置（弹层） ---------- */
  function optsSheet() {
    const o = opts();
    const arts = App.arts.filter((a) => o.unit === "all" || a.unit === +o.unit);
    const chip = (key, val, label) => `<button class="chip ${String(o[key]) === String(val) ? "on" : ""}" data-opt="${key}" data-val="${val}">${label}</button>`;
    App.openSheet(`
      <div class="sh-title" id="sheet-title">范围</div>
      <div class="opt-group"><div class="chips">${chip("unit", "all", "全部")}${[5, 6, 7, 8].map((u) => chip("unit", u, "Unit " + u)).join("")}</div>
        <select class="select" data-opt-sel="art" style="margin-top:10px" aria-label="只看某一篇">
          <option value="">全部文章</option>
          ${arts.map((a) => `<option value="${a.id}" ${o.art === a.id ? "selected" : ""}>Unit ${a.unit} / ${esc(a.title)}</option>`).join("")}
        </select></div>
      <div class="opt-group"><span class="label">卡片</span><div class="chips">${chip("type", "mix", "词和句")}${chip("type", "w", "加粗词")}${chip("type", "s", "重点句")}</div></div>
      <div class="opt-group"><span class="label">正面</span><div class="chips">${chip("face", "en", "英文")}${chip("face", "zh", "中文")}</div></div>
      <div class="opt-group"><span class="label">顺序</span><div class="chips">${chip("order", "smart", "到期优先")}${chip("order", "random", "随机")}${chip("order", "weak", "不熟的")}${chip("order", "star", "收藏")}</div></div>
      <div class="opt-group"><span class="label">每组</span><div class="chips">${[10, 20, 40].map((x) => chip("size", x, x + " 张")).join("")}${chip("size", "all", "全部")}</div></div>
    `, {
      mount(root) {
        const apply = () => { App.tts.stop(); newSession(); anim = "next"; App.rerender(true); optsSheet(); };
        root.addEventListener("click", (e) => { const b = e.target.closest("[data-opt]"); if (b) { setOpt(b.dataset.opt, b.dataset.val); apply(); } });
        const sel = root.querySelector("[data-opt-sel]");
        sel.addEventListener("change", () => { const o = opts(); o.art = sel.value; App.pref("cards", o); apply(); });
      }
    });
  }

  /* ---------- 交互 ---------- */
  function flip() {
    if (!sess || sess.flipped) return;
    const card = $("#fcard");
    const go = () => { sess.flipped = true; anim = "flip"; App.rerender(true); };
    if (!card || !App.motion || !card.animate) return go();
    card.style.transition = "none";
    card.animate([{ transform: "rotateY(0deg)" }, { transform: "rotateY(90deg) scale(.97)" }], { duration: 170, easing: "cubic-bezier(.5, 0, .9, .4)", fill: "forwards" }).finished.then(go, go);
  }
  function rate(r) {
    if (!sess || sess.empty) return;
    const id = sess.queue[sess.i];
    if (!sess.flipped && r !== 0 && r !== 2) return;
    App.rateCard(id, r);
    sess.res[r].push(id);
    if (r === 0 && (sess.again[id] || 0) < 2) {
      sess.again[id] = (sess.again[id] || 0) + 1;
      sess.queue.splice(Math.min(sess.queue.length, sess.i + 4), 0, id);
    }
    sess.i++; sess.flipped = false;
    anim = "next";
    App.rerender(true);
  }

  function bindSwipe(card) {
    let x0 = null, y0 = 0, dx = 0, dy = 0, moved = false, lastX = 0, lastT = 0, vx = 0;
    const hl = card.querySelector(".swipe-hint.l"), hr = card.querySelector(".swipe-hint.r");
    card.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button, a")) return;
      x0 = e.clientX; y0 = e.clientY; dx = dy = 0; moved = false; lastT = performance.now(); lastX = e.clientX; vx = 0;
      card.setPointerCapture && card.setPointerCapture(e.pointerId);
    });
    card.addEventListener("pointermove", (e) => {
      if (x0 == null) return;
      dx = e.clientX - x0; dy = e.clientY - y0;
      const now = performance.now();
      if (now > lastT) { vx = (e.clientX - lastX) / (now - lastT); lastX = e.clientX; lastT = now; }
      if (!moved && Math.abs(dx) < 8) return;
      if (!moved && Math.abs(dy) > Math.abs(dx)) { x0 = null; return; }
      moved = true;
      card.classList.add("dragging");
      card.style.transform = `translate3d(${dx}px, ${dy * 0.15}px, 0) rotate(${dx / 18}deg)`;
      const k = Math.min(1, Math.abs(dx) / 120);
      hl.style.opacity = dx < -24 ? k : 0;
      hr.style.opacity = dx > 24 ? k : 0;
    });
    const end = () => {
      if (x0 == null) return;
      x0 = null;
      card.classList.remove("dragging");
      if (!moved) { flip(); return; }
      if (Math.abs(dx) > 100 || (Math.abs(vx) > 0.6 && Math.abs(dx) > 30)) {
        const dirn = dx > 0 ? 1 : -1, r = dirn > 0 ? 2 : 0;
        if (!sess.flipped) sess.flipped = true; // 没翻面直接滑，按评分处理
        if (card.animate && App.motion) {
          card.style.transition = "none";
          card.animate([{ transform: card.style.transform }, { transform: `translate3d(${dirn * innerWidth * 1.1}px, ${dy * 0.3 + 40}px, 0) rotate(${dirn * 28}deg)` }],
            { duration: Math.max(180, 380 - Math.abs(vx) * 120), easing: "cubic-bezier(.3, .5, .6, 1)", fill: "forwards" }).finished.then(() => rate(r), () => rate(r));
        } else rate(r);
      } else { card.style.transform = ""; hl.style.opacity = 0; hr.style.opacity = 0; }
    };
    card.addEventListener("pointerup", end);
    card.addEventListener("pointercancel", end);
  }

  function onKey(e) {
    if (!sess || sess.empty || location.hash.indexOf("#/cards") !== 0 || App.sheetOpen) return;
    if (e.target.closest("input, textarea, select")) return;
    if (sess.i >= sess.queue.length) return;
    const k = e.key;
    if (k === " " || k === "Enter") { e.preventDefault(); sess.flipped ? rate(2) : flip(); }
    else if (k === "1" || k === "ArrowLeft") { if (!sess.flipped && k === "1") return flip(); sess.flipped = true; rate(0); }
    else if (k === "2") { if (sess.flipped) rate(1); }
    else if (k === "3" || k === "ArrowRight") { if (!sess.flipped && k === "3") return flip(); sess.flipped = true; rate(2); }
    else if (k.toLowerCase() === "p") { const b = document.querySelector("#fcard [data-say]"); b && b.click(); }
  }
  document.addEventListener("keydown", onKey);

  App.views.cards = {
    title: "抽卡",
    render(params, query) {
      if (query.go) history.replaceState(null, "", "#/cards");
      if (!sess) newSession();
      return sess.empty ? emptyHTML() : sessionHTML();
    },
    mount(root) {
      root.addEventListener("click", (e) => {
        const b = e.target.closest("[data-act], [data-rate]");
        if (!b) return;
        const act = b.dataset.act;
        if (b.dataset.rate) return rate(+b.dataset.rate);
        if (act === "flip") flip();
        else if (act === "opts") optsSheet();
        else if (act === "quit") {
          App.tts.stop();
          if (sess && sess.i > 0) { sess.queue = sess.queue.slice(0, sess.i); sess.total = sess.i; App.rerender(); }
          else { sess = null; location.hash = "#/"; }
        }
        else if (act === "again") { newSession(); anim = "next"; App.rerender(); }
        else if (act === "auto") {
          App.S.autoplay = !autoplay(); App.save();
          b.classList.toggle("off", !autoplay()); b.innerHTML = autoplay() ? icon.speak : icon.mute;
          if (!autoplay()) App.tts.stop();
          App.toast(autoplay() ? "自动朗读已打开" : "自动朗读已关闭");
        }
        else if (act === "star") { const id = sess.queue[sess.i]; const on = App.toggleStar(id); b.classList.toggle("on", on); b.innerHTML = on ? icon.starFill : icon.star; }
      });
      const card = root.querySelector("#fcard");
      card && bindSwipe(card);
      if (card && anim && App.motion && card.animate) {
        if (anim === "flip") card.animate([{ transform: "rotateY(-90deg) scale(.97)" }, { transform: "none" }], { duration: 620, easing: App.SPRING_SOFT });
        else card.animate([{ transform: "translate3d(0, 26px, 0) scale(.9)", opacity: .4 }, { transform: "none", opacity: 1 }], { duration: 620, easing: App.SPRING_SOFT });
      }
      // 卡片一出现就读：英文面在出现时读，中文面在翻过来后读
      if (card && autoplay()) {
        const readNow = sess.flipped ? anim === "flip" && sess.face === "zh" : sess.face !== "zh";
        if (readNow) { const sb = card.querySelector("[data-say]"); sb && sb.click(); }
        const nx = sess.queue[sess.i + 1];
        if (nx) App.tts.prefetch(sayOf(nx));
      }
      anim = null;
      if (root.querySelector("[data-celebrate='1']")) setTimeout(() => App.confetti(), 250);
    },
    leave() { App.tts.stop(); }
  };
})();
