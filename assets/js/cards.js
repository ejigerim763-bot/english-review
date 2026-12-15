/* 抽卡复习：点进来就开始；点卡片翻面，再点翻回来；不认识 / 模糊的词本轮隔几张再出现，直到认识 */
(function () {
  "use strict";
  const { esc, icon, $ } = App;
  let sess = null;
  let anim = null; // 下一次渲染时卡片怎么进场：flip / unflip / next

  const defaults = { unit: "all", art: "", type: "mix", order: "smart", size: 20, face: "en" };
  const opts = () => {
    const o = Object.assign({}, defaults, App.pref("cards") || {});
    if (!["all", "custom", "review"].includes(o.unit) && !App.units.includes(+o.unit)) { o.unit = "all"; o.art = ""; } // 删掉的单元
    if (o.art && !App.artById[o.art]) o.art = "";
    return o;
  };
  const setOpt = (k, v) => { const o = opts(); o[k] = v; if (k === "unit") o.art = ""; App.pref("cards", o); };
  const autoplay = () => App.S.autoplay !== false;
  const KIND = { new: "新词", review: "复习", learn: "再学", spot: "抽查" };

  // 当前范围里的卡片（隐藏的词不算）
  function scopeIds(o) {
    let items = [];
    if (o.type !== "s") items = items.concat(App.vocab.filter((v) => !App.words.isHidden(v.id)).map((v) => ({ id: v.id, a: v.a, unit: v.unit, custom: v.custom, rv: v.rv })));
    if (o.type !== "w") items = items.concat(App.sents.map((s) => ({ id: s.id, a: s.a, unit: s.unit })));
    if (o.unit === "custom") items = items.filter((x) => x.custom);
    else if (o.unit === "review") items = items.filter((x) => x.rv); // 老师复习资料里考到的词
    else if (o.unit !== "all") items = items.filter((x) => x.unit === +o.unit);
    if (o.art) items = items.filter((x) => x.a === o.art);
    if (o.order === "star") { const st = App.stars(); items = items.filter((x) => st.has(x.id)); }
    return items.map((x) => x.id);
  }
  function newSession(review) {
    const o = opts();
    const ids = scopeIds(o);
    let r;
    if (review) {
      const known = ids.filter((id) => App.mastered(id));
      const q = App.sample(known, o.size === "all" ? known.length : +o.size);
      r = { queue: q, kind: Object.fromEntries(q.map((id) => [id, "spot"])) };
    } else r = App.srs.buildRound(ids, o);
    sess = r.queue.length
      ? { ids, queue: r.queue, kind: r.kind, i: 0, flipped: false, revealed: false, failed: {}, need: {}, seen: new Set(), done: new Set(), total: r.queue.length, learned: [], wrong: 0, face: o.face }
      : { empty: true, ids, anyKnown: ids.some((id) => App.mastered(id)) };
  }

  /* ---------- 卡面 ---------- */
  const sayOf = (id) => { const c = App.cardById(id); return id[0] === "w" ? c.head : c.en; };
  function front(id, face) {
    const c = App.cardById(id);
    if (id[0] === "w") {
      if (face === "zh") return `<div class="fc-zh">${esc(c.z)}</div><div class="fc-pos">${esc(c.p)}</div><div class="serif" style="font-size:26px;letter-spacing:.08em">${esc(c.ans[0] + " " + "_ ".repeat(Math.max(0, c.ans.length - 1)).trim())}</div>`;
      const ipa = App.ipa(c.head);
      const hint = App.isLeech(id) && c.ctx ? `<div class="fc-hint"><span class="tag">易错</span>${App.ctxHTML(c)}</div>` : "";
      return `<div class="fc-word">${esc(c.head)}</div>${ipa ? `<div class="ipa">${esc(ipa)}</div>` : ""}<div class="fc-pos">${esc(c.p)}</div>${hint}`;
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
        ${c.ctx ? `<div class="ctx">${App.ctxHTML(c)}</div>` : c.ex ? `<div class="ctx">${esc(c.ex)}</div>` : ""}
        ${rows.length ? `<dl class="kv">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join("")}</dl>` : ""}`;
    }
    return `
      ${face === "zh" ? `<div class="fc-sent">${esc(c.en)}</div><div class="muted" style="font-size:15.5px">${esc(c.zh)}</div>` : `<div class="fc-sent zh" style="font-size:19px">${esc(c.zh)}</div><div class="fc-sent" style="font-size:16.5px;color:var(--ink-2)">${esc(c.en)}</div>`}
      <div class="chips">${c.k.map((k) => `<span class="tag hl">${esc(k)}</span>`).join("")}</div>`;
  }

  function topBar(s) {
    return `<div class="session-top">
      <button class="icon-btn" data-act="quit" aria-label="结束本组">${icon.x}</button>
      <div class="progress hl"><i style="width:${(s.done.size / s.total) * 100}%"></i></div>
      <span class="num">${s.done.size} / ${s.total}</span>
      <button class="icon-btn ${autoplay() ? "" : "off"}" data-act="auto" aria-label="${autoplay() ? "关闭自动朗读" : "打开自动朗读"}">${autoplay() ? icon.speak : icon.mute}</button>
      <a class="icon-btn" href="#/words" aria-label="单词库">${icon.bookmark}</a>
      <button class="icon-btn" data-act="opts" aria-label="范围与设置">${icon.sliders}</button>
    </div>`;
  }

  // 错过的词还差最后一次时，换成中文面，逼自己回想出英文（主动回忆比再认更牢）
  function faceOf(id) {
    const s = sess;
    return s.failed[id] && s.need[id] === 1 && id[0] === "w" && s.face === "en" ? "zh" : s.face;
  }

  function sessionHTML() {
    const s = sess;
    if (s.i >= s.queue.length) return summaryHTML();
    const id = s.queue[s.i];
    const starred = App.S.stars.includes(id);
    const left = s.queue.length - s.i;
    const again = s.failed[id];
    const face = faceOf(id);
    const label = again ? (face !== s.face ? "看中文想英文" : `还要认对 ${s.need[id]} 次`) : KIND[s.kind[id]] || "";
    return `
    <div class="session">
      ${topBar(s)}
      <div class="deck" id="deck">
        ${left > 2 ? '<div class="deck-ghost g2" aria-hidden="true"></div>' : ""}${left > 1 ? '<div class="deck-ghost g1" aria-hidden="true"></div>' : ""}
        <article class="fcard ${s.flipped ? "is-back" : ""}" id="fcard" tabindex="0" aria-label="${s.flipped ? "背面，点按翻回正面" : "正面，点按翻面"}">
          <span class="swipe-hint l">不认识</span><span class="swipe-hint r">认识</span>
          <div class="fc-top">
            <button class="icon-btn" data-say="${esc(sayOf(id))}" aria-label="朗读">${icon.speak}</button>
            <span class="fc-kind ${again ? "again" : ""}">${label}</span>
            <button class="icon-btn ${starred ? "on" : ""}" data-act="star" aria-label="收藏">${starred ? icon.starFill : icon.star}</button>
          </div>
          <div class="fc-mid ${s.flipped ? "fc-back" : ""}">${s.flipped ? back(id, face) : front(id, face)}</div>
        </article>
      </div>
      <div class="rate">
        ${s.revealed ? `
          <button class="btn" data-rate="0">不认识</button>
          <button class="btn" data-rate="1">模糊</button>
          <button class="btn primary" data-rate="2">认识</button>` : `
          <button class="btn primary lg" data-act="flip" style="grid-column:1/-1">翻面</button>`}
      </div>
    </div>`;
  }

  function summaryHTML() {
    const s = sess;
    const words = s.learned.filter((id) => id[0] === "w" && App.cardById(id));
    const probe = Object.keys(s.failed).filter((id) => id[0] === "w" && App.cardById(id) && !App.mastered(id));
    const L = App.srs.dayLog();
    const todayN = L.n.concat(L.r).filter((id) => id[0] === "w").length;
    return `
    <div class="session">
      <div class="summary card" data-celebrate="${s.wrong <= Math.ceil(s.total * 0.3) ? 1 : 0}">
        <div class="muted">这一组新打勾</div>
        <div class="big">${s.learned.length}</div>
        <div class="legend3"><span>共 ${s.total} 张</span><span>错 ${s.wrong} 次</span><span>今天已学会 ${todayN} 个词</span></div>
        ${words.length ? `<div class="chips" style="justify-content:center;margin-top:18px">${words.slice(0, 12).map((id) => `<button class="tag hl" data-v="${esc(id.slice(2))}">${esc(App.cardById(id).head)}</button>`).join("")}${words.length > 12 ? `<a class="tag" href="#/words">+${words.length - 12}</a>` : ""}</div>` : ""}
        ${probe.length ? `<div class="probe"><div class="muted small">这些词 3 小时后再练一次；明天起再考两次，都一眼认出才打勾</div><div class="chips" style="justify-content:center;margin-top:8px">${probe.slice(0, 12).map((id) => `<button class="tag" data-v="${esc(id.slice(2))}">${esc(App.cardById(id).head)}</button>`).join("")}${probe.length > 12 ? `<a class="tag" href="#/words">+${probe.length - 12}</a>` : ""}</div></div>` : ""}
        <div class="sh-actions" style="justify-content:center;margin-top:26px">
          <button class="btn primary" data-act="again">再来一组</button>
          <a class="btn" href="#/words">${icon.bookmark}单词库</a>
          ${App.needsBackup && App.needsBackup() ? `<a class="btn ghost" href="#/me">${icon.upload}备份进度</a>` : ""}
        </div>
      </div>
    </div>`;
  }

  function emptyHTML() {
    const s = sess;
    return `<div class="session"><div class="summary card">
      <div class="trophy">${icon.check}</div>
      <div class="h-m">今天这个范围的任务完成了</div>
      <div class="sh-actions" style="justify-content:center">
        ${s.anyKnown ? `<button class="btn primary" data-act="review">随机复习已学会的</button>` : ""}
        <button class="btn" data-act="opts">${icon.sliders}换个范围</button>
        <a class="btn ghost" href="#/words">${icon.bookmark}单词库</a>
      </div>
    </div></div>`;
  }

  /* ---------- 范围与设置（弹层） ---------- */
  function optsSheet() {
    const o = opts();
    const arts = App.arts.filter((a) => o.unit === "all" || a.unit === +o.unit);
    const chip = (key, val, label) => `<button class="chip ${String(o[key]) === String(val) ? "on" : ""}" data-opt="${key}" data-val="${val}">${label}</button>`;
    App.openSheet(`
      <div class="sh-title" id="sheet-title">范围</div>
      <div class="opt-group"><div class="chips">${chip("unit", "all", "全部")}${App.units.map((u) => chip("unit", u, "Unit " + u)).join("")}${chip("unit", "review", "复习卷的词")}${App.S.custom.length ? chip("unit", "custom", "我加的词") : ""}</div>
        ${o.unit !== "custom" && o.unit !== "review" ? `<select class="select" data-opt-sel="art" style="margin-top:10px" aria-label="只看某一篇">
          <option value="">全部文章</option>
          ${arts.map((a) => `<option value="${a.id}" ${o.art === a.id ? "selected" : ""}>Unit ${a.unit} / ${esc(a.title)}</option>`).join("")}
        </select>` : ""}</div>
      <div class="opt-group"><span class="label">卡片</span><div class="chips">${chip("type", "mix", "词和句")}${chip("type", "w", "加粗词")}${chip("type", "s", "重点句")}</div></div>
      <div class="opt-group"><span class="label">正面</span><div class="chips">${chip("face", "en", "英文")}${chip("face", "zh", "中文")}</div></div>
      <div class="opt-group"><span class="label">顺序</span><div class="chips">${chip("order", "smart", "按课文")}${chip("order", "random", "随机")}${chip("order", "weak", "易错的")}${chip("order", "star", "收藏")}</div></div>
      <div class="opt-group"><span class="label">每组</span><div class="chips">${[10, 20, 40].map((x) => chip("size", x, x + " 张")).join("")}${chip("size", "all", "全部")}</div></div>
    `, {
      mount(root) {
        const apply = () => { App.tts.stop(); newSession(); anim = "next"; App.rerender(true); optsSheet(); };
        root.addEventListener("click", (e) => { const b = e.target.closest("[data-opt]"); if (b) { setOpt(b.dataset.opt, b.dataset.val); apply(); } });
        const sel = root.querySelector("[data-opt-sel]");
        sel && sel.addEventListener("change", () => { const o = opts(); o.art = sel.value; App.pref("cards", o); apply(); });
      }
    });
  }

  /* ---------- 交互 ---------- */
  // 点一下翻到背面，再点一下翻回正面
  function flip() {
    if (!sess || sess.empty || sess.i >= sess.queue.length) return;
    const card = $("#fcard");
    const toBack = !sess.flipped;
    if (toBack && !sess.revealed && sess.shownAt) sess.thinkMs = performance.now() - sess.shownAt;
    const go = () => { sess.flipped = toBack; const first = toBack && !sess.revealed; sess.revealed = true; anim = toBack ? (first ? "reveal" : "flip") : "unflip"; App.rerender(true); };
    if (!card || !App.motion || !card.animate) return go();
    card.style.transition = "none";
    const dir = toBack ? 1 : -1;
    card.animate([{ transform: "rotateY(0deg)" }, { transform: `rotateY(${90 * dir}deg) scale(.97)` }], { duration: 160, easing: "cubic-bezier(.5, 0, .9, .4)", fill: "forwards" }).finished.then(go, go);
  }

  // 再出现的间隔：不认识隔 3–5 张，模糊隔 5–8 张，认对了但还差一次隔 4–7 张；绝不连着出现
  function requeue(id, how) {
    const base = how === 0 ? 3 : how === 1 ? 5 : 4, spread = how === 1 ? 4 : how === 0 ? 3 : 4;
    const gap = base + ((Math.random() * spread) | 0);
    let pos = Math.min(sess.queue.length, sess.i + 1 + gap);
    if (pos <= sess.i + 1) {
      // 后面没有别的卡了：先找一个已学会的词隔开（顺便抽查），没有就拿一个新词
      const used = new Set(sess.queue);
      const f = App.srs.filler(sess.ids, used);
      const nw = f ? null : sess.ids.find((x) => !used.has(x) && !App.cardState(x));
      if (f || nw) { sess.queue.push(f || nw); sess.kind[f || nw] = f ? "spot" : "new"; sess.total++; }
      pos = sess.queue.length;
    }
    sess.queue.splice(pos, 0, id);
  }

  // 认出来用了多久 → FSRS 评分：很快 4（很熟），正常 3，想了很久 2（吃力）。
  // 中文面（看中文想英文）、句子卡给的时间更长；没翻面直接滑走的按从出现到评分的时间算
  function gradeOf(id) {
    const ms = sess.thinkMs != null ? sess.thinkMs : sess.shownAt ? performance.now() - sess.shownAt : 5000;
    const slowCard = id[0] === "s" || faceOf(id) === "zh";
    const fast = slowCard ? 4000 : 2500, slow = slowCard ? 15000 : 8000;
    return ms < fast ? 4 : ms > slow ? 2 : 3;
  }

  function rate(r) {
    if (!sess || sess.empty) return;
    const id = sess.queue[sess.i];
    if (!id) return;
    App.tts.stop();
    const before = App.mastered(id);
    let leave = false;
    if (!sess.seen.has(id)) {
      // 这一轮第一次见：算一次正式测验，更新长期记忆
      sess.seen.add(id);
      const res = App.srs.first(id, r, sess.kind[id], r === 2 ? gradeOf(id) : 3);
      if (res.pass) leave = true;
      else { sess.failed[id] = 1; sess.need[id] = 2; sess.wrong++; requeue(id, r); }
    } else {
      // 后面再出现：只看本轮够不够两次认对
      App.srs.again(id);
      if (r === 2) {
        sess.need[id] = (sess.need[id] || 1) - 1;
        if (sess.need[id] <= 0) { leave = true; App.srs.leaveRound(id); }
        else requeue(id, 2);
      } else {
        sess.need[id] = r === 0 ? 2 : Math.max(1, sess.need[id] || 1);
        sess.wrong++;
        requeue(id, r);
      }
    }
    if (leave) { sess.done.add(id); if (!before && App.mastered(id)) sess.learned.push(id); }
    sess.i++;
    while (sess.i < sess.queue.length && sess.done.has(sess.queue[sess.i])) sess.i++;
    sess.flipped = false; sess.revealed = false;
    anim = "next";
    App.rerender(true);
  }

  function bindSwipe(card) {
    let x0 = null, y0 = 0, dx = 0, dy = 0, moved = false, lastX = 0, lastT = 0, vx = 0;
    const hl = card.querySelector(".swipe-hint.l"), hr = card.querySelector(".swipe-hint.r");
    card.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button, a, .fc-top")) return;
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
    if (k === " " || k === "Enter") { e.preventDefault(); flip(); }
    else if (k === "ArrowLeft") rate(0);
    else if (k === "ArrowRight") rate(2);
    else if ("123".includes(k) && k.length === 1) { if (!sess.revealed) flip(); else rate(+k - 1); }
    else if (k.toLowerCase() === "p") { const b = document.querySelector("#fcard [data-say]"); b && b.click(); }
  }
  document.addEventListener("keydown", onKey);

  App.views.cards = {
    title: "抽卡",
    render(params, query) {
      if (query.go) history.replaceState(null, "", "#/cards");
      // 首页提前备好的一组超过 10 分钟就重新组（期间可能学过别的、到了新的复习）
      if (sess && sess.pre && Date.now() - sess.pre > 10 * 60e3) sess = null;
      if (!sess || (query.go !== undefined && (sess.empty || sess.i >= sess.queue.length))) newSession();
      delete sess.pre;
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
          if (sess && sess.done && sess.done.size > 0) { sess.queue = sess.queue.slice(0, sess.i); App.rerender(); }
          else { sess = null; location.hash = "#/"; }
        }
        else if (act === "again") { newSession(); anim = "next"; App.rerender(); }
        else if (act === "review") { newSession(true); anim = "next"; App.rerender(); }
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
        if (anim === "flip" || anim === "reveal") card.animate([{ transform: "rotateY(-90deg) scale(.97)" }, { transform: "none" }], { duration: 600, easing: App.SPRING_SOFT });
        else if (anim === "unflip") card.animate([{ transform: "rotateY(90deg) scale(.97)" }, { transform: "none" }], { duration: 600, easing: App.SPRING_SOFT });
        else card.animate([{ transform: "translate3d(0, 26px, 0) scale(.9)", opacity: .4 }, { transform: "none", opacity: 1 }], { duration: 620, easing: App.SPRING_SOFT });
      }
      // 自动朗读：英文面在卡片出现时读；中文面在第一次翻到背面时读
      if (card && sess && !sess.flipped && !sess.revealed && sess.shownId !== sess.queue[sess.i] + "@" + sess.i) {
        sess.shownId = sess.queue[sess.i] + "@" + sess.i; sess.shownAt = performance.now(); sess.thinkMs = null;
      }
      if (card && autoplay() && (anim === "next" || anim === null || anim === "reveal")) {
        const f = faceOf(sess.queue[sess.i]);
        const readNow = anim === "reveal" ? f === "zh" : !sess.flipped && f !== "zh";
        if (readNow) { const sb = card.querySelector("[data-say]"); sb && sb.click(); }
        // 提前取好后面两张卡的读音
        if (anim !== "reveal") [1, 2].forEach((k) => { const nx = sess.queue[sess.i + k]; if (nx) App.tts.prefetch(sayOf(nx)); });
      }
      anim = null;
      if (root.querySelector("[data-celebrate='1']")) setTimeout(() => App.confetti(), 250);
    },
    leave(stay) {
      if (stay) return;
      App.tts.stop();
      // 做完的一组离开后就不再显示总结，下次进来直接开新的一组；做到一半的保留
      if (sess && (sess.empty || sess.i >= sess.queue.length)) sess = null;
    }
  };
  App.resetCards = () => { sess = null; };
  // 在首页停留时先组好下一组，把前两张卡的读音取到内存：点进抽卡，第一张马上就能读
  App.cardsWarm = () => {
    if (location.hash.indexOf("#/cards") === 0 || App.S.autoplay === false) return;
    if (!sess) { newSession(); sess.pre = Date.now(); }
    if (sess.empty || sess.i >= sess.queue.length) return;
    [0, 1].forEach((k) => { const id = sess.queue[sess.i + k]; if (id) App.tts.prefetch(sayOf(id)); });
  };
  // 单词库里改了东西：删掉或隐藏的词从这一轮里拿掉，进行中的一轮不受影响
  App.cardsChanged = (id, gone) => {
    if (!sess) return;
    if (sess.empty) { sess = null; return; }
    if (!id || !gone) return;
    sess.ids = sess.ids.filter((x) => x !== id);
    const rest = sess.queue.slice(sess.i), kept = rest.filter((x) => x !== id);
    if (kept.length !== rest.length && !sess.done.has(id)) sess.total = Math.max(sess.done.size, sess.total - 1);
    sess.queue = sess.queue.slice(0, sess.i).concat(kept);
    sess.learned = sess.learned.filter((x) => x !== id);
    if (rest[0] === id) { sess.flipped = false; sess.revealed = false; }
    while (sess.i < sess.queue.length && sess.done.has(sess.queue[sess.i])) sess.i++;
  };
})();
