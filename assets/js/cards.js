/* 抽卡复习：加粗词 + 重点句，左右滑动评分 */
(function () {
  "use strict";
  const { esc, icon, $ } = App;
  let sess = null;

  const defaults = { unit: "all", art: "", type: "mix", order: "smart", size: 20, face: "en" };
  const opts = () => Object.assign({}, defaults, App.pref("cards") || {});
  const setOpt = (k, v) => { const o = opts(); o[k] = v; if (k === "unit") o.art = ""; App.pref("cards", o); };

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
  function counts(items) {
    const now = Date.now();
    let fresh = 0, due = 0, ok = 0;
    items.forEach((x) => { const c = App.S.cards[x.id]; if (!c) fresh++; else { if (c.d <= now) due++; if (c.b >= 3) ok++; } });
    return { fresh, due, ok, n: items.length };
  }
  function buildQueue(o, sizeOverride) {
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
    const size = sizeOverride || (o.size === "all" ? q.length : +o.size);
    return q.slice(0, size).map((x) => x.id);
  }
  function start(sizeOverride) {
    const o = opts();
    const queue = buildQueue(o, sizeOverride);
    if (!queue.length) { App.toast(o.order === "star" ? "还没有收藏的卡片" : o.order === "weak" ? "还没有不熟的卡片，先去学新卡" : "这个范围里没有卡片"); return; }
    sess = { queue, i: 0, flipped: false, res: [[], [], []], again: {}, face: o.face, total: queue.length };
    App.rerender();
  }

  /* ---------- 卡面 ---------- */
  function front(id, face) {
    const c = App.cardById(id);
    if (id[0] === "w") {
      if (face === "zh") {
        const blanks = c.ans.length > 1 ? c.ans[0] + " " + "_ ".repeat(c.ans.length - 1).trim() : c.ans;
        return `<div class="fc-zh">${esc(c.z)}</div><div class="fc-pos">${esc(c.p)}</div><div class="serif" style="font-size:24px;letter-spacing:.06em;color:var(--blue)">${esc(blanks)}</div>`;
      }
      const fm = c.surf.toLowerCase() !== c.head.toLowerCase() ? `<div class="faint small">文中：${esc(c.surf)}</div>` : "";
      return `<div class="fc-word">${esc(c.head)}</div><div class="fc-pos">${esc(c.p)}</div>${fm}`;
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
      return `
        <div class="fc-head"><span class="fc-word">${esc(c.head)}</span><span class="fc-pos">${esc(c.p)}${c.surf.toLowerCase() !== c.head.toLowerCase() ? "　文中：" + esc(c.surf) : ""}</span></div>
        <div class="fc-zh" style="text-align:left">${esc(c.z)}</div>
        ${c.ctx ? `<div class="ctx">${App.ctxHTML(c)}<span class="src">Unit ${c.unit}，第 ${c.pn} 段</span></div>` : ""}
        ${rows.length ? `<dl class="kv">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join("")}</dl>` : ""}`;
    }
    return `
      ${face === "zh" ? `<div class="fc-sent">${esc(c.en)}</div><div class="muted" style="font-size:15px">${esc(c.zh)}</div>` : `<div class="fc-sent zh" style="font-size:19px">${esc(c.zh)}</div><div class="fc-sent" style="font-size:16px;color:var(--ink-2)">${esc(c.en)}</div>`}
      <div class="chips">${c.k.map((k) => `<span class="tag hl">${esc(k)}</span>`).join("")}</div>`;
  }
  function deckBg(id) {
    const c = App.cardById(id);
    if (id[0] === "w") return { t: c.head, cls: "" };
    return { t: c.en.split(" ").slice(0, 6).join(" ") + "…", cls: "sentence" };
  }

  function sessionHTML() {
    const s = sess;
    if (s.i >= s.queue.length) return summaryHTML();
    const id = s.queue[s.i];
    const c = App.cardById(id);
    const isW = id[0] === "w";
    const starred = App.S.stars.includes(id);
    const bg = deckBg(id);
    const done = s.res[0].length + s.res[1].length + s.res[2].length;
    const say = isW ? c.head : c.en;
    return `
    <div class="session">
      <div class="session-top">
        <button class="icon-btn" data-act="quit" aria-label="结束本组">${icon.x}</button>
        <div class="progress"><i style="width:${(done / (s.total + Object.keys(s.again).length)) * 100}%"></i></div>
        <span class="num small muted">${Math.min(s.i + 1, s.queue.length)} / ${s.queue.length}</span>
      </div>
      <div class="deck" id="deck">
        <div class="deck-bg ${bg.cls}" aria-hidden="true">${esc(bg.t)}</div>
        <article class="fcard glass" id="fcard" tabindex="0" aria-label="卡片，点按翻面">
          <span class="swipe-hint l">不认识</span><span class="swipe-hint r">认识</span>
          <div class="fc-top">
            <span class="tag ${isW ? "hl" : "blue"}">${isW ? "加粗词" : "重点句"}</span>
            <span class="fc-src">${esc(App.srcLabel(c.a))}</span>
            <button class="icon-btn" data-say="${esc(say)}" aria-label="朗读">${icon.speak}</button>
            <button class="icon-btn ${starred ? "on" : ""}" data-act="star" aria-label="收藏">${icon.star}</button>
          </div>
          <div class="fc-mid ${s.flipped ? "fc-back" : ""}">${s.flipped ? back(id, s.face) : front(id, s.face)}</div>
          <div class="fc-hint">${s.flipped ? "右滑认识，左滑不认识" : "点按卡片翻面"}</div>
        </article>
      </div>
      <div class="rate">
        ${s.flipped ? `
          <button class="btn red" data-rate="0">不认识<small>马上再来</small></button>
          <button class="btn amber" data-rate="1">模糊<small>今晚再看</small></button>
          <button class="btn blue" data-rate="2">认识<small>过几天再看</small></button>` : `
          <button class="btn primary" data-act="flip" style="grid-column:1/-1">翻面</button>`}
      </div>
      <div class="kbd-hint">键盘：空格翻面，1 / 2 / 3 评分，← 不认识，→ 认识</div>
    </div>`;
  }
  function summaryHTML() {
    const s = sess;
    const n0 = s.res[0].length, n1 = s.res[1].length, n2 = s.res[2].length;
    const weak = Array.from(new Set(s.res[0].concat(s.res[1])));
    return `
    <div class="session">
      <div class="summary glass">
        <div class="muted">本组完成</div>
        <div class="big">${n2}<span class="faint" style="font-size:28px"> / ${n0 + n1 + n2}</span></div>
        <div class="muted">认识 ${n2} 次，模糊 ${n1} 次，不认识 ${n0} 次</div>
        <div class="sh-actions" style="justify-content:center;margin-top:26px">
          <button class="btn primary" data-act="again">再来一组</button>
          <button class="btn" data-act="setup">换个范围</button>
          <a class="btn ghost" href="#/">回首页</a>
        </div>
      </div>
      ${weak.length ? `<div class="sec" style="margin-top:28px"><div class="sec-head"><h3 class="h-m">这组里没记牢的</h3></div><div class="pt-list">${weak.map((id) => {
        const c = App.cardById(id);
        return id[0] === "w" ? `<button class="pt" data-v="${esc(c.k)}"><b>${esc(c.head)}</b><span>${esc(c.z)}</span></button>` : `<button class="pt s" data-sent="${id}"><b>${esc(c.en)}</b></button>`;
      }).join("")}</div></div>` : ""}
    </div>`;
  }

  function setupHTML() {
    const o = opts();
    const items = pool(o);
    const k = counts(items);
    const arts = App.arts.filter((a) => o.unit === "all" || a.unit === +o.unit);
    const chip = (key, val, label) => `<button class="chip ${String(o[key]) === String(val) ? "on" : ""}" data-opt="${key}" data-val="${val}">${label}</button>`;
    return `
    <div class="sec-head" style="margin-top:8px"><div><h1 class="h-l">抽卡复习</h1><p class="muted" style="margin:6px 0 0">加粗词 ${App.vocab.length} 张，重点句 ${App.sents.length} 张。认识的会隔几天再出现，不认识的本组里再来一次。</p></div></div>
    <div class="cards-setup">
      <div class="panel glass">
        <div class="opt-group"><span class="label">范围</span>
          <div class="chips">${chip("unit", "all", "全部")}${[5, 6, 7, 8].map((u) => chip("unit", u, "Unit " + u)).join("")}</div>
          <select class="select select-art" data-opt="art" aria-label="只看某一篇">
            <option value="">${o.unit === "all" ? "全部文章" : "Unit " + o.unit + " 全部文章"}</option>
            ${arts.map((a) => `<option value="${a.id}" ${o.art === a.id ? "selected" : ""}>Unit ${a.unit} / ${esc(a.title)}</option>`).join("")}
          </select>
        </div>
        <div class="opt-group"><span class="label">卡片</span><div class="chips">${chip("type", "mix", "词 + 句")}${chip("type", "w", "只要加粗词")}${chip("type", "s", "只要重点句")}</div></div>
        <div class="opt-group"><span class="label">正面显示</span><div class="chips">${chip("face", "en", "英文，回想中文")}${chip("face", "zh", "中文，回想英文")}</div></div>
        <div class="opt-group"><span class="label">顺序</span><div class="chips">${chip("order", "smart", "到期优先，再学新卡")}${chip("order", "random", "随机")}${chip("order", "weak", "只看不熟的")}${chip("order", "star", "只看收藏")}</div></div>
        <div class="opt-group"><span class="label">每组张数</span><div class="chips">${[10, 20, 40].map((n) => chip("size", n, n + " 张")).join("")}${chip("size", "all", "全部")}</div></div>
      </div>
      <div class="panel glass">
        <div class="muted small">当前范围</div>
        <div class="stat3">
          <div><b>${k.fresh}</b><span>新卡</span></div>
          <div><b>${k.due}</b><span>到期</span></div>
          <div><b>${k.ok}</b><span>已掌握</span></div>
        </div>
        <button class="btn primary lg block" data-act="start" ${k.n ? "" : "disabled"}>开始抽卡（${o.size === "all" ? k.n : Math.min(+o.size, k.n)} 张）</button>
        <p class="faint small" style="margin:12px 0 0">「已掌握」指连续认识 3 次以上。手机上左右滑动评分，电脑上用方向键。</p>
      </div>
    </div>`;
  }

  /* ---------- 交互 ---------- */
  function flip() {
    if (!sess || sess.flipped) return;
    const card = $("#fcard");
    const go = () => { sess.flipped = true; App.rerender(true); };
    if (!card || matchMedia("(prefers-reduced-motion: reduce)").matches) return go();
    card.classList.add("flip-out");
    setTimeout(() => {
      go();
      const n = $("#fcard");
      if (n) { n.style.transform = "scaleX(.02)"; n.style.transition = "none"; requestAnimationFrame(() => { n.style.transition = ""; n.style.transform = ""; }); }
    }, 150);
  }
  function rate(r) {
    if (!sess) return;
    const id = sess.queue[sess.i];
    if (!sess.flipped && r !== 0 && r !== 2) return;
    App.rateCard(id, r);
    sess.res[r].push(id);
    if (r === 0 && (sess.again[id] || 0) < 2) {
      sess.again[id] = (sess.again[id] || 0) + 1;
      const at = Math.min(sess.queue.length, sess.i + 4);
      sess.queue.splice(at, 0, id);
    }
    sess.i++; sess.flipped = false;
    App.rerender(true);
  }

  function bindSwipe(card) {
    let x0 = null, y0 = 0, dx = 0, dy = 0, moved = false;
    const hl = card.querySelector(".swipe-hint.l"), hr = card.querySelector(".swipe-hint.r");
    card.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button, a")) return;
      x0 = e.clientX; y0 = e.clientY; dx = dy = 0; moved = false;
      card.setPointerCapture && card.setPointerCapture(e.pointerId);
    });
    card.addEventListener("pointermove", (e) => {
      if (x0 == null) return;
      dx = e.clientX - x0; dy = e.clientY - y0;
      if (!moved && Math.abs(dx) < 8) return;
      if (!moved && Math.abs(dy) > Math.abs(dx)) { x0 = null; return; }
      moved = true;
      card.classList.add("dragging");
      card.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`;
      hl.style.opacity = dx < -30 ? Math.min(1, -dx / 110) : 0;
      hr.style.opacity = dx > 30 ? Math.min(1, dx / 110) : 0;
    });
    const end = () => {
      if (x0 == null) return;
      x0 = null;
      card.classList.remove("dragging");
      if (!moved) { flip(); return; }
      if (Math.abs(dx) > 100) {
        card.style.transition = "transform .25s ease-in";
        card.style.transform = `translateX(${dx > 0 ? 140 : -140}vw) rotate(${dx > 0 ? 20 : -20}deg)`;
        const r = dx > 0 ? 2 : 0;
        if (!sess.flipped) sess.flipped = true; // 未翻面直接滑，按评分处理
        setTimeout(() => rate(r), 180);
      } else {
        card.style.transform = ""; hl.style.opacity = 0; hr.style.opacity = 0;
      }
    };
    card.addEventListener("pointerup", end);
    card.addEventListener("pointercancel", end);
  }

  function onKey(e) {
    if (!sess || location.hash.indexOf("#/cards") !== 0 || App.sheetOpen) return;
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
      if (query.go === "plan" && !sess) {
        const P = App.plan();
        const o = opts(); o.order = "smart"; o.unit = "all"; o.art = ""; o.type = "mix"; App.pref("cards", o);
        const want = Math.max(10, Math.min(60, (P.today.gc || 20) - (P.today.cards || 0)));
        history.replaceState(null, "", "#/cards");
        const q = buildQueue(o, want);
        if (q.length) sess = { queue: q, i: 0, flipped: false, res: [[], [], []], again: {}, face: o.face, total: q.length };
      }
      return sess ? sessionHTML() : setupHTML();
    },
    mount(root) {
      root.addEventListener("click", (e) => {
        const b = e.target.closest("[data-opt], [data-act], [data-rate]");
        if (!b) return;
        if (b.dataset.opt && b.tagName !== "SELECT") { setOpt(b.dataset.opt, b.dataset.val); App.rerender(true); return; }
        const act = b.dataset.act;
        if (b.dataset.rate) return rate(+b.dataset.rate);
        if (act === "start") start();
        else if (act === "flip") flip();
        else if (act === "quit") { if (sess && sess.i > 0) { sess.queue = sess.queue.slice(0, sess.i); sess.total = sess.i; } else sess = null; App.rerender(); }
        else if (act === "again") { sess = null; start(); }
        else if (act === "setup") { sess = null; App.rerender(); }
        else if (act === "star") { const id = sess.queue[sess.i]; const on = App.toggleStar(id); b.classList.toggle("on", on); }
      });
      const sel = root.querySelector("select[data-opt]");
      sel && sel.addEventListener("change", () => { setOpt("art", sel.value); const o = opts(); o.art = sel.value; App.pref("cards", o); App.rerender(true); });
      const card = root.querySelector("#fcard");
      card && bindSwipe(card);
    },
    leave() { App.tts.stop(); }
  };
})();
