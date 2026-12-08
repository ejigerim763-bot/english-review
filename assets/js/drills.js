/* 题型训练：Part I – VII */
(function () {
  "use strict";
  const { esc, icon, shuffle, sample } = App;
  const PARTS = window.STUDY.examParts;
  const partById = Object.fromEntries(PARTS.map((p) => [p.id, p]));
  const st = {}; // 每个题型当前这一组的状态

  const DEF_SCOPE = { p1: [5, 6, 7], p2: [5, 6, 7, 8], p3: [5, 6, 7], p4: [5, 6, 7, 8], p5: [5, 6, 7] };
  const scopeOf = (pid) => App.pref("scope_" + pid) || DEF_SCOPE[pid];
  const testable = (units) => App.vocab.filter((v) => !v.x && v.ctx && units.includes(v.unit));
  const firstUpper = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function formClass(v) {
    const s = v.ans;
    if (v.p.startsWith("v")) return /ed$/.test(s) ? "ved" : /ing$/.test(s) ? "ving" : /s$/.test(s) && v.l !== v.k ? "vs" : "v";
    if (v.p.startsWith("n")) return /s$/.test(s) && v.l !== v.k ? "npl" : "n";
    if (v.p.startsWith("adj")) return /ing$/.test(s) ? "aing" : /ed$/.test(s) ? "aed" : "adj";
    return v.p;
  }
  function distractors(v, n, units) {
    const all = App.vocab.filter((x) => !x.x && x.k !== v.k && x.ans !== v.ans && x.single === v.single);
    const fc = formClass(v);
    const tiers = [
      all.filter((x) => formClass(x) === fc && units.includes(x.unit)),
      all.filter((x) => formClass(x) === fc),
      all.filter((x) => x.p === v.p),
      all
    ];
    const out = [];
    for (const t of tiers) {
      for (const x of shuffle(t)) { if (out.length >= n) break; if (!out.some((o) => o.k === x.k)) out.push(x); }
      if (out.length >= n) break;
    }
    return out;
  }
  function blankSentence(v, fill) {
    const t = v.ctx.text, i = v.ctx.i, n = v.ctx.len;
    return esc(t.slice(0, i)) + `<span class="blank-line">${fill ? esc(fill) : "&nbsp;"}</span>` + esc(t.slice(i + n));
  }
  function plainBlank(v) { const t = v.ctx.text; return t.slice(0, v.ctx.i) + "______" + t.slice(v.ctx.i + v.ctx.len); }

  function scopeHTML(pid) {
    const sc = scopeOf(pid);
    return `<div class="scope"><span class="label">范围</span>${[5, 6, 7, 8].map((u) => `<button class="chip ${sc.includes(u) ? "on" : ""}" data-scope="${u}">Unit ${u}</button>`).join("")}</div>`;
  }
  function toggleScope(pid, u) {
    let sc = scopeOf(pid).slice();
    sc = sc.includes(u) ? sc.filter((x) => x !== u) : sc.concat(u).sort();
    if (!sc.length) return App.toast("至少保留一个单元");
    App.pref("scope_" + pid, sc);
    delete st[pid];
    App.rerender(true);
  }
  function headHTML(pid, extra = "") {
    const p = partById[pid];
    return `<div class="drill-head">
      <a class="icon-btn" href="#/drill" aria-label="返回题型列表">${icon.left}</a>
      <div class="h-l">${p.part} ${p.name}</div>
      <span class="tag">${p.w}%</span>${extra}
    </div>`;
  }
  function summaryHTML(pid, total, correct, wrongList) {
    const pct = total ? Math.round((correct / total) * 100) : 0;
    return `<div class="summary glass">
      <div class="muted">本组得分</div>
      <div class="big">${correct}<span class="faint" style="font-size:28px"> / ${total}</span></div>
      <div class="muted">正确率 ${pct}%${correct === total ? "，全对" : "，错题已记进错题本"}</div>
      <div class="sh-actions" style="justify-content:center;margin-top:24px">
        <button class="btn primary" data-act="new">再来一组</button>
        ${wrongList && wrongList.length ? `<a class="btn" href="#/me">看错题本</a>` : ""}
        <a class="btn ghost" href="#/drill">换个题型</a>
      </div>
    </div>`;
  }

  /* ================= Part II 词汇与结构 ================= */
  const P2 = {
    gen(q) {
      const units = scopeOf("p2");
      let pool = testable(units);
      if (q.from === "mistakes") { const keys = new Set(App.S.mistakes.filter((m) => m.p === "p2").map((m) => m.ref)); pool = App.vocab.filter((v) => keys.has(v.k) && v.ctx); }
      const items = sample(pool, 10).map((v) => ({ v, opts: shuffle([v].concat(distractors(v, 3, units))), pick: null }));
      return { items, i: 0, done: false, from: q.from };
    },
    render(s) {
      if (s.i >= s.items.length) return summaryHTML("p2", s.items.length, s.items.filter((x) => x.pick === x.v.k).length, s.items.filter((x) => x.pick !== x.v.k));
      const it = s.items[s.i], v = it.v, answered = it.pick != null;
      const atStart = v.ctx.i === 0;
      const lab = (o) => (atStart ? firstUpper(o.ans) : o.ans);
      return `<div class="qcard glass">
        <div class="q-meta"><span class="num">${s.i + 1} / ${s.items.length}</span><div class="progress"><i style="width:${(s.i / s.items.length) * 100}%"></i></div><span>Unit ${v.unit}</span></div>
        <div class="q-sent">${blankSentence(v, answered ? lab(v) : "")}</div>
        <div class="opts ${answered ? "done" : ""}">
          ${it.opts.map((o, j) => {
            const cls = answered ? (o.k === v.k ? "right" : o.k === it.pick ? "wrong" : "") : "";
            return `<button class="opt ${cls}" data-pick="${esc(o.k)}"><span class="L">${"ABCD"[j]}</span>${esc(lab(o))}${answered ? `<span class="oz">${esc(o.zh1)}</span>` : ""}</button>`;
          }).join("")}
        </div>
        ${answered ? `<div class="q-foot">
          <span class="verdict ${it.pick === v.k ? "ok" : "no"}">${it.pick === v.k ? icon.check + "答对了" : icon.x + "答错了"}</span>
          <span class="spacer"></span>
          <button class="btn sm" data-v="${esc(v.k)}">看 ${esc(v.head)} 的考点</button>
          <button class="btn primary" data-act="next">${s.i + 1 < s.items.length ? "下一题" : "看结果"}</button>
        </div>
        <div class="explain"><b>${esc(v.head)}</b> ${esc(v.p)} ${esc(v.z)}${v.c ? `　搭配：${esc(v.c)}` : ""}<br><span class="faint">出自 ${esc(App.srcLabel(v.a, v.pn))}</span></div>` : `<div class="kbd-hint">键盘 1–4 选择，回车下一题</div>`}
      </div>`;
    },
    pick(s, k) {
      const it = s.items[s.i];
      if (it.pick != null) return;
      it.pick = k;
      if (k !== it.v.k) App.addMistake({ p: "p2", ref: it.v.k, q: plainBlank(it.v), a: it.v.ans, u: App.vByKey.get(k).ans });
      else if (s.from === "mistakes") App.clearMistake("p2", it.v.k);
    },
    next(s) {
      s.i++;
      if (s.i >= s.items.length && !s.done) { s.done = true; App.drillDone("p2", s.items.length, s.items.filter((x) => x.pick === x.v.k).length); }
    },
    key(s, e) {
      if (s.i >= s.items.length) return;
      const it = s.items[s.i];
      const n = "1234".indexOf(e.key) >= 0 ? "1234".indexOf(e.key) : "abcd".indexOf(e.key.toLowerCase());
      if (n >= 0 && it.pick == null && e.key.length === 1) { this.pick(s, it.opts[n].k); return true; }
      if (e.key === "Enter" && it.pick != null) { this.next(s); return true; }
    }
  };

  /* ================= Part IV 句子填空 ================= */
  const P4 = {
    gen(q) {
      const units = scopeOf("p4");
      let pool = testable(units).filter((v) => v.single && v.ans.length > 2);
      if (q.from === "mistakes") { const keys = new Set(App.S.mistakes.filter((m) => m.p === "p4").map((m) => m.ref)); pool = App.vocab.filter((v) => keys.has(v.k) && v.ctx); }
      return { items: sample(pool, 10).map((v) => ({ v, val: "", ok: null })), i: 0, done: false, from: q.from, showLen: App.pref("p4len") === true };
    },
    render(s) {
      if (s.i >= s.items.length) return summaryHTML("p4", s.items.length, s.items.filter((x) => x.ok).length, s.items.filter((x) => !x.ok));
      const it = s.items[s.i], v = it.v;
      const t = v.ctx.text, i = v.ctx.i, n = v.ctx.len;
      const pre = v.ans[0];
      const startCap = i === 0;
      const state = it.ok == null ? "" : it.ok ? "ok" : "no";
      return `<div class="qcard glass">
        <div class="q-meta"><span class="num">${s.i + 1} / ${s.items.length}</span><div class="progress"><i style="width:${(s.i / s.items.length) * 100}%"></i></div><span>Unit ${v.unit}</span></div>
        <div class="q-sent">${esc(t.slice(0, i))}<span class="inl ${state}"><span class="pre">${esc(startCap ? pre.toUpperCase() : pre)}</span><input id="p4in" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" size="${Math.max(4, v.ans.length)}" value="${esc(it.val)}" ${it.ok != null ? "readonly" : ""} aria-label="填写单词"></span>${it.ok === false ? `<span class="inl-ans ans" style="color:var(--green);font-family:var(--font-ui);font-size:15px;font-weight:700;margin:0 4px">${esc(v.ans)}</span>` : ""}${esc(t.slice(i + n))}</div>
        <div class="hintline"><span class="tag blue">中文</span><b>${esc(v.z)}</b><span class="faint">${esc(v.p)}</span>${s.showLen ? `<span class="tag">${v.ans.length} 个字母</span>` : ""}</div>
        <div class="q-foot">
          ${it.ok == null ? `<button class="btn sm ghost" data-act="len">${s.showLen ? "隐藏字母数" : "显示字母数"}</button><span class="spacer"></span><button class="btn sm" data-act="skip">不会，看答案</button><button class="btn primary" data-act="check">提交</button>`
            : `<span class="verdict ${it.ok ? "ok" : "no"}">${it.ok ? icon.check + "拼写正确" : icon.x + "正确答案：" + esc(v.ans)}</span><span class="spacer"></span><button class="btn sm" data-v="${esc(v.k)}">看考点</button><button class="btn primary" data-act="next">${s.i + 1 < s.items.length ? "下一题" : "看结果"}</button>`}
        </div>
        ${it.ok != null && v.f ? `<div class="explain">词族：${esc(v.f)}</div>` : ""}
      </div>`;
    },
    check(s, give) {
      const it = s.items[s.i], v = it.v;
      if (it.ok != null) return;
      const inp = document.getElementById("p4in");
      const raw = (inp ? inp.value : "").trim().toLowerCase();
      const ans = v.ans.toLowerCase();
      it.val = raw;
      it.ok = !give && (raw === ans || v.ans[0].toLowerCase() + raw === ans);
      if (!it.ok) App.addMistake({ p: "p4", ref: v.k, q: plainBlank(v) + `（${v.ans[0]}…，${v.zh1}）`, a: v.ans, u: give ? "（不会）" : v.ans[0] + raw });
      else if (s.from === "mistakes") App.clearMistake("p4", v.k);
    },
    next(s) { s.i++; if (s.i >= s.items.length && !s.done) { s.done = true; App.drillDone("p4", s.items.length, s.items.filter((x) => x.ok).length); } },
    key(s, e) {
      if (s.i >= s.items.length || e.key !== "Enter") return;
      const it = s.items[s.i];
      if (it.ok == null) this.check(s); else this.next(s);
      return true;
    },
    after() { const i = document.getElementById("p4in"); if (i && !i.readOnly) i.focus({ preventScroll: true }); }
  };

  /* ================= Part III 翻译 ================= */
  const STOP = new Set("the a an and or but of to in on at for with by from as is are was were be been being that this these those it its we our you your i my me he his she her they their them not no so than then there here which who whom what when where how why can could will would should may might must do does did have has had into out up about over just more most very only also too".split(" "));
  const P3 = {
    gen() {
      const units = scopeOf("p3");
      return { items: sample(App.sents.filter((s) => units.includes(s.unit)), 8).map((s) => ({ s, val: "", shown: false, self: null, hint: false })), i: 0, done: false };
    },
    render(s) {
      if (s.i >= s.items.length) return summaryHTML("p3", s.items.length, s.items.filter((x) => x.self === true).length, s.items.filter((x) => x.self !== true));
      const it = s.items[s.i], x = it.s;
      let compare = "";
      if (it.shown) {
        const user = it.val.toLowerCase();
        const words = x.en.split(/(\s+)/);
        let tot = 0, hit = 0;
        const html = words.map((w) => {
          const core = w.toLowerCase().replace(/[^a-z'-]/g, "");
          if (!core || core.length < 3 || STOP.has(core)) return esc(w);
          tot++;
          const ok = user.indexOf(core.slice(0, Math.max(4, core.length - 2))) >= 0;
          if (ok) hit++;
          return `<span class="${ok ? "ok" : "miss"}">${esc(w)}</span>`;
        }).join("");
        compare = `<div class="sh-sec"><h4>参考译文（绿色是你写到的实词，红色波浪线是漏掉的）</h4><div class="diff">${html}</div>
          <p class="faint small" style="margin:8px 0 0">实词覆盖 ${hit} / ${tot}，仅供参考，意思对、结构用上就算对。</p></div>
          <div class="sh-sec"><h4>关键结构</h4><div class="chips">${x.k.map((k) => `<span class="tag hl">${esc(k)}</span>`).join("")}</div></div>`;
      }
      return `<div class="qcard glass">
        <div class="q-meta"><span class="num">${s.i + 1} / ${s.items.length}</span><div class="progress"><i style="width:${(s.i / s.items.length) * 100}%"></i></div><span>Unit ${x.unit}</span></div>
        <div class="q-zh">${esc(x.zh)}</div>
        ${it.hint && !it.shown ? `<div class="chips" style="margin-top:14px">${x.k.map((k) => `<span class="tag hl">${esc(k)}</span>`).join("")}</div>` : ""}
        <textarea class="textarea serif" id="p3in" style="margin-top:18px;font-size:18px" placeholder="在这里写英文译文" ${it.shown ? "readonly" : ""}>${esc(it.val)}</textarea>
        ${compare}
        <div class="q-foot">
          ${!it.shown ? `<button class="btn sm ghost" data-act="hint">${it.hint ? "收起提示" : "提示：关键结构"}</button><span class="spacer"></span><button class="btn primary" data-act="show">对照参考译文</button>`
            : it.self == null ? `<span class="muted small">自己判断一下：</span><span class="spacer"></span><button class="btn red" data-self="0">还要再练</button><button class="btn blue" data-self="1">基本写对了</button>`
            : `<span class="verdict ${it.self ? "ok" : "no"}">${it.self ? icon.check + "记为正确" : icon.x + "已加入错题本"}</span><span class="spacer"></span><button class="btn sm" data-say="${esc(x.en)}">${icon.speak}朗读</button><button class="btn primary" data-act="next">${s.i + 1 < s.items.length ? "下一句" : "看结果"}</button>`}
        </div>
      </div>`;
    },
    sync(s) { const el = document.getElementById("p3in"); if (el && !s.items[s.i].shown) s.items[s.i].val = el.value; },
    self(s, ok) {
      const it = s.items[s.i];
      it.self = ok;
      if (!ok) App.addMistake({ p: "p3", ref: it.s.id, q: it.s.zh, a: it.s.en, u: it.val || "（未作答）" });
      else App.clearMistake("p3", it.s.id);
    },
    next(s) { s.i++; if (s.i >= s.items.length && !s.done) { s.done = true; App.drillDone("p3", s.items.length, s.items.filter((x) => x.self === true).length); } }
  };

  /* ================= Part V 选词填空 ================= */
  const P5 = {
    gen() {
      const units = scopeOf("p5");
      const ok = (v) => v && !v.x && v.single;
      const arts = shuffle(App.arts.filter((a) => units.includes(a.unit)));
      for (const a of arts) {
        const starts = shuffle(a.paras.map((_, i) => i));
        for (const st0 of starts) {
          let cands = [], j = st0;
          while (j < a.paras.length && cands.length < 10) {
            a.paras[j].toks.forEach((t) => { if (t.t === "b") { const v = App.vByKey.get(t.x.toLowerCase()); if (ok(v) && !cands.some((c) => c.k === v.k)) cands.push(v); } });
            j++;
          }
          if (cands.length < 10) continue;
          const paras = a.paras.slice(st0, j);
          const words = paras.reduce((n, p) => n + p.plain.split(/\s+/).length, 0);
          if (words > 420 && st0 !== starts[starts.length - 1]) continue;
          let blanks = cands;
          if (cands.length > 10) blanks = Array.from({ length: 10 }, (_, i) => cands[Math.round((i * (cands.length - 1)) / 9)]);
          const used = new Set(cands.map((c) => c.ans));
          const pool = App.vocab.filter((v) => ok(v) && v.unit === a.unit && !used.has(v.ans) && v.a !== a.id);
          const pool2 = App.vocab.filter((v) => ok(v) && units.includes(v.unit) && !used.has(v.ans));
          const dis = [];
          shuffle(blanks).forEach((b) => {
            if (dis.length >= 5) return;
            const same = shuffle(pool.filter((x) => formClass(x) === formClass(b) && !dis.includes(x)));
            if (same[0]) dis.push(same[0]);
          });
          for (const x of shuffle(pool.concat(pool2))) { if (dis.length >= 5) break; if (!dis.includes(x) && !used.has(x.ans)) dis.push(x); }
          const bank = blanks.concat(dis.slice(0, 5)).sort((x, y) => x.ans.localeCompare(y.ans));
          return { a, paras, blanks, bank, fills: Array(10).fill(null), active: 0, done: false };
        }
      }
      return null;
    },
    render(s) {
      if (!s) return `<div class="empty glass">这个范围里的课文凑不出 10 个空，换个单元试试。</div>`;
      let bi = 0;
      const blankIdx = new Map(s.blanks.map((b, i) => [b.k, i]));
      const body = s.paras.map((p) => {
        const h = p.toks.map((t) => {
          if (t.t === "fn") return "";
          if (t.t === "b") {
            const i = blankIdx.get(t.x.toLowerCase());
            if (i != null && bi <= i) {
              bi = i + 1;
              const f = s.fills[i];
              const word = f != null ? s.bank[f].ans : "";
              let cls = f != null ? "filled" : "";
              let extra = "";
              if (s.done) { const right = f != null && s.bank[f].ans === s.blanks[i].ans; cls = right ? "right" : "wrong"; if (!right) extra = ` <span class="fix">${esc(s.blanks[i].ans)}</span>`; }
              if (!s.done && s.active === i) cls += " active";
              return `<button class="blank ${cls}" data-blank="${i}">${i + 1}${word ? ". " + esc(word) : ""}${extra}</button>`;
            }
          }
          return esc(t.x);
        }).join("");
        return `<p>${h}</p>`;
      }).join("");
      const usedSet = new Set(s.fills.filter((x) => x != null));
      const correct = s.done ? s.fills.filter((f, i) => f != null && s.bank[f].ans === s.blanks[i].ans).length : 0;
      return `
        <div class="qcard glass">
          <div class="q-meta"><span>出自 Unit ${s.a.unit} / ${esc(s.a.title)}，第 ${s.paras[0].n}${s.paras.length > 1 ? "–" + s.paras[s.paras.length - 1].n : ""} 段</span></div>
          <div class="cloze-text">${body}</div>
          ${s.done ? `<div class="q-foot"><span class="verdict ${correct === 10 ? "ok" : "no"}">得分 ${correct} / 10</span><span class="spacer"></span><button class="btn primary" data-act="new">换一篇</button></div>` :
          `<div class="q-foot"><span class="muted small">先点空格，再点下面的词；点已填的空可以撤回。</span><span class="spacer"></span><button class="btn sm ghost" data-act="clear">清空</button><button class="btn primary" data-act="submit">提交</button></div>`}
        </div>
        <div class="bank glass ${s.done ? "done" : ""}">
          ${s.bank.map((b, i) => `<button data-bank="${i}" class="${usedSet.has(i) ? "used" : ""}" ${s.done ? "disabled" : ""}><b>${"ABCDEFGHIJKLMNO"[i]}</b><span>${esc(b.ans)}</span></button>`).join("")}
        </div>`;
    },
    blank(s, i) {
      if (s.done) return;
      if (s.fills[i] != null) s.fills[i] = null;
      s.active = i;
    },
    bank(s, b) {
      if (s.done || s.fills.includes(b)) return;
      let i = s.active;
      if (i == null || s.fills[i] != null) i = s.fills.indexOf(null);
      if (i < 0) return;
      s.fills[i] = b;
      const nx = s.fills.findIndex((f, k) => f == null && k > i);
      s.active = nx >= 0 ? nx : s.fills.indexOf(null);
    },
    submit(s, force) {
      const left = s.fills.filter((f) => f == null).length;
      if (left && !force) return App.ask(`还有 ${left} 个空没填，确定提交吗？`, "仍然提交", () => { P5.submit(s, true); App.rerender(true); });
      s.done = true;
      let c = 0;
      s.blanks.forEach((b, i) => {
        const f = s.fills[i];
        if (f != null && s.bank[f].ans === b.ans) c++;
        else App.addMistake({ p: "p5", ref: b.k, q: plainBlank(b), a: b.ans, u: f != null ? s.bank[f].ans : "（未填）" });
      });
      App.drillDone("p5", 10, c);
    }
  };

  /* ================= Part I 听写 ================= */
  function lcsDiff(exp, got) {
    const n = exp.length, m = got.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = exp[i].n === got[j].n ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n && j < m) {
      if (exp[i].n === got[j].n) { out.push(["ok", exp[i].w]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push(["miss", exp[i].w]); i++; }
      else { out.push(["extra", got[j].w]); j++; }
    }
    while (i < n) out.push(["miss", exp[i++].w]);
    while (j < m) out.push(["extra", got[j++].w]);
    return { out, hit: dp[0][0] };
  }
  const words = (t) => (t.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).map((w) => ({ w, n: w.toLowerCase().replace(/’/g, "'") }));
  const P1 = {
    gen() {
      const units = scopeOf("p1");
      const mode = App.pref("p1mode") || "para";
      if (mode === "sent") {
        const s = sample(App.sents.filter((x) => units.includes(x.unit)), 1)[0];
        return { mode, s, val: "", done: false, plays: 0 };
      }
      const paras = [];
      App.arts.filter((a) => units.includes(a.unit)).forEach((a) => a.paras.forEach((p) => {
        const vs = p.vocab.filter((v) => !v.x && v.single);
        if (vs.length >= 3 && p.plain.length <= 900) paras.push({ a, p, vs });
      }));
      const pick = sample(paras, 1)[0];
      let vs = pick.vs;
      if (vs.length > 8) vs = Array.from({ length: 8 }, (_, i) => vs[Math.round((i * (vs.length - 1)) / 7)]);
      return { mode, a: pick.a, p: pick.p, blanks: vs, vals: vs.map(() => ""), done: false, plays: 0 };
    },
    render(s) {
      const playing = App.tts.busy;
      const top = `
        <div class="listen">
          <button class="play" data-act="play" aria-label="${playing ? "停止" : "播放"}">${playing ? icon.stop : icon.play}</button>
          <div class="grow">
            <div class="h-m">${s.mode === "sent" ? "听一句，整句写下来" : "听整段，填出空格里的词"}</div>
            <div class="faint small">已播放 <span id="p1plays">${s.plays}</span> 次。真题音频出自视听说教材，这里用课文朗读练「听音拼写」。</div>
          </div>
          <label class="rate-ctl">语速 <input type="range" min="0.6" max="1.2" step="0.05" value="${App.S.rate}" data-act="rate" aria-label="语速"><span class="num">${(+App.S.rate).toFixed(2)}</span></label>
        </div>`;
      if (s.mode === "sent") {
        let res = "";
        if (s.done) {
          const d = lcsDiff(words(s.s.en), words(s.val));
          const tot = words(s.s.en).length;
          res = `<div class="sh-sec"><h4>对照（绿色写对，红色漏写或拼错，灰色多写）</h4><div class="diff">${d.out.map(([c, w]) => `<span class="${c}">${esc(w)}</span>`).join(" ")}</div>
            <p class="muted small" style="margin:10px 0 0">写对 ${d.hit} / ${tot} 个词。${esc(s.s.zh)}</p></div>`;
        }
        return `<div class="qcard glass">${top}
          <textarea class="textarea serif" id="p1in" style="font-size:18px" placeholder="边听边写，可以多播几遍" ${s.done ? "readonly" : ""}>${esc(s.val)}</textarea>
          ${res}
          <div class="q-foot"><span class="spacer"></span>${s.done ? `<button class="btn primary" data-act="new">下一句</button>` : `<button class="btn primary" data-act="submit">提交</button>`}</div>
        </div>`;
      }
      const idx = new Map(s.blanks.map((v, i) => [v.k, i]));
      let seen = new Set();
      const body = s.p.toks.map((t) => {
        if (t.t === "fn") return "";
        if (t.t === "b") {
          const i = idx.get(t.x.toLowerCase());
          if (i != null && !seen.has(i)) {
            seen.add(i);
            const v = s.blanks[i];
            let cls = "";
            if (s.done) cls = s.vals[i].trim().toLowerCase() === v.ans.toLowerCase() ? "ok" : "no";
            return `<span class="inl ${cls}"><span class="pre">${i + 1}</span><input data-i="${i}" size="${Math.max(5, v.ans.length)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(s.vals[i])}" ${s.done ? "readonly" : ""} aria-label="第 ${i + 1} 空"></span>${s.done && cls === "no" ? `<span class="ans" style="color:var(--green);font-family:var(--font-ui);font-size:14px;font-weight:700;margin-right:4px">${esc(v.ans)}</span>` : ""}`;
          }
        }
        return esc(t.x);
      }).join("");
      const c = s.done ? s.blanks.filter((v, i) => s.vals[i].trim().toLowerCase() === v.ans.toLowerCase()).length : 0;
      return `<div class="qcard glass">${top}
        <div class="q-meta"><span>Unit ${s.a.unit} / ${esc(s.a.title)}，第 ${s.p.n} 段，共 ${s.blanks.length} 空</span></div>
        <div class="q-sent" style="font-size:19px;line-height:2.1">${body}</div>
        <div class="q-foot">${s.done ? `<span class="verdict ${c === s.blanks.length ? "ok" : "no"}">写对 ${c} / ${s.blanks.length}</span><span class="spacer"></span><button class="btn primary" data-act="new">换一段</button>`
          : `<span class="spacer"></span><button class="btn primary" data-act="submit">提交</button>`}</div>
      </div>`;
    },
    sync(s) {
      if (s.done) return;
      if (s.mode === "sent") { const el = document.getElementById("p1in"); if (el) s.val = el.value; }
      else document.querySelectorAll(".qcard input[data-i]").forEach((el) => { s.vals[+el.dataset.i] = el.value; });
    },
    play(s) {
      // 只更新按钮，不重绘，避免打断正在输入的空格
      const setBtn = (on) => {
        const b = document.querySelector(".listen .play");
        if (b) { b.innerHTML = on ? icon.stop : icon.play; b.setAttribute("aria-label", on ? "停止" : "播放"); }
        const n = document.getElementById("p1plays");
        if (n) n.textContent = s.plays;
      };
      if (App.tts.busy) { App.tts.stop(); setBtn(false); return; }
      s.plays++;
      App.tts.speak(s.mode === "sent" ? s.s.en : s.p.plain, { onend: () => setBtn(false) });
      setBtn(true);
    },
    submit(s) {
      App.tts.stop();
      s.done = true;
      if (s.mode === "sent") {
        const exp = words(s.s.en), d = lcsDiff(exp, words(s.val));
        const ok = d.hit / exp.length >= 0.85;
        if (!ok) App.addMistake({ p: "p1", ref: s.s.id, q: "整句听写：" + s.s.zh, a: s.s.en, u: s.val || "（未作答）" });
        App.drillDone("p1", 1, ok ? 1 : 0);
      } else {
        let c = 0;
        s.blanks.forEach((v, i) => {
          if (s.vals[i].trim().toLowerCase() === v.ans.toLowerCase()) c++;
          else App.addMistake({ p: "p1", ref: v.k, q: plainBlank(v), a: v.ans, u: s.vals[i] || "（未填）" });
        });
        App.drillDone("p1", s.blanks.length, c);
      }
    }
  };

  /* ================= Part VI 阅读 ================= */
  const P6 = {
    gen(q) {
      const a = App.artById[q.a] || App.artById[App.pref("p6a")] || App.arts[0];
      App.pref("p6a", a.id);
      const qs = window.STUDY.reading.map((x, i) => Object.assign({ i }, x)).filter((x) => x.a === a.id);
      return { a, qs, picks: qs.map(() => null), done: false, open: !matchMedia("(max-width: 640px)").matches };
    },
    render(s) {
      const c = s.done ? s.qs.filter((q, i) => s.picks[i] === q.r).length : 0;
      return `
        <div class="chips" style="margin-bottom:16px">${App.arts.map((a) => `<button class="chip ${a.id === s.a.id ? "on" : ""}" data-art="${a.id}">U${a.unit} ${esc(a.title.length > 22 ? a.title.slice(0, 20) + "…" : a.title)}</button>`).join("")}</div>
        <div class="passage glass">
          <div class="row"><div class="grow"><div class="h-m serif">${esc(s.a.title)}</div><div class="faint small">${esc(s.a.zh)}</div></div><button class="btn sm ghost" data-act="toggle">${s.open ? "收起原文" : "展开原文"}</button></div>
          ${s.open ? `<div class="body" style="margin-top:14px">${s.a.paras.map((p) => `<p>${s.a.id === "u7a" ? "" : `<b>${p.n}</b>`}${esc(p.plain)}</p>`).join("")}</div>` : ""}
        </div>
        <div class="qcard glass">
          ${s.qs.map((q, qi) => `<div class="rq">
            <div class="q"><span class="faint">${qi + 1}.</span> ${esc(q.q)}</div>
            <div class="opts ${s.done ? "done" : ""}">${q.o.map((o, j) => {
              let cls = "";
              if (s.done) cls = j === q.r ? "right" : j === s.picks[qi] ? "wrong" : "";
              else if (s.picks[qi] === j) cls = "pick";
              return `<button class="opt ${cls}" data-q="${qi}" data-o="${j}"><span class="L">${"ABCD"[j]}</span>${esc(o)}</button>`;
            }).join("")}</div>
            ${s.done ? `<div class="explain">${esc(q.why)}</div>` : ""}
          </div>`).join("")}
          <div class="q-foot">${s.done ? `<span class="verdict ${c === s.qs.length ? "ok" : "no"}">答对 ${c} / ${s.qs.length}</span><span class="spacer"></span><a class="btn" href="#/read/${s.a.id}/1">回去精读这篇</a><button class="btn primary" data-act="new">重做</button>`
            : `<span class="spacer"></span><button class="btn primary" data-act="submit">提交答案</button>`}</div>
        </div>`;
    },
    submit(s, force) {
      const left = s.picks.filter((p) => p == null).length;
      if (left && !force) return App.ask(`还有 ${left} 道题没选，确定提交吗？`, "仍然提交", () => { P6.submit(s, true); App.rerender(true); });
      s.done = true;
      let c = 0;
      s.qs.forEach((q, i) => {
        if (s.picks[i] === q.r) c++;
        else App.addMistake({ p: "p6", ref: s.a.id + "-" + q.i, q: q.q, a: q.o[q.r], u: s.picks[i] != null ? q.o[s.picks[i]] : "（未选）" });
      });
      App.drillDone("p6", s.qs.length, c);
    }
  };

  /* ================= Part VII 写作 ================= */
  let timer = { left: 30 * 60, run: false, h: 0 };
  const P7 = {
    gen() { return { idx: +(App.pref("p7i") || 0), outline: false }; },
    detect(ex, text) {
      const t = text.toLowerCase();
      const raw = ex.toLowerCase().replace(/…/g, " ").replace(/\b(sb\.|sth\.)/g, " ");
      const keys = raw.split(/\s+/).filter((w) => w.length >= 4 && !["have", "that", "with", "into", "from", "been", "much", "more", "this", "them", "they", "help", "better"].includes(w));
      if (!keys.length) return t.indexOf(raw.trim().split(/\s+/).slice(0, 3).join(" ")) >= 0;
      return keys.every((k) => t.indexOf(k.replace(/[^a-z-]/g, "")) >= 0);
    },
    render(s) {
      const W = window.STUDY.writing;
      const w = W[s.idx];
      const text = App.S.drafts[s.idx] || "";
      return `
        <div class="chips" style="margin-bottom:16px">${W.map((x, i) => `<button class="chip ${i === s.idx ? "on" : ""}" data-wi="${i}">Unit ${x.u}：${esc(x.title)}</button>`).join("")}</div>
        <div class="write-grid">
          <div>
            <div class="panel glass" style="margin-bottom:14px">
              <div class="h-m serif">${esc(w.title)}</div>
              <p class="serif" style="margin:8px 0 0;font-size:17px;line-height:1.6">${esc(w.prompt)}</p>
              <p class="muted small" style="margin:8px 0 0">${esc(w.zh)}</p>
              ${s.outline ? `<ol style="margin:12px 0 0;padding-left:20px;line-height:1.7;color:var(--ink-2)">${w.outline.map((o) => `<li>${esc(o)}</li>`).join("")}</ol>` : ""}
              <div class="row" style="margin-top:12px"><button class="btn sm ghost" data-act="outline">${s.outline ? "收起提纲" : "看写作提纲"}</button></div>
            </div>
            <textarea class="textarea write-area glass" id="p7in" placeholder="写在这里，会自动保存在本机">${esc(text)}</textarea>
          </div>
          <div class="panel glass">
            <div class="muted small">计时（考场建议 30 分钟）</div>
            <div class="row" style="margin:4px 0 12px"><span class="timer" id="p7t">${App.pad(Math.floor(timer.left / 60))}:${App.pad(timer.left % 60)}</span><span class="spacer"></span>
              <button class="btn sm" data-act="timer">${timer.run ? "暂停" : "开始"}</button><button class="icon-btn" data-act="treset" aria-label="重置计时">${icon.redo}</button></div>
            <div class="stack" id="p7checks"></div>
            <div class="sh-sec"><h4>课文里的表达（点一下插入，用上的会变绿）</h4><div class="chips" id="p7ex">${w.ex.map((e) => `<button class="chip expr" data-ex="${esc(e)}">${esc(e)}</button>`).join("")}</div></div>
            <div class="sh-actions"><button class="btn sm" data-act="copy">复制全文</button><button class="btn sm ghost red" data-act="wclear">清空</button></div>
          </div>
        </div>`;
    },
    refresh(s) {
      const el = document.getElementById("p7in");
      if (!el) return;
      const text = el.value;
      const w = window.STUDY.writing[s.idx];
      const n = (text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || []).length;
      const paras = text.split(/\n+/).filter((x) => x.trim()).length;
      let used = 0;
      document.querySelectorAll("#p7ex [data-ex]").forEach((b) => { const u = this.detect(b.dataset.ex, text); b.classList.toggle("used", u); if (u) used++; });
      const chk = (ok, label) => `<div class="check ${ok ? "ok" : ""}"><i>${ok ? icon.check : ""}</i>${label}</div>`;
      document.getElementById("p7checks").innerHTML =
        chk(n >= 120, `字数 ${n} / 120`) + chk(paras >= 3, `分段 ${paras} / 3（开头、主体、结尾）`) + chk(used >= 3, `用上课文表达 ${used} / 3`);
    }
  };

  /* ================= 路由 ================= */
  const MODS = { p1: P1, p2: P2, p3: P3, p4: P4, p5: P5, p6: P6, p7: P7 };

  function hubHTML() {
    return `
      <div class="sec-head" style="margin-top:8px"><div><h1 class="h-l">题型训练</h1><p class="muted" style="margin:6px 0 0">按考试的七个部分来练，题目都从课文和加粗词里生成，每次都不一样。做错的自动进错题本。</p></div></div>
      <div class="drill-hub">
        ${PARTS.map((p) => {
          const d = App.S.drills[p.id];
          return `<a class="drill-card glass" href="#/drill/${p.id}">
            <div class="dc-top"><span class="dc-part">${p.part}</span><span class="dc-w">${p.w}<small>%</small></span></div>
            <div><h3>${p.name}</h3><p>${esc(p.desc)}</p></div>
            <div class="dc-foot"><span>${esc(p.scope)}</span><span>${d ? `已练 ${d.n} 组，正确率 ${d.q ? Math.round((d.c / d.q) * 100) : 0}%` : "还没练过"}</span></div>
          </a>`;
        }).join("")}
      </div>`;
  }

  App.views.drill = {
    title: "题型",
    render(params, query) {
      const pid = params[0];
      const M = MODS[pid];
      if (!M) return hubHTML();
      if (query.from || query.a) { delete st[pid]; }
      if (!(pid in st)) st[pid] = M.gen(query);
      if (query.from || query.a) history.replaceState(null, "", "#/drill/" + pid);
      const s = st[pid];
      let extra = "";
      if (pid === "p1") extra = `<span class="spacer"></span><div class="seg"><button class="${s.mode === "para" ? "on" : ""}" data-mode="para">段落填空</button><button class="${s.mode === "sent" ? "on" : ""}" data-mode="sent">整句听写</button></div>`;
      if (pid === "p2" || pid === "p4") {
        const n = App.S.mistakes.filter((m) => m.p === pid).length;
        if (n) extra = `<span class="spacer"></span><a class="btn sm ${s.from === "mistakes" ? "blue" : "ghost"}" href="#/drill/${pid}?from=mistakes">只练错题（${n}）</a>`;
      }
      const scoped = ["p1", "p2", "p3", "p4", "p5"].includes(pid) && s.from !== "mistakes";
      return `<div class="drill-page">${headHTML(pid, extra)}${scoped ? scopeHTML(pid) : ""}${M.render(s)}</div>`;
    },
    mount(root, params) {
      const pid = params[0];
      const M = MODS[pid];
      if (!M) return;
      const s = () => st[pid];
      const re = () => App.rerender(true);
      root.addEventListener("click", (e) => {
        const t = e.target;
        const sc = t.closest("[data-scope]");
        if (sc) return toggleScope(pid, +sc.dataset.scope);
        const md = t.closest("[data-mode]");
        if (md) { App.tts.stop(); App.pref("p1mode", md.dataset.mode); delete st.p1; return re(); }
        const act = t.closest("[data-act]");
        const a = act && act.dataset.act;
        if (a === "new") { App.tts.stop(); st[pid] = M.gen({}); return re(); }
        if (pid === "p2") {
          const pk = t.closest("[data-pick]");
          if (pk) { M.pick(s(), pk.dataset.pick); return re(); }
          if (a === "next") { M.next(s()); return re(); }
        }
        if (pid === "p4") {
          if (a === "check") { M.check(s()); return re(); }
          if (a === "skip") { M.check(s(), true); return re(); }
          if (a === "next") { M.next(s()); return re(); }
          if (a === "len") { s().showLen = !s().showLen; App.pref("p4len", s().showLen); return re(); }
        }
        if (pid === "p3") {
          M.sync(s());
          if (a === "hint") { s().items[s().i].hint = !s().items[s().i].hint; return re(); }
          if (a === "show") { s().items[s().i].shown = true; return re(); }
          const sf = t.closest("[data-self]");
          if (sf) { M.self(s(), sf.dataset.self === "1"); return re(); }
          if (a === "next") { M.next(s()); return re(); }
        }
        if (pid === "p5" && s()) {
          const b = t.closest("[data-blank]");
          if (b) { M.blank(s(), +b.dataset.blank); return re(); }
          const k = t.closest("[data-bank]");
          if (k) { M.bank(s(), +k.dataset.bank); return re(); }
          if (a === "clear") { s().fills = Array(10).fill(null); s().active = 0; return re(); }
          if (a === "submit") { M.submit(s()); return re(); }
        }
        if (pid === "p1") {
          M.sync(s());
          if (a === "play") return M.play(s());
          if (a === "submit") { M.submit(s()); return re(); }
        }
        if (pid === "p6") {
          const ar = t.closest("[data-art]");
          if (ar) { st.p6 = M.gen({ a: ar.dataset.art }); return re(); }
          const op = t.closest("[data-q]");
          if (op && !s().done) { s().picks[+op.dataset.q] = +op.dataset.o; return re(); }
          if (a === "toggle") { s().open = !s().open; return re(); }
          if (a === "submit") { M.submit(s()); return re(); }
        }
        if (pid === "p7") {
          const wi = t.closest("[data-wi]");
          if (wi) { App.pref("p7i", +wi.dataset.wi); st.p7 = M.gen(); return re(); }
          const ex = t.closest("[data-ex]");
          const ta = document.getElementById("p7in");
          if (ex && ta) {
            const v = ex.dataset.ex, p0 = ta.selectionStart ?? ta.value.length, p1 = ta.selectionEnd ?? p0;
            const before = ta.value.slice(0, p0), sp = before && !/\s$/.test(before) ? " " : "";
            ta.value = before + sp + v + " " + ta.value.slice(p1);
            ta.focus(); const pos = (before + sp + v + " ").length; ta.setSelectionRange(pos, pos);
            App.S.drafts[s().idx] = ta.value; App.save(); M.refresh(s());
            return;
          }
          if (a === "outline") { s().outline = !s().outline; return re(); }
          if (a === "timer") {
            timer.run = !timer.run;
            clearInterval(timer.h);
            if (timer.run) timer.h = setInterval(() => {
              timer.left = Math.max(0, timer.left - 1);
              const el = document.getElementById("p7t");
              if (el) el.textContent = `${App.pad(Math.floor(timer.left / 60))}:${App.pad(timer.left % 60)}`;
              if (!timer.left) { clearInterval(timer.h); timer.run = false; App.toast("30 分钟到了，检查一遍拼写和时态"); }
            }, 1000);
            act.textContent = timer.run ? "暂停" : "开始";
            return;
          }
          if (a === "treset") { clearInterval(timer.h); timer = { left: 30 * 60, run: false, h: 0 }; return re(); }
          if (a === "copy") { const v = ta ? ta.value : ""; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => App.toast("已复制"), () => App.toast("复制失败，请手动选择文字")); return; }
          if (a === "wclear") { const cur = s(); App.ask("清空这篇草稿？", "清空", () => { App.S.drafts[cur.idx] = ""; App.save(); re(); }, true); return; }
        }
      });
      root.addEventListener("input", (e) => {
        if (e.target.dataset.act === "rate") { App.S.rate = +e.target.value; App.save(); const sp = e.target.nextElementSibling; if (sp) sp.textContent = (+e.target.value).toFixed(2); return; }
        if (pid === "p7" && e.target.id === "p7in") { App.S.drafts[s().idx] = e.target.value; App.save(); M.refresh(s()); }
        if (pid === "p1") M.sync(s());
        if (pid === "p3") M.sync(s());
      });
      if (pid === "p7") M.refresh(s());
      if (M.after) M.after();
      this._key = (e) => {
        if (App.sheetOpen) return;
        if (M.key) {
          if (e.target.closest("textarea")) return;
          if (e.target.closest("input") && !(pid === "p4" && e.key === "Enter")) return;
          if (M.key(s(), e)) { e.preventDefault(); re(); }
        } else if (pid === "p1" && e.key === "Enter" && e.target.closest("input[data-i]")) {
          const all = Array.from(document.querySelectorAll(".qcard input[data-i]"));
          const nx = all[all.indexOf(e.target) + 1];
          if (nx) nx.focus(); else e.target.blur();
        }
      };
      document.addEventListener("keydown", this._key);
    },
    leave() { App.tts.stop(); if (this._key) document.removeEventListener("keydown", this._key); this._key = null; }
  };
})();
