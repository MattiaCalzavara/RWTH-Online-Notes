/* =========================================================================
   demos-ch6.js — interactive demos for chapter 6 (computing with TDs).
     nice-td  : the four phases of Lemma 6.2 (TD → small → binary → nice)
     dp-is    : bottom-up / top-down dynamic programming for weighted IS
     dp-sat   : dynamic programming over patterns for SAT
     sat-grid : the grid hidden in the incidence graph of φ_{a×b} (Lemma 6.10)
   Registers into window.DEMOS; mounted by notes.js.  Requires graphlib.js.
   ========================================================================= */
(function () {
  "use strict";
  const D = (window.DEMOS = window.DEMOS || {});

  /* ---------------- shared helpers ---------------- */
  const K = (s, disp) => (window.katex ? window.katex.renderToString(String(s), { throwOnError: false, displayMode: !!disp }) : s);
  function frame(root, title, help) {
    root.innerHTML = "";
    GL.h("div", { class: "demo-title", html: title }, root);
    GL.h("div", { class: "demo-help", html: help }, root);
  }
  const controls = (p) => GL.h("div", { class: "demo-controls" }, p);
  function button(p, label, fn, cls) { return GL.h("button", { class: "btn " + (cls || ""), html: label, onclick: fn }, p); }
  function select(p, options, fn, value) {
    const s = GL.h("select", {}, p);
    options.forEach(([v, l]) => GL.h("option", { value: v, text: l }, s));
    if (value != null) s.value = value;
    s.addEventListener("change", () => fn(s.value));
    return s;
  }
  const infoBox = (p) => GL.h("div", { class: "demo-info" }, p);
  const span = (p, html) => GL.h("span", { html }, p);
  function stat(p, name) {
    const s = GL.h("span", { class: "stat" }, p);
    GL.h("span", { html: name }, s);
    return GL.h("b", {}, s);
  }
  const SUB = "₀₁₂₃₄₅₆₇₈₉";
  const sub = (n) => String(n).split("").map((d) => SUB[+d] || d).join("");
  /** "x12" → "x₁₂", "c3" → "c₃", "5" → "5" */
  const pretty = (id) => { const m = /^([a-zA-Z])(\d+)$/.exec(id); return m ? m[1] + sub(m[2]) : id; };
  const texId = (id) => { const m = /^([a-zA-Z])(\d+)$/.exec(id); return m ? m[1] + "_{" + m[2] + "}" : id; };
  const setTex = (arr) => (arr.length ? "\\{" + arr.map(texId).join(",") + "\\}" : "\\emptyset");
  const NEG = -Infinity;
  const fmtV = (x) => (x === NEG ? "−∞" : String(x));

  /* ---------------- graphs ---------------- */
  function slideGraph() {
    const P = { 1: [70, 50], 2: [190, 50], 4: [110, 130], 5: [240, 130], 7: [45, 215], 6: [170, 215], 3: [110, 290] };
    const nodes = {}; for (const id in P) nodes[id] = { x: P[id][0] + 40, y: P[id][1] - 10 };
    const edges = "1-2 1-4 2-4 2-5 4-5 4-7 4-6 5-6 6-3".split(" ").map((e) => e.split("-"));
    return { ids: ["1", "2", "3", "4", "5", "6", "7"], nodes, edges };
  }
  function cycleGraph(n) {
    const ids = []; for (let i = 1; i <= n; i++) ids.push(String(i));
    return { ids, nodes: GL.circleLayout(ids, 180, 140, 105), edges: ids.map((v, i) => [v, ids[(i + 1) % n]]) };
  }
  function gridGraph(r, c) {
    const ids = [], nodes = {}, edges = []; let id = 1;
    for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) { const v = String(id++); ids.push(v); nodes[v] = { x: 50 + j * 85, y: 40 + i * 85 }; }
    for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) { const v = i * c + j + 1; if (j + 1 < c) edges.push([String(v), String(v + 1)]); if (i + 1 < r) edges.push([String(v), String(v + c)]); }
    return { ids, nodes, edges };
  }

  /* ---------------- tree decompositions: elimination → small → binary → nice ---------------- */
  const cloneTree = (T) => ({ root: T.root, nodes: Object.fromEntries(Object.entries(T.nodes).map(([k, n]) => [k, { ...n, bag: n.bag.slice(), children: n.children.slice() }])) });
  const subset = (a, b) => a.every((x) => b.includes(x));
  function elimTree(ids, edges) {
    const rank = {}; ids.forEach((v, i) => (rank[v] = i));
    const cmp = (a, b) => rank[a] - rank[b];
    const H = {}; ids.forEach((v) => (H[v] = new Set()));
    edges.forEach(([a, b]) => { H[a].add(b); H[b].add(a); });
    const rem = new Set(ids), order = [], later = {}, pos = {};
    while (rem.size) {
      let best = null, bf = Infinity, bd = Infinity;
      for (const v of ids) if (rem.has(v)) {
        const nb = [...H[v]]; let f = 0;
        for (let i = 0; i < nb.length; i++) for (let j = i + 1; j < nb.length; j++) if (!H[nb[i]].has(nb[j])) f++;
        if (f < bf || (f === bf && nb.length < bd)) { best = v; bf = f; bd = nb.length; }
      }
      const nb = [...H[best]];
      later[best] = nb;
      for (let i = 0; i < nb.length; i++) for (let j = i + 1; j < nb.length; j++) { H[nb[i]].add(nb[j]); H[nb[j]].add(nb[i]); }
      for (const w of nb) H[w].delete(best);
      rem.delete(best); pos[best] = order.length; order.push(best);
    }
    const nodes = {};
    for (const v of order) nodes["n" + v] = { bag: [v, ...later[v]].sort(cmp), children: [], parent: null };
    for (const v of order) {
      const nb = later[v];
      if (nb.length) { const p = nb.reduce((a, b) => (pos[a] < pos[b] ? a : b)); nodes["n" + v].parent = "n" + p; nodes["n" + p].children.push("n" + v); }
    }
    const root = "n" + order[order.length - 1];
    for (const v of order) { const id = "n" + v; if (id !== root && nodes[id].parent == null) { nodes[id].parent = root; nodes[root].children.push(id); } }
    return { nodes, root, cmp };
  }
  function makeSmall(tr) {
    const T = cloneTree(tr);
    let changed = true;
    while (changed) {
      changed = false;
      for (const u in T.nodes) {
        if (u === T.root) continue;
        const nu = T.nodes[u], t = nu.parent, nt = T.nodes[t];
        const s1 = subset(nu.bag, nt.bag), s2 = subset(nt.bag, nu.bag);
        if (!s1 && !s2) continue;
        if (!s1) nt.bag = nu.bag.slice();
        nt.children = nt.children.filter((c) => c !== u).concat(nu.children);
        nu.children.forEach((c) => (T.nodes[c].parent = t));
        delete T.nodes[u];
        changed = true; break;
      }
    }
    return T;
  }
  function binarize(tr) {
    const T = cloneTree(tr); let cnt = 0;
    for (const t of Object.keys(T.nodes)) {
      const nt = T.nodes[t];
      if (nt.children.length < 2) continue;
      const kids = nt.children.slice();
      const build = (list) => {
        const id = "j" + ++cnt;
        T.nodes[id] = { bag: nt.bag.slice(), children: [], parent: null, copy: true };
        if (list.length === 1) { T.nodes[id].children = [list[0]]; T.nodes[list[0]].parent = id; }
        else { const h = Math.ceil(list.length / 2), a = build(list.slice(0, h)), b = build(list.slice(h)); T.nodes[id].children = [a, b]; T.nodes[a].parent = id; T.nodes[b].parent = id; }
        return id;
      };
      const h = Math.ceil(kids.length / 2), a = build(kids.slice(0, h)), b = build(kids.slice(h));
      nt.children = [a, b]; T.nodes[a].parent = t; T.nodes[b].parent = t;
    }
    return T;
  }
  function niceify(tr, cmp) {
    const N = {}; let cnt = 0;
    const mk = (bag, type, children, v) => { const id = "x" + ++cnt; N[id] = { bag: bag.slice().sort(cmp), type, children, v, parent: null }; children.forEach((c) => (N[c].parent = id)); return id; };
    const chain = (id, from, to) => {
      let cur = from.slice();
      for (const v of from) if (!to.includes(v)) { cur = cur.filter((x) => x !== v); id = mk(cur, "F", [id], v); }
      for (const v of to) if (!from.includes(v)) { cur = cur.concat(v); id = mk(cur, "I", [id], v); }
      return id;
    };
    const rec = (t) => {
      const nt = tr.nodes[t];
      if (!nt.children.length) return chain(mk([], "leaf", []), [], nt.bag);
      const tops = nt.children.map((c) => chain(rec(c), tr.nodes[c].bag, nt.bag));
      return tops.length === 1 ? tops[0] : mk(nt.bag, "J", tops);
    };
    const top = rec(tr.root);
    const root = chain(top, tr.nodes[tr.root].bag, []);
    return { nodes: N, root, cmp };
  }
  function orders(T) {
    const post = [], pre = [];
    (function go(t) { pre.push(t); T.nodes[t].children.forEach(go); post.push(t); })(T.root);
    return { post, pre };
  }
  function gammas(T) {
    const g = {};
    for (const t of orders(T).post) { const s = new Set(T.nodes[t].bag); T.nodes[t].children.forEach((c) => g[c].forEach((x) => s.add(x))); g[t] = s; }
    return g;
  }
  function checkNice(T) {
    const bad = [];
    if (T.nodes[T.root].bag.length) bad.push("radice non vuota");
    for (const t in T.nodes) {
      const n = T.nodes[t], ch = n.children.map((c) => T.nodes[c]);
      if (ch.length === 0) { if (n.bag.length) bad.push("foglia non vuota"); }
      else if (ch.length === 1) {
        const a = n.bag, b = ch[0].bag;
        const intro = a.length === b.length + 1 && subset(b, a), forget = b.length === a.length + 1 && subset(a, b);
        if (!intro && !forget) bad.push("nodo con un figlio né I né F");
      } else if (ch.length === 2) { if (!(subset(n.bag, ch[0].bag) && subset(ch[0].bag, n.bag) && subset(n.bag, ch[1].bag) && subset(ch[1].bag, n.bag))) bad.push("join con bag diverse"); }
      else bad.push("nodo con > 2 figli");
    }
    return bad;
  }
  function toCheckable(T) {
    const tn = {}, te = [], bags = {};
    for (const t in T.nodes) { tn[t] = { x: 0, y: 0 }; bags[t] = T.nodes[t].bag; if (T.nodes[t].parent != null) te.push([T.nodes[t].parent, t]); }
    return { tree: { nodes: tn, edges: te }, bags };
  }
  /** draw a rooted tree of bags; returns { svg, els, pos } */
  function drawTree(holder, T, opts = {}) {
    holder.innerHTML = "";
    const ids = Object.keys(T.nodes);
    const edges = ids.filter((t) => T.nodes[t].parent != null).map((t) => [T.nodes[t].parent, t]);
    const leaves = ids.filter((t) => !T.nodes[t].children.length).length;
    const depth = {}; let maxD = 0;
    for (const t of orders(T).pre) { depth[t] = T.nodes[t].parent == null ? 0 : depth[T.nodes[t].parent] + 1; maxD = Math.max(maxD, depth[t]); }
    const fmt = opts.fmt || ((b) => (b.length ? b.map(pretty).join(",") : "∅"));
    const maxLab = Math.max(...ids.map((t) => fmt(T.nodes[t].bag).length));
    const leafW = Math.max(46, maxLab * 6.6 + 16);
    const dy = opts.dy || 30;
    const W = Math.max(opts.minW || 380, leaves * leafW + 20), H = 50 + maxD * dy;
    const svg = GL.svg(holder, W, H);
    if (opts.title) GL.el("text", { x: 8, y: 14, class: "gl-label", style: "text-anchor:start;fill:var(--blue);font-weight:600;font-size:12px", text: opts.title }, svg.layers.top);
    const pos = GL.treeLayout(GL.adj(ids, edges), T.root, { x: leafW / 2 + 6, y: 32, w: W - leafW - 12, h: maxD * dy });
    for (const [a, b] of edges) GL.el("line", { x1: pos[a].x, y1: pos[a].y, x2: pos[b].x, y2: pos[b].y, class: "gl-tree-edge" }, svg.layers.edge);
    const els = {};
    for (const t of ids) {
      const n = T.nodes[t], lab = fmt(n.bag);
      const g = GL.el("g", { class: "nt " + (n.type ? "nt-" + n.type : n.copy ? "nt-copy" : ""), transform: `translate(${pos[t].x},${pos[t].y})` }, svg.layers.node);
      const w = Math.max(24, lab.length * 6.6 + 10);
      GL.el("rect", { x: -w / 2, y: -10, width: w, height: 20, rx: 4 }, g);
      GL.el("text", { text: lab }, g);
      if (opts.onClick) g.addEventListener("click", () => opts.onClick(t));
      if (opts.tip) GL.tip(g, () => opts.tip(t));
      els[t] = g;
    }
    return { svg, els, pos };
  }
  const typeName = { leaf: "foglia", I: "Introduce", F: "Forget", J: "Join" };

  /* =====================================================================
     1. nice-td — the phases of Lemma 6.2
     ===================================================================== */
  D["nice-td"] = function (root) {
    frame(root, "Da una tree decomposition a una nice tree decomposition (Lemma 6.2)",
      "Partiamo da una TD ottenuta da un ordine di eliminazione (una bag per vertice: tipicamente <b>non</b> small). Premi le fasi in ordine. " +
      "Colori nella nice TD: <b class='orange'>Introduce</b>, <b class='sky'>Forget</b>, <b class='green'>Join</b>, nero = foglia/radice vuota. Passa su una bag per evidenziarla nel grafo.");
    const PRE = { slide: { name: "esempio della slide 6.5", make: slideGraph }, c6: { name: "ciclo C₆", make: () => cycleGraph(6) }, g24: { name: "griglia 2×4", make: () => gridGraph(2, 4) } };
    let key = "slide", G, phase = 0, trees;
    const c1 = controls(root);
    span(c1, "Grafo:");
    select(c1, Object.entries(PRE).map(([k, p]) => [k, p.name]), (v) => { key = v; load(); }, key);
    const c2 = controls(root);
    const PH = ["0 · TD iniziale", "1 · rendi small", "2 · binarizza", "3 · catene I/F → nice"];
    const pb = PH.map((l, i) => button(c2, l, () => { phase = i; render(); }));
    const row = GL.h("div", { class: "demo-row" }, root);
    const hL = GL.h("div", { class: "col", style: "flex:0 1 330px" }, row), hR = GL.h("div", { class: "col", style: "flex:2 1 420px;overflow-x:auto" }, row);
    const c3 = controls(root);
    const sN = stat(c3, "|T|"), sW = stat(c3, "width"), sSm = stat(c3, "small?"), sCh = stat(c3, "max figli"), sTD = stat(c3, "TD valida?"), sNice = stat(c3, "nice?");
    const info = infoBox(root);
    let H;
    function load() {
      G = PRE[key].make();
      const t0 = elimTree(G.ids, G.edges), t1 = makeSmall(t0), t2 = binarize(t1), t3 = niceify(t2, t0.cmp);
      trees = [t0, t1, t2, t3];
      phase = 0; render();
    }
    function render() {
      pb.forEach((b, i) => b.classList.toggle("active", i === phase));
      hL.innerHTML = "";
      const sL = GL.svg(hL, 330, 300);
      H = GL.drawGraph(sL, { nodes: G.nodes, edges: G.edges }, { r: 14 });
      const T = trees[phase];
      drawTree(hR, T, {
        title: PH[phase], dy: phase === 3 ? 26 : 44,
        tip: (t) => {
          const n = T.nodes[t];
          G.ids.forEach((v) => H.nodeClass(v, n.bag.includes(v) ? "on c-orange" : ""));
          return `bag ${K(setTex(n.bag))}` + (n.type ? `<br>${typeName[n.type]}${n.v ? " " + K(texId(n.v)) : ""}` : n.copy ? "<br>copia (fase 3)" : "");
        },
      });
      const chk = GL.checkTD({ nodes: G.nodes, edges: G.edges }, toCheckable(T));
      const maxCh = Math.max(...Object.values(T.nodes).map((n) => n.children.length));
      const nb = checkNice(T);
      sN.textContent = Object.keys(T.nodes).length; sW.textContent = chk.width;
      sSm.innerHTML = chk.small ? "<span class='ok'>sì</span>" : "<span class='bad'>no</span>";
      sCh.textContent = maxCh;
      sTD.innerHTML = chk.ok ? "<span class='ok'>sì ✓</span>" : "<span class='bad'>no ✗</span>";
      sNice.innerHTML = nb.length ? "<span class='bad'>no</span>" : "<span class='ok'>sì ✓</span>";
      const n = G.ids.length, k = chk.width;
      info.innerHTML = [
        `Una bag per vertice: ${K("\\{v\\}\\cup")} i vicini di ${K("v")} ancora da eliminare. Molte bag sono contenute in quella del genitore: <b>non small</b>.`,
        `Contratti gli archi ${K("tu")} con ${K("\\beta(u)\\subseteq\\beta(t)")} (o viceversa). Ora la decomposizione è small: ${Object.keys(T.nodes).length} ≤ n = ${n} nodi (Oss. 5.1). Stessa width.`,
        `Ogni nodo con ≥ 2 figli è diventato un albero binario di <b>copie</b> (stessa bag): ora ogni nodo ha ≤ 2 figli. Al più ${K("3|T_1|")} nodi.`,
        `Inserite le catene: tra un nodo e un figlio con bag diversa, prima i <b class='sky'>forget</b> poi gli <b class='orange'>introduce</b>; sopra la radice forget fino a ∅, sotto le foglie introduce da ∅. Width invariata (${k}); ${Object.keys(T.nodes).length} nodi = ${K("O(kn)")}. ` +
          `Ogni vertice è dimenticato <b>esattamente una volta</b>: conta i nodi blu, sono ${Object.values(T.nodes).filter((x) => x.type === "F").length} = n.`,
      ][phase] + (nb.length && phase === 3 ? " <b class='bad'>" + nb.join(", ") + "</b>" : "");
    }
    load();
  };

  /* =====================================================================
     2./3. dynamic programming viewer (IS and SAT)
     ===================================================================== */
  function dpViewer(root, spec) {
    frame(root, spec.title, spec.help);
    let key = Object.keys(spec.presets)[0], data, T, gam, ord, tables, step, phase, downStep, down, selected;
    const c1 = controls(root);
    span(c1, spec.presetLabel || "Istanza:");
    select(c1, Object.entries(spec.presets).map(([k, p]) => [k, p.name]), (v) => { key = v; load(); }, key);
    if (spec.extraControls) spec.extraControls(c1, () => load(true));
    const c2 = controls(root);
    span(c2, "<b>dal basso:</b>");
    button(c2, "⏮", () => { phase = "up"; step = 0; selected = null; render(); });
    button(c2, "◀", () => { phase = "up"; step = Math.max(0, step - 1); selected = null; render(); });
    button(c2, "passo ▶", () => { phase = "up"; step = Math.min(ord.post.length - 1, step + 1); selected = null; render(); }, "primary");
    button(c2, "⏭", () => { phase = "up"; step = ord.post.length - 1; selected = null; render(); });
    span(c2, " <b>dall'alto:</b>");
    button(c2, "ricostruisci ▶", () => { if (phase !== "down") { phase = "down"; step = ord.post.length - 1; downStep = 0; } else downStep = Math.min(ord.pre.length - 1, downStep + 1); selected = null; render(); }, "primary");
    button(c2, "⏭", () => { phase = "down"; step = ord.post.length - 1; downStep = ord.pre.length - 1; selected = null; render(); });
    const row = GL.h("div", { class: "demo-row" }, root);
    const colL = GL.h("div", { class: "col", style: "flex:1 1 360px" }, row), colR = GL.h("div", { class: "col", style: "flex:1 1 380px;overflow-x:auto;max-height:760px;overflow-y:auto" }, row);
    const hG = GL.h("div", {}, colL), hTab = GL.h("div", { class: "dp-tabwrap" }, colL), hT = GL.h("div", {}, colR);
    const info = infoBox(root);
    function load(keepKey) {
      data = spec.presets[key].make(spec.state);
      const t0 = elimTree(data.ids, data.edges);
      T = niceify(binarize(makeSmall(t0)), t0.cmp);
      gam = gammas(T); ord = orders(T);
      tables = spec.compute(T, gam, data, ord);
      down = spec.topdown(T, tables, data, ord);
      root.__dp = { T, tables, data, gam, ord };
      step = 0; phase = "up"; downStep = 0; selected = null;
      render();
    }
    function render() {
      const computed = new Set(ord.post.slice(0, step + 1));
      const cur = phase === "up" ? ord.post[step] : ord.pre[downStep];
      const show = selected && computed.has(selected) ? selected : cur;
      const nd = T.nodes[show];
      const revealed = phase === "down" ? new Set(ord.pre.slice(0, downStep + 1)) : new Set();
      // graph
      spec.drawGraph(hG, data, {
        gamma: gam[show], bag: new Set(nd.bag), v: nd.v, phase,
        chosen: phase === "down" && down ? down.partial(revealed) : null,
      });
      // tree
      const dt = drawTree(hT, T, {
        fmt: (b) => (b.length ? b.map(pretty).join(",") : "∅"), dy: 26,
        title: "nice TD — clicca un nodo già calcolato per vederne la tabella",
        onClick: (t) => { if (computed.has(t)) { selected = t; render(); } },
        tip: (t) => `${typeName[T.nodes[t].type]}${T.nodes[t].v ? " " + K(texId(T.nodes[t].v)) : ""} · bag ${K(setTex(T.nodes[t].bag))}`,
      });
      for (const t in dt.els) {
        const g = dt.els[t];
        if (!computed.has(t)) g.classList.add("nt-todo");
        if (t === cur) g.classList.add("nt-cur");
        if (t === show && show !== cur) g.classList.add("nt-sel");
        if (phase === "down" && revealed.has(t)) g.classList.add("nt-down");
      }
      // table
      hTab.innerHTML = "";
      spec.renderTable(hTab, show, T, tables, data, phase === "down" && down && revealed.has(show) ? down.choice[show] : null);
      // info
      let msg = spec.explain(show, T, tables, data, gam);
      if (phase === "up" && step === ord.post.length - 1 && show === T.root) msg += "<br>" + spec.final(T, tables, data);
      if (phase === "down") msg = (down ? down.explain(show, downStep === ord.pre.length - 1) : "Niente da ricostruire.") ;
      info.innerHTML = msg;
    }
    load();
  }

  /* ---------------- weighted independent set ---------------- */
  function allSubsets(bag) {
    const out = [];
    for (let m = 0; m < 1 << bag.length; m++) out.push(bag.filter((_, i) => m & (1 << i)));
    return out.sort((a, b) => a.length - b.length);
  }
  D["dp-is"] = function (root) {
    const st = { weights: "uni" };
    const WTS = { slide: { 1: 3, 2: 2, 3: 4, 4: 5, 5: 1, 6: 2, 7: 3 }, c6: { 1: 4, 2: 1, 3: 3, 4: 2, 5: 5, 6: 1 }, g24: { 1: 2, 2: 4, 3: 1, 4: 3, 5: 3, 6: 1, 7: 4, 8: 2 } };
    const mk = (g, k) => () => {
      const adj = GL.adj(g.ids, g.edges), w = {};
      g.ids.forEach((v) => (w[v] = st.weights === "uni" ? 1 : WTS[k][v]));
      return { ...g, adj, w };
    };
    dpViewer(root, {
      title: "Programmazione dinamica per w-IS, passo per passo",
      help: "<b>Dal basso</b>: i nodi della nice TD sono elaborati in post-ordine; per il nodo corrente (bordo rosso) vedi la tabella " + K("D_t") + ", con la regola usata riga per riga. " +
        "Nel grafo: <span class='sky'>■</span> = " + K("\\gamma_t") + " (già visto), contorno <b class='orange'>arancione</b> = bag " + K("\\beta(t)") + ", contorno <b class='red'>rosso</b> = vertice introdotto/dimenticato. " +
        "<b>Dall'alto</b>: si ricostruisce un insieme ottimo " + K("Z^*") + " (in <b class='green'>verde</b>).",
      presets: {
        slide: { name: "grafo della slide 6.5", make: () => mk(slideGraph(), "slide")() },
        c6: { name: "ciclo C₆", make: () => mk(cycleGraph(6), "c6")() },
        g24: { name: "griglia 2×4", make: () => mk(gridGraph(2, 4), "g24")() },
      },
      extraControls: (p, reload) => { span(p, "Pesi:"); select(p, [["uni", "tutti 1 (IS)"], ["var", "pesi diversi (w-IS)"]], (v) => { st.weights = v; reload(); }, st.weights); },
      compute(T, gam, data, ord) {
        const tab = {};
        const key = (W) => W.join(",");
        const indep = (W) => W.every((a, i) => W.every((b, j) => j <= i || !data.adj[a].has(b)));
        const wt = (W) => W.reduce((s, v) => s + data.w[v], 0);
        const norm = (W) => W.slice().sort(T.cmp);
        for (const t of ord.post) {
          const nd = T.nodes[t], rows = [], map = {};
          const put = (W, val, expl) => { const r = { W, val, expl }; rows.push(r); map[key(W)] = r; };
          if (nd.type === "leaf") put([], 0, "foglia: " + K("G_t") + " vuoto");
          else if (nd.type === "F") {
            const u = tab[nd.children[0]], v = nd.v;
            for (const W of allSubsets(nd.bag)) {
              const a = u.map[key(W)].val, b = u.map[key(norm(W.concat(v)))].val;
              put(W, Math.max(a, b), `max(${K("D_u[" + setTex(W) + "]")}, ${K("D_u[" + setTex(norm(W.concat(v))) + "]")}) = max(${fmtV(a)}, ${fmtV(b)})` + (b > a ? ` → <b>prendo ${pretty(v)}</b>` : ""));
            }
          } else if (nd.type === "I") {
            const u = tab[nd.children[0]], v = nd.v;
            for (const W of allSubsets(nd.bag)) {
              if (!W.includes(v)) { put(W, u.map[key(W)].val, `${K("D_u[" + setTex(W) + "]")} (${pretty(v)} fuori)`); continue; }
              const Wm = W.filter((x) => x !== v);
              if (!indep(W)) { const nb = Wm.filter((x) => data.adj[v].has(x)); put(W, NEG, `${pretty(v)} è adiacente a ${nb.map(pretty).join(", ")} ∈ W`); continue; }
              const a = u.map[key(Wm)].val;
              put(W, a === NEG ? NEG : a + data.w[v], `${K("D_u[" + setTex(Wm) + "] + \\zeta(" + texId(v) + ")")} = ${fmtV(a)} + ${data.w[v]}`);
            }
          } else if (nd.type === "J") {
            const [u1, u2] = nd.children.map((c) => tab[c]);
            for (const W of allSubsets(nd.bag)) {
              const a = u1.map[key(W)].val, b = u2.map[key(W)].val;
              put(W, a === NEG ? NEG : a + b - wt(W), a === NEG ? "W non indipendente" : `${fmtV(a)} + ${fmtV(b)} − ${K("\\zeta(W)")} (${wt(W)})`);
            }
          }
          tab[t] = { rows, map };
        }
        return tab;
      },
      topdown(T, tab, data, ord) {
        const Z = {}; Z[T.root] = [];
        const key = (W) => W.join(",");
        const why = {};
        for (const t of ord.pre) {
          if (t === T.root) { why[t] = "radice: " + K("Z_r=\\emptyset"); continue; }
          const s = T.nodes[t].parent, ns = T.nodes[s], Zs = Z[s];
          if (ns.type === "F") {
            const v = ns.v, with_ = Zs.concat(v).sort(T.cmp);
            const a = tab[t].map[key(Zs)].val, b = tab[t].map[key(with_)].val;
            Z[t] = a >= b ? Zs : with_;
            why[t] = `il genitore dimentica ${pretty(v)}: ${K("D_t[Z_s]=" + fmtV(a).replace("−∞", "-\\infty"))} vs ${K("D_t[Z_s\\cup\\{" + texId(v) + "\\}]=" + fmtV(b).replace("−∞", "-\\infty"))} ⇒ ${a >= b ? "lo lascio fuori" : "<b>lo prendo</b>"}`;
          } else if (ns.type === "I") { Z[t] = Zs.filter((x) => x !== ns.v); why[t] = `il genitore introduce ${pretty(ns.v)}: ${K("Z_t=Z_s\\setminus\\{" + texId(ns.v) + "\\}")}`; }
          else { Z[t] = Zs; why[t] = "il genitore è un join: " + K("Z_t=Z_s"); }
        }
        const choice = {}; for (const t in Z) choice[t] = key(Z[t]);
        const all = new Set(); for (const t in Z) Z[t].forEach((v) => all.add(v));
        const best = tab[T.root].map[""].val;
        return {
          choice,
          partial: (rev) => { const s = new Set(); rev.forEach((t) => Z[t].forEach((v) => s.add(v))); return s; },
          explain: (t, last) => `<b>${typeName[T.nodes[t].type]}</b> · ${K("Z_t = " + setTex(Z[t]))} — ${why[t]}.` +
            (last ? `<br><b>Fine:</b> ${K("Z^* = " + setTex([...all].sort(T.cmp)))}, peso ${[...all].reduce((s, v) => s + data.w[v], 0)} = ${K("D_r[\\emptyset]=" + best)} ✓` : ""),
        };
      },
      renderTable(h, t, T, tab, data, chosenKey) {
        const nd = T.nodes[t], tb = tab[t];
        GL.h("div", { class: "dp-head", html: `<b>${typeName[nd.type]}</b>${nd.v ? " " + K(texId(nd.v)) : ""} · ${K("\\beta(t)=" + setTex(nd.bag))}` }, h);
        const table = GL.h("table", { class: "dp-table" }, h);
        GL.h("tr", { html: "<th>W</th><th>" + K("D_t[W]") + "</th><th>calcolo</th>" }, table);
        for (const r of tb.rows) {
          const tr = GL.h("tr", { class: (r.val === NEG ? "neg" : "") + (chosenKey != null && r.W.join(",") === chosenKey ? " chosen" : ""), html: `<td>${K(setTex(r.W))}</td><td class="val">${fmtV(r.val)}</td><td class="ex">${r.expl}</td>` }, table);
          void tr;
        }
      },
      explain(t, T, tab, data, gam) {
        const nd = T.nodes[t];
        const base = {
          leaf: "Foglia: bag vuota e " + K("G_t") + " vuoto, unica riga " + K("D_t[\\emptyset]=0") + ".",
          F: `Forget ${K(texId(nd.v))}: ${K("G_t=G_u")}, ma ${K(texId(nd.v))} esce dall'interfaccia. Per ogni ${K("W")} scelgo il meglio tra lasciarlo fuori e prenderlo: ${K("D_t[W]=\\max\\{D_u[W],D_u[W\\cup\\{" + texId(nd.v) + "\\}]\\}")}.`,
          I: `Introduce ${K(texId(nd.v))}: è nuovo, e i suoi vicini già visti stanno tutti nella bag. Se lo prendo controllo solo che ${K("W")} resti indipendente e aggiungo ${K("\\zeta(" + texId(nd.v) + ")=" + data.w[nd.v])}.`,
          J: `Join: i due sottoalberi si toccano solo in ${K("\\beta(t)")}. Sommo i due valori e tolgo ${K("\\zeta(W)")}, contato due volte.`,
        }[nd.type];
        return base + ` ${K("|\\gamma_t| = " + gam[t].size)}.`;
      },
      final(T, tab) { return `<b>Radice:</b> ${K("D_r[\\emptyset] = " + tab[T.root].map[""].val)} è il peso massimo di un insieme indipendente. Ora premi <b>ricostruisci</b>.`; },
      drawGraph(h, data, hl) {
        h.innerHTML = "";
        const svg = GL.svg(h, 360, 300);
        const Hd = GL.drawGraph(svg, { nodes: data.nodes, edges: data.edges }, { r: 14 });
        for (const v of data.ids) {
          const c = [];
          if (hl.chosen) { if (hl.chosen.has(v)) c.push("dp-z"); }
          else if (hl.gamma.has(v)) c.push("dp-g");
          if (hl.bag.has(v)) c.push("dp-bag");
          if (hl.v === v) c.push("dp-v");
          Hd.nodeClass(v, c.join(" "));
          const p = data.nodes[v];
          GL.el("text", { x: p.x + 17, y: p.y - 15, class: "dp-w", text: "ζ=" + data.w[v] }, svg.layers.top);
        }
      },
    });
  };

  /* ---------------- SAT ---------------- */
  D["dp-sat"] = function (root) {
    const FORM = {
      sat: { name: "φ₁ soddisfacibile", cl: [[1, -2, 3], [-1, 2], [2, -3, 4], [-2, -4], [3, 4]] },
      unsat: { name: "φ₂ insoddisfacibile", cl: [[1, 2], [-1, 3], [-2, 3], [-3, 1], [-3, -1]] },
      chain: { name: "φ₃ “a banda” (Es. 6.9)", cl: [[1, 2], [-2, 3], [-3, -4], [4, 5], [-5, -1, 6], [-6, 2]] },
    };
    function build(f) {
      const nv = Math.max(...f.cl.flat().map(Math.abs));
      const vars = []; for (let i = 1; i <= nv; i++) vars.push("x" + i);
      const clauses = f.cl.map((c, j) => ({ id: "c" + (j + 1), lits: c.map((l) => ({ v: "x" + Math.abs(l), pos: l > 0 })) }));
      const ids = vars.concat(clauses.map((c) => c.id));
      const edges = []; clauses.forEach((c) => c.lits.forEach((l) => edges.push([l.v, c.id])));
      const nodes = {};
      vars.forEach((v, i) => (nodes[v] = { x: 30 + (i + 0.5) * (300 / vars.length), y: 45 }));
      clauses.forEach((c, i) => (nodes[c.id] = { x: 30 + (i + 0.5) * (300 / clauses.length), y: 205 }));
      const cl = {}; clauses.forEach((c) => (cl[c.id] = c));
      return { ids, edges, nodes, vars, clauses, cl, isVar: (e) => e[0] === "x" };
    }
    const litTex = (l) => (l.pos ? "" : "\\neg ") + texId(l.v);
    const clauseTex = (c) => "(" + c.lits.map(litTex).join("\\vee ") + ")";
    dpViewer(root, {
      title: "Programmazione dinamica per SAT sui pattern, passo per passo",
      help: "La nice TD è costruita sul <b>grafo di incidenza</b> (variabili in alto, clausole ■ in basso; tratteggio = occorrenza negata). " +
        "Per ogni nodo la tabella elenca <b>tutti</b> i pattern " + K("\\pi:\\beta(t)\\to\\{0,1\\}") + ": per una variabile è il suo valore, per una clausola il bit “già soddisfatta da " + K("V_t") + "”. ✓ = estensibile. " +
        "Dall'alto si ricostruisce un assegnamento soddisfacente seguendo i “testimoni” salvati.",
      presetLabel: "Formula:",
      presets: Object.fromEntries(Object.entries(FORM).map(([k, f]) => [k, { name: f.name, make: () => build(f) }])),
      compute(T, gam, data, ord) {
        const tab = {};
        const pk = (bag, pi) => bag.map((e) => pi[e]).join("");
        const sats = (l, val) => (val === 1) === l.pos;
        for (const t of ord.post) {
          const nd = T.nodes[t], bag = nd.bag, g = gam[t];
          const Vt = new Set([...g].filter(data.isVar));
          const Kstar = new Set([...g].filter((e) => !data.isVar(e) && data.cl[e].lits.every((l) => Vt.has(l.v))));
          const rows = [], map = {};
          for (let m = 0; m < 1 << bag.length; m++) {
            const pi = {}; bag.forEach((e, i) => (pi[e] = (m >> (bag.length - 1 - i)) & 1));
            const r = { pi, key: pk(bag, pi), val: 0, expl: "", wit: null };
            // local consistency
            let lc = null;
            for (const e of bag) if (!data.isVar(e)) {
              for (const l of data.cl[e].lits) if (pi[l.v] !== undefined && sats(l, pi[l.v]) && pi[e] === 0) lc = lc || `${pretty(l.v)}=${pi[l.v]} soddisfa ${pretty(e)} ma π(${pretty(e)})=0`;
              if (Kstar.has(e) && pi[e] === 0) lc = lc || `${pretty(e)} ∈ ${K("K^*_t")} (tutte le sue variabili già viste) ma π=0`;
            }
            if (lc) { r.expl = "✗ non localmente consistente: " + lc; rows.push(r); map[r.key] = r; continue; }
            if (nd.type === "leaf") { r.val = 1; r.expl = "foglia"; }
            else if (nd.type === "F") {
              const u = nd.children[0], ub = T.nodes[u].bag, v = nd.v;
              const tries = [0, 1].map((b) => { const p2 = { ...pi, [v]: b }; return { b, k: pk(ub, p2), d: tab[u].map[pk(ub, p2)].val }; });
              const ok = tries.find((x) => x.d);
              r.val = ok ? 1 : 0; r.wit = ok ? [ok.k] : null;
              r.expl = `${pretty(v)}=0 → ${tries[0].d ? "✓" : "✗"}, ${pretty(v)}=1 → ${tries[1].d ? "✓" : "✗"}` + (!data.isVar(v) ? ` <span class='muted'>(clausola dimenticata: solo il bit 1 può valere)</span>` : "");
            } else if (nd.type === "I" && data.isVar(nd.v)) {
              const X = nd.v, u = nd.children[0], ub = T.nodes[u].bag;
              const K1 = bag.filter((e) => !data.isVar(e) && data.cl[e].lits.some((l) => l.v === X && sats(l, pi[X])));
              const free = ub.filter((e) => K1.includes(e));
              let found = null, n = 0;
              for (let mm = 0; mm < 1 << free.length && found === null; mm++) {
                const p2 = {}; ub.forEach((e) => (p2[e] = pi[e]));
                free.forEach((e, i) => (p2[e] = (mm >> i) & 1));
                n++;
                if (tab[u].map[pk(ub, p2)].val) found = pk(ub, p2);
              }
              r.val = found !== null ? 1 : 0; r.wit = found !== null ? [found] : null;
              r.expl = (K1.length ? `${K("K_1=" + setTex(K1))}: bit liberi nel figlio (${n} pattern buoni)` : "nessuna clausola nella bag soddisfatta da " + pretty(X) + ": un solo pattern buono") + (found !== null ? " → ✓" : " → ✗");
            } else if (nd.type === "I") {
              const c = nd.v, u = nd.children[0], ub = T.nodes[u].bag;
              const s = data.cl[c].lits.some((l) => pi[l.v] !== undefined && sats(l, pi[l.v])) ? 1 : 0;
              if (pi[c] !== s) { r.expl = `✗ π(${pretty(c)}) deve essere ${s}: ${s ? "una variabile nella bag la soddisfa" : "nessuna variabile nella bag la soddisfa"}`; }
              else { const k2 = pk(ub, pi); r.val = tab[u].map[k2].val; r.wit = r.val ? [k2] : null; r.expl = `π(${pretty(c)})=${s} corretto; = ${K("D_u")} della restrizione → ${r.val ? "✓" : "✗"}`; }
            } else if (nd.type === "J") {
              const [u1, u2] = nd.children;
              let found = null;
              outer: for (const r1 of tab[u1].rows) if (r1.val) for (const r2 of tab[u2].rows) if (r2.val) {
                if (bag.every((e) => (data.isVar(e) ? r1.pi[e] === pi[e] && r2.pi[e] === pi[e] : (r1.pi[e] | r2.pi[e]) === pi[e]))) { found = [r1.key, r2.key]; break outer; }
              }
              r.val = found ? 1 : 0; r.wit = found;
              r.expl = found ? `= ${found[0] || "∅"} ∨ ${found[1] || "∅"} ✓` : "nessuna coppia π₁ ∨ π₂ ✗";
            }
            rows.push(r); map[r.key] = r;
          }
          tab[t] = { rows, map };
        }
        return tab;
      },
      topdown(T, tab, data, ord) {
        if (!tab[T.root].map[""].val) return null;
        const choice = {}; choice[T.root] = "";
        for (const t of ord.pre) {
          const r = tab[t].map[choice[t]];
          T.nodes[t].children.forEach((c, i) => (choice[c] = r.wit[i]));
        }
        const val = {};
        const assign = (rev) => { const a = {}; rev.forEach((t) => T.nodes[t].bag.forEach((e, i) => { if (data.isVar(e)) a[e] = +choice[t][i]; })); return a; };
        for (const t of ord.pre) T.nodes[t].bag.forEach((e, i) => { if (data.isVar(e)) val[e] = +choice[t][i]; });
        const ok = data.clauses.every((c) => c.lits.some((l) => (val[l.v] === 1) === l.pos));
        return {
          choice,
          partial: (rev) => assign(rev),
          explain: (t, last) => `<b>${typeName[T.nodes[t].type]}</b>: pattern scelto ${K("\\pi_t")} = <code>${choice[t] || "∅"}</code> (il testimone salvato nella riga del genitore).` +
            (last ? `<br><b>Fine:</b> ${data.vars.map((v) => K(texId(v) + "=" + val[v])).join(", ")} — soddisfa tutte le clausole: ${ok ? "<span class='ok'>sì ✓</span>" : "<span class='bad'>no</span>"}` : ""),
        };
      },
      renderTable(h, t, T, tab, data, chosenKey) {
        const nd = T.nodes[t], tb = tab[t];
        GL.h("div", { class: "dp-head", html: `<b>${typeName[nd.type]}</b>${nd.v ? " " + K(texId(nd.v)) : ""} · ${K("\\beta(t)=" + setTex(nd.bag))} · ${tb.rows.filter((r) => r.val).length} / ${tb.rows.length} estensibili` }, h);
        const table = GL.h("table", { class: "dp-table" }, h);
        GL.h("tr", { html: nd.bag.map((e) => `<th class="${data.isVar(e) ? "" : "cl"}">${pretty(e)}</th>`).join("") + "<th>" + K("D_t") + "</th><th>perché</th>" }, table);
        for (const r of tb.rows) {
          GL.h("tr", {
            class: (r.val ? "" : "neg") + (chosenKey != null && r.key === chosenKey ? " chosen" : ""),
            html: nd.bag.map((e) => `<td class="bit">${r.pi[e]}</td>`).join("") + `<td class="val">${r.val ? "✓" : "✗"}</td><td class="ex">${r.expl}</td>`,
          }, table);
        }
      },
      explain(t, T, tab, data, gam) {
        const nd = T.nodes[t];
        const Vt = [...gam[t]].filter(data.isVar), Kt = [...gam[t]].filter((e) => !data.isVar(e));
        const Ks = Kt.filter((c) => data.cl[c].lits.every((l) => Vt.includes(l.v)));
        let s = {
          leaf: "Foglia: il pattern vuoto è estensibile (Oss. 6.12).",
          F: `Forget ${K(texId(nd.v))}: “esiste un valore per la colonna che sparisce”.`,
          I: data.isVar(nd.v || "") ? `Introduce la variabile ${K(texId(nd.v))}: le clausole nella bag che ${K(texId(nd.v))} soddisfa (${K("K_1")}) diventano soddisfatte, quindi nel figlio il loro bit è libero.`
            : `Introduce la clausola ${K(texId(nd.v || ""))} ${nd.v ? K(clauseTex(data.cl[nd.v])) : ""}: le sue variabili già viste sono nella bag, il bit si legge dal pattern.`,
          J: "Join: stesse variabili, e bit di clausola = OR dei due figli.",
        }[nd.type];
        s += `<br>${K("V_t=" + setTex(Vt))}, ${K("K_t=" + setTex(Kt))}, ${K("K^*_t=" + setTex(Ks))}.`;
        return s;
      },
      final(T, tab) { return tab[T.root].map[""].val ? "<b>Radice:</b> il pattern vuoto è estensibile ⇒ φ è <b>soddisfacibile</b> (Oss. 6.13). Premi <b>ricostruisci</b>." : "<b>Radice:</b> il pattern vuoto <b>non</b> è estensibile ⇒ φ è <b>insoddisfacibile</b>."; },
      drawGraph(h, data, hl) {
        h.innerHTML = "";
        const chips = GL.h("div", { class: "dp-formula" }, h);
        data.clauses.forEach((c) => {
          const sat = hl.chosen && c.lits.some((l) => hl.chosen[l.v] !== undefined && (hl.chosen[l.v] === 1) === l.pos);
          GL.h("span", { class: "dp-chip" + (hl.bag.has(c.id) ? " inbag" : "") + (sat ? " sat" : ""), html: K(texId(c.id) + "=" + clauseTex(c)) }, chips);
        });
        const svg = GL.svg(h, 360, 250);
        for (const c of data.clauses) for (const l of c.lits) {
          const A = data.nodes[l.v], B = data.nodes[c.id];
          GL.el("line", { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: "gl-edge" + (l.pos ? "" : " dp-neg") }, svg.layers.edge);
        }
        for (const e of data.ids) {
          const p = data.nodes[e], isV = data.isVar(e);
          const cls = ["gl-node"];
          if (hl.chosen) { if (isV && hl.chosen[e] !== undefined) cls.push(hl.chosen[e] ? "dp-true" : "dp-false"); }
          else if (hl.gamma.has(e)) cls.push("dp-g");
          if (hl.bag.has(e)) cls.push("dp-bag");
          if (hl.v === e) cls.push("dp-v");
          const g = GL.el("g", { class: cls.join(" "), transform: `translate(${p.x},${p.y})` }, svg.layers.node);
          if (isV) GL.el("circle", { r: 15 }, g); else GL.el("rect", { x: -14, y: -14, width: 28, height: 28, rx: 3, class: "dp-sq" }, g);
          GL.el("text", { text: pretty(e) + (hl.chosen && isV && hl.chosen[e] !== undefined ? "=" + hl.chosen[e] : "") }, g);
          if (!isV) GL.tip(g, () => K(texId(e) + "=" + clauseTex(data.cl[e])));
        }
      },
    });
  };

  /* =====================================================================
     4. sat-grid — Lemma 6.10
     ===================================================================== */
  D["sat-grid"] = function (root) {
    frame(root, "La griglia nascosta in " + K("\\varphi_{a\\times b}") + " (Lemma 6.10)",
      "Grafo di incidenza di " + K("\\varphi_{a\\times b}") + ": i cerchi sono le variabili " + K("X_{i,j}") + ", i quadratini le clausole " + K("\\kappa_{i,j}=X_{i,j}\\vee X_{i+1,j}\\vee X_{i,j+1}") + ". " +
      "Muovi il cursore per <b>contrarre</b> ogni arco " + K("X_{i,j}\\kappa_{i,j}") + ": la clausola “scivola” sulla sua variabile e resta esattamente la griglia " + K("G_{a,b}") + ".");
    let a = 4, b = 5, tt = 0;
    const c1 = controls(root);
    span(c1, "a × b:");
    select(c1, [["3x4", "3 × 4"], ["4x5", "4 × 5"], ["5x6", "5 × 6"]], (v) => { [a, b] = v.split("x").map(Number); render(); }, "4x5");
    span(c1, "contrazione:");
    const rng = GL.h("input", { type: "range", min: 0, max: 100, value: 0 }, c1);
    rng.addEventListener("input", () => { tt = rng.value / 100; render(); });
    button(c1, "▶ anima", async () => { for (let s = 0; s <= 40; s++) { tt = s / 40; rng.value = tt * 100; render(); await GL.sleep(30); } });
    const h = GL.h("div", {}, root);
    const info = infoBox(root);
    function render() {
      h.innerHTML = "";
      const dx = 520 / Math.max(b, 1), dy = 300 / Math.max(a, 1), d = Math.min(dx, dy, 90);
      const svg = GL.svg(h, 60 + b * d, 40 + a * d);
      const X = (i, j) => ({ x: 30 + (j - 0.5) * d, y: 20 + (i - 0.5) * d });
      const cls = [];
      for (let i = 1; i <= a; i++) for (let j = 1; j <= b; j++) {
        if (i === a && j === b) continue;
        const p = X(i, j), off = { x: p.x + 0.45 * d, y: p.y + 0.45 * d };
        const q = { x: off.x + (p.x - off.x) * tt, y: off.y + (p.y - off.y) * tt };
        const nb = [[i, j]]; if (i < a) nb.push([i + 1, j]); if (j < b) nb.push([i, j + 1]);
        cls.push({ q, nb, i, j });
      }
      for (const c of cls) for (const [i, j] of c.nb) { const p = X(i, j); GL.el("line", { x1: c.q.x, y1: c.q.y, x2: p.x, y2: p.y, class: "gl-edge" + (tt > 0.98 ? " c-red" : "") }, svg.layers.edge); }
      for (let i = 1; i <= a; i++) for (let j = 1; j <= b; j++) { const p = X(i, j); const g = GL.el("g", { class: "gl-node", transform: `translate(${p.x},${p.y})` }, svg.layers.node); GL.el("circle", { r: 9 }, g); }
      for (const c of cls) {
        const g = GL.el("rect", { x: c.q.x - 5, y: c.q.y - 5, width: 10, height: 10, class: "sg-cl", style: `opacity:${1 - 0.85 * tt}` }, svg.layers.node);
        GL.tip(g, () => K("\\kappa_{" + c.i + "," + c.j + "}=" + c.nb.map(([x, y]) => "X_{" + x + "," + y + "}").join("\\vee ")));
      }
      info.innerHTML = `${a * b} variabili, ${a * b - 1} clausole, ogni variabile in ≤ 3 clausole: è una ${K("(\\le3,\\le3)")}-CNF. ` +
        (tt > 0.98 ? `Contratto: resta la griglia ${K("G_{" + a + "," + b + "}")} ⇒ ${K("\\mathrm{tw}(\\varphi_{" + a + "\\times" + b + "})\\ge\\min(a,b)=" + Math.min(a, b))} (Lemma 3.5). Eppure “tutto vero” la soddisfa: tree width grande <b>non</b> significa formula difficile.`
          : "Ogni clausola ha un arco verso la propria variabile “in alto a sinistra”: contraendolo, gli altri due archi diventano archi della griglia.");
    }
    render();
  };
})();
