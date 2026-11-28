/* =========================================================================
   demos-ch234.js — interactive demos for chapters 2, 3 and 4.
   Registers into window.DEMOS; mounted by notes.js.
   Requires graphlib.js (window.GL) and KaTeX (window.katex).
   ========================================================================= */
(function () {
  "use strict";
  const D = (window.DEMOS = window.DEMOS || {});

  /* ---------------- shared helpers ---------------- */
  const K = (s, disp) => (window.katex ? window.katex.renderToString(String(s), { throwOnError: false, displayMode: !!disp }) : s);
  const PAL = ["c-lime", "c-magenta", "c-blue", "c-green", "c-orange", "c-violet", "c-teal", "c-red", "c-dblue"];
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
  function holder(p, cls) { return GL.h("div", { class: cls || "" }, p); }
  const parseEdges = (s) => s.trim().split(/\s+/).map((p) => p.split("-"));
  function mkGraph(P, E, fx, fy) {
    const nodes = {};
    for (const id in P) nodes[id] = { x: fx ? fx(P[id][0]) : P[id][0], y: fy ? fy(P[id][1]) : P[id][1] };
    return { nodes, edges: typeof E === "string" ? parseEdges(E) : E };
  }
  function gridGraph(m, n, x0, y0, dx, dy, labels) {
    const nodes = {}, edges = [];
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
      nodes[i + "," + j] = { x: x0 + (j - 1) * dx, y: y0 + (i - 1) * dy, label: labels ? labels(i, j) : "" };
      if (j < n) edges.push([i + "," + j, i + "," + (j + 1)]);
      if (i < m) edges.push([i + "," + j, i + 1 + "," + j]);
    }
    return { nodes, edges };
  }
  /** column-major sliding window path decomposition of an m×n grid (width min(m,n)). */
  function gridPathDecomp(m, n) {
    const order = [];
    if (m <= n) { for (let j = 1; j <= n; j++) for (let i = 1; i <= m; i++) order.push(i + "," + j); }
    else { for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) order.push(i + "," + j); }
    const w = Math.min(m, n);
    const bags = {}, tnodes = {}, tedges = [];
    const cnt = Math.max(1, order.length - w);
    for (let i = 0; i < cnt; i++) {
      bags["b" + i] = order.slice(i, i + w + 1);
      tnodes["b" + i] = { x: 0, y: 0 };
      if (i) tedges.push(["b" + (i - 1), "b" + i]);
    }
    return { order, w, td: { tree: { nodes: tnodes, edges: tedges }, bags } };
  }
  const popcount = (x) => { let c = 0; while (x) { x &= x - 1; c++; } return c; };
  /** exact treewidth for ≤ 16 vertices (DP over subsets, Bodlaender et al.). returns null if too big. */
  function treewidth(ids, edges) {
    const n = ids.length;
    if (n === 0) return -1;
    if (n > 16) return null;
    const idx = {}; ids.forEach((v, i) => (idx[v] = i));
    const adj = new Array(n).fill(0);
    for (const [a, b] of edges) { if (!(a in idx) || !(b in idx)) continue; adj[idx[a]] |= 1 << idx[b]; adj[idx[b]] |= 1 << idx[a]; }
    const full = (1 << n) - 1;
    const TW = new Int8Array(1 << n);
    TW[0] = -1;
    for (let S = 1; S <= full; S++) {
      let best = 127;
      for (let v = 0; v < n; v++) {
        if (!(S & (1 << v))) continue;
        const R = S & ~(1 << v);
        if (TW[R] >= best) continue;
        // Q(R, v): vertices outside R∪{v} reachable from v through R
        let done = 1 << v, inner = adj[v] & R, out = adj[v] & ~R & ~(1 << v);
        let todo = inner;
        while (todo) {
          const u = 31 - Math.clz32(todo & -todo);
          todo &= todo - 1;
          done |= 1 << u;
          const nb = adj[u] & ~done;
          const newIn = nb & R & ~inner;
          inner |= newIn; todo |= newIn;
          out |= nb & ~R & ~(1 << v);
        }
        const val = Math.max(TW[R], popcount(out));
        if (val < best) best = val;
      }
      TW[S] = best;
    }
    return TW[full];
  }
  function bfsPath(adj, from, to, blocked) {
    const prev = { [from]: null }, q = [from];
    while (q.length) {
      const u = q.shift();
      if (u === to) break;
      for (const w of adj[u]) if (!(w in prev) && !blocked.has(w)) { prev[w] = u; q.push(w); }
    }
    if (!(to in prev)) return null;
    const p = []; for (let u = to; u != null; u = prev[u]) p.push(u);
    return p.reverse();
  }
  function bfsDist(adj, sources, blocked) {
    const d = {}, q = [];
    for (const s of sources) { d[s] = 0; q.push(s); }
    while (q.length) { const u = q.shift(); for (const w of adj[u]) if (!(w in d) && !(blocked && blocked.has(w))) { d[w] = d[u] + 1; q.push(w); } }
    return d;
  }
  const setFmt = (arr) => "\\{" + [...arr].join(",") + "\\}";
  const gridLbl = (id) => "(" + id + ")";
  function arrowDefs(svg, id, colours) {
    const defs = GL.el("defs", {}, svg);
    for (const [name, col] of Object.entries(colours)) {
      const mk = GL.el("marker", { id: id + "-" + name, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
      GL.el("path", { d: "M0,0 L10,5 L0,10 z", fill: col }, mk);
    }
    svg.insertBefore(defs, svg.firstChild);
  }
  /** Replace straight edges that run (almost) through a vertex or overlap another edge by a curve. */
  function bendConflicts(H, G) {
    const P = G.nodes;
    const distSeg = (c, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1; let t = ((c.x - a.x) * dx + (c.y - a.y) * dy) / L2; t = Math.max(0, Math.min(1, t)); return Math.hypot(a.x + t * dx - c.x, a.y + t * dy - c.y); };
    for (const [a, b] of G.edges) {
      const A = P[a], B = P[b];
      let bad = Object.keys(P).some((c) => c !== a && c !== b && distSeg(P[c], A, B) < 15);
      if (!bad) for (const [c, d] of G.edges) {
        if (GL.ek(c, d) === GL.ek(a, b)) continue;
        const sh = [a, b].find((x) => x === c || x === d);
        if (!sh) continue;
        const o1 = sh === a ? b : a, o2 = sh === c ? d : c;
        const v1 = [P[o1].x - P[sh].x, P[o1].y - P[sh].y], v2 = [P[o2].x - P[sh].x, P[o2].y - P[sh].y];
        const ang = Math.abs(Math.atan2(v1[0] * v2[1] - v1[1] * v2[0], v1[0] * v2[0] + v1[1] * v2[1]));
        if (ang < 0.12 && Math.hypot(...v1) > Math.hypot(...v2)) { bad = true; break; }
      }
      if (!bad) continue;
      const ln = H.edge(a, b);
      const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, off = Math.min(45, 0.25 * L);
      const cx = (A.x + B.x) / 2 + (dy / L) * off, cy = (A.y + B.y) / 2 - (dx / L) * off;
      const path = GL.el("path", { d: `M ${A.x} ${A.y} Q ${cx} ${cy} ${B.x} ${B.y}`, class: ln.getAttribute("class") }, ln.parentNode);
      ln.replaceWith(path);
      H.edgeEls[GL.ek(a, b)] = path;
    }
  }
  let uid = 0;
  const nextId = (p) => p + "-" + ++uid;

  /* =====================================================================
     1. blocks-dfs — DFS, low mapping, colouring, blocks, block graph
     ===================================================================== */
  D["blocks-dfs"] = function (root) {
    frame(root, "DFS, low e blocks — l’algoritmo lineare (Thm 2.10)",
      "Esegui la DFS passo per passo: a destra cresce il <b>DFS tree</b> (archi neri = tree edges, grigi curvi = backedges) con il valore <b class='teal'>low</b> accanto a ogni vertice. Finita la DFS, l’algoritmo di <b>colorazione</b> dà un colore per ogni block; alla fine compaiono i blocks, i <b class='red'>cutvertex</b> e il block graph F<sub>G</sub>.");
    const P16 = { 15: [108, 168], 14: [165, 168], 16: [108, 225], 9: [222, 225], 3: [278, 168], 2: [390, 168], 1: [278, 225], 4: [390, 225], 7: [448, 225], 5: [335, 282], 8: [448, 282], 6: [335, 340], 10: [165, 282], 13: [108, 340], 11: [222, 340], 12: [165, 395] };
    const E16 = "1-2 1-3 2-3 1-4 1-5 2-4 2-5 4-5 5-6 4-7 4-8 7-8 1-9 9-10 9-14 10-14 14-15 15-16 10-11 10-12 10-13 11-12 11-13 12-13";
    const P9 = { 2: [160, 328], 3: [160, 385], 1: [218, 357], 4: [276, 328], 5: [276, 385], 6: [334, 357], 9: [392, 328], 8: [392, 385], 7: [276, 442] };
    const E9 = "1-2 1-3 2-3 1-4 1-5 4-5 4-6 5-6 5-7 6-8 6-9";
    const PRE = {
      big: () => mkGraph(P16, E16, (x) => (x - 108) * 1.12 + 36, (y) => (y - 168) * 1.12 + 40),
      small: () => mkGraph(P9, E9, (x) => (x - 160) * 1.45 + 50, (y) => (y - 328) * 2 + 50),
    };
    let presetKey = "big", G, H, svg, events = [], idx = 0, timer = null, info0, dfsInfo, rootV = "1";
    let rN = {}, rLow = {}, rTree = {}, rBack = {}, pos = {};

    const c1 = controls(root);
    span(c1, "Grafo:");
    select(c1, [["big", "slide 2.15 (16 vertici)"], ["small", "slide 2.9 (9 vertici)"]], (v) => { presetKey = v; rootV = "1"; load(true); });
    span(c1, "Radice DFS:");
    const selR = GL.h("select", {}, c1);
    selR.addEventListener("change", () => { rootV = selR.value; load(false); });
    const c2 = controls(root);
    button(c2, "⏮ reset", () => { stop(); go(0); });
    button(c2, "◀", () => { stop(); go(idx - 1); });
    button(c2, "passo ▶", () => { stop(); go(idx + 1); }, "primary");
    const bPlay = button(c2, "▶▶ play", () => (timer ? stop() : play()));
    button(c2, "fine ⏭", () => { stop(); go(events.length); });
    const phaseStat = stat(c2, "fase");
    const stepStat = stat(c2, "passo");
    const sv = holder(root);
    const info = infoBox(root);
    const fgWrap = holder(root);

    function stop() { if (timer) clearInterval(timer); timer = null; bPlay.innerHTML = "▶▶ play"; }
    function play() { bPlay.innerHTML = "❚❚ pausa"; timer = setInterval(() => { if (idx >= events.length) stop(); else go(idx + 1); }, 750); }

    function computeEvents() {
      const adj = {};
      for (const v in G.nodes) adj[v] = [];
      for (const [a, b] of G.edges) { adj[a].push(b); adj[b].push(a); }
      for (const v in adj) adj[v].sort((a, b) => +a - +b);
      const depth = {}, parent = {}, children = {}, ev = [];
      depth[rootV] = 0; parent[rootV] = null;
      for (const v in adj) children[v] = [];
      ev.push({ t: "start", v: rootV });
      (function dfs(v) {
        for (const w of adj[v]) {
          if (!(w in depth)) {
            depth[w] = depth[v] + 1; parent[w] = v; children[v].push(w);
            ev.push({ t: "tree", v, w });
            dfs(w);
            ev.push({ t: "ret", x: w, v });
          } else if (w !== parent[v] && depth[w] < depth[v]) ev.push({ t: "back", v, w });
        }
      })(rootV);
      const q = [rootV];
      while (q.length) {
        const w = q.shift();
        for (const x of children[w]) { ev.push({ t: "col", v: parent[w], w, x }); q.push(x); }
      }
      ev.push({ t: "blocks" });
      return { ev, depth, parent, children };
    }

    let meta;
    function load(resetRoot) {
      stop();
      G = PRE[presetKey]();
      if (resetRoot) {
        selR.innerHTML = "";
        Object.keys(G.nodes).sort((a, b) => a - b).forEach((v) => GL.h("option", { value: v, text: v }, selR));
      }
      selR.value = rootV;
      meta = computeEvents();
      events = meta.ev;
      sv.innerHTML = "";
      svg = GL.svg(sv, 760, 330);
      GL.el("line", { x1: 452, y1: 10, x2: 452, y2: 320, stroke: "var(--line)", "stroke-dasharray": "4 4" }, svg.layers.hull);
      GL.el("text", { x: 20, y: 18, class: "gl-label", "text-anchor": "start", style: "text-anchor:start;fill:var(--blue);font-weight:600", text: "Grafo G" }, svg.layers.top);
      GL.el("text", { x: 470, y: 18, class: "gl-label", style: "text-anchor:start;fill:var(--blue);font-weight:600", text: "DFS tree T  (accanto: low)" }, svg.layers.top);
      H = GL.drawGraph(svg, G, { r: 12 });
      // right: tree
      const tadj = {};
      for (const v in G.nodes) tadj[v] = [];
      for (const v in meta.parent) if (meta.parent[v] != null) { tadj[v].push(meta.parent[v]); tadj[meta.parent[v]].push(v); }
      pos = GL.treeLayout(tadj, rootV, { x: 500, y: 45, w: 230, h: 265 });
      rN = {}; rLow = {}; rTree = {}; rBack = {};
      for (const v in meta.parent) if (meta.parent[v] != null) {
        const p = pos[meta.parent[v]], c = pos[v];
        rTree[v] = GL.el("line", { x1: p.x, y1: p.y, x2: c.x, y2: c.y, class: "gl-edge" }, svg.layers.edge);
      }
      for (const e of events) if (e.t === "back") {
        const a = pos[e.v], b = pos[e.w];
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
        const off = 18 + 0.12 * L;
        const cx = mx + (-dy / L) * off * (a.x <= b.x ? 1 : -1) - (dx === 0 ? off : 0), cy = my + (dx / L) * off;
        rBack[e.v + "|" + e.w] = GL.el("path", { d: `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`, class: "gl-edge bk" }, svg.layers.edge);
      }
      for (const v in pos) {
        const g = GL.el("g", { class: "gl-node", transform: `translate(${pos[v].x},${pos[v].y})` }, svg.layers.node);
        GL.el("circle", { r: 12 }, g); GL.el("text", { text: v }, g);
        rN[v] = g;
        rLow[v] = GL.el("text", { x: pos[v].x - 19, y: pos[v].y - 14, class: "dfs-low", text: "" }, svg.layers.top);
      }
      fgWrap.innerHTML = "";
      go(0);
    }

    const minD = (a, b) => (meta.depth[a] <= meta.depth[b] ? a : b);
    function replay(k) {
      const st = { visited: new Set(), cur: null, tree: new Set(), back: new Set(), low: {}, colour: {}, next: 0, cut: new Set(), msg: "", phase: "DFS", changed: null, blocks: null, hl: [] };
      for (let i = 0; i < k; i++) apply(events[i], st, i === k - 1);
      return st;
    }
    function apply(e, st, last) {
      st.changed = null; st.hl = [];
      const L = (v) => K("\\mathrm{low}(" + v + ")");
      if (e.t === "start") {
        st.visited.add(e.v); st.low[e.v] = e.v; st.cur = e.v; st.changed = e.v;
        st.msg = `Inizio la DFS dalla radice <b>${e.v}</b>. Regola (1): ${K("\\mathrm{low}[" + e.v + "]\\leftarrow " + e.v)}.`;
      } else if (e.t === "tree") {
        st.visited.add(e.w); st.tree.add(e.w); st.low[e.w] = e.w; st.cur = e.w; st.changed = e.w;
        st.msg = `Tree edge ${K("(" + e.v + "," + e.w + ")")}: scopro <b>${e.w}</b>, figlio di ${e.v}. Regola (1): ${K("\\mathrm{low}[" + e.w + "]\\leftarrow " + e.w)}.`;
      } else if (e.t === "back") {
        st.back.add(e.v + "|" + e.w); st.cur = e.v;
        const old = st.low[e.v]; st.low[e.v] = minD(old, e.w); st.changed = e.v;
        st.msg = `<b>Backedge</b> ${K("(" + e.v + "," + e.w + ")")}: ${e.w} è un antenato di ${e.v}. Regola (2): ${K("\\mathrm{low}[" + e.v + "]\\leftarrow\\min_{\\trianglelefteq_T}\\{" + old + "," + e.w + "\\} = " + st.low[e.v])}.`;
      } else if (e.t === "ret") {
        st.cur = e.v;
        const old = st.low[e.v]; st.low[e.v] = minD(old, st.low[e.x]); st.changed = e.v;
        st.msg = `La DFS ritorna da ${e.x} a ${e.v}. Regola (3): ${K("\\mathrm{low}[" + e.v + "]\\leftarrow\\min\\{" + old + ",\\mathrm{low}[" + e.x + "]\\} = " + st.low[e.v])}.`;
        if (meta.depth[st.low[e.x]] >= meta.depth[e.v]) {
          const isRoot = e.v === rootV;
          const cut = !isRoot || meta.children[rootV].length >= 2;
          if (cut) st.cut.add(e.v);
          st.msg += `<br><b class="red">Lemma 2.12:</b> ${K(e.v + "\\trianglelefteq_T \\mathrm{low}(" + e.x + ")=" + st.low[e.x])}: nessun backedge dal sottoalbero di ${e.x} sale sopra ${e.v} ⇒ ${e.v} separa il sottoalbero di ${e.x} dal resto` +
            (cut ? ` ⇒ <b class="red">${e.v} è un cutvertex</b>.` : ` (ma ${e.v} è la radice con un solo figlio: il “resto” è vuoto, non è un cutvertex).`);
        }
      } else if (e.t === "col") {
        st.phase = "colorazione"; st.cur = null;
        if (e.v == null) {
          st.colour[e.x] = st.next++;
          st.msg = `Colorazione: l’arco ${K("(" + e.w + "," + e.x + ")")} è incidente alla radice ⇒ riceve un <b>colore nuovo</b>.`;
        } else {
          const keep = meta.depth[st.low[e.x]] <= meta.depth[e.v];
          if (keep) st.colour[e.x] = st.colour[e.w]; else st.colour[e.x] = st.next++;
          st.msg = `Arco ${K("(" + e.w + "," + e.x + ")")}, arco padre ${K("(" + e.v + "," + e.w + ")")}: ${K("\\mathrm{low}(" + e.x + ")=" + st.low[e.x])} ` +
            (keep ? `${K("\\trianglelefteq_T " + e.v)} ⇒ <b>stesso colore</b> (Cor. 2.14: stesso block).` : `${K("\\not\\trianglelefteq_T " + e.v)} ⇒ <b>colore nuovo</b> (${e.w} separa: nuovo block).`);
        }
        st.hl = [e.w, e.x];
      } else if (e.t === "blocks") {
        st.phase = "blocks";
        const bl = {};
        for (const x in st.colour) { const c = st.colour[x]; (bl[c] = bl[c] || new Set()).add(x).add(meta.parent[x]); }
        st.blocks = Object.entries(bl).map(([c, s]) => ({ c: +c, vs: [...s].sort((a, b) => a - b) }));
        const cnt = {};
        st.blocks.forEach((b) => b.vs.forEach((v) => (cnt[v] = (cnt[v] || 0) + 1)));
        st.cut = new Set(Object.keys(cnt).filter((v) => cnt[v] >= 2));
        st.msg = `<b>Lemma 2.15:</b> gli insiemi ${K("V(c)")} (vertici incidenti ad archi di colore c) sono esattamente i <b>blocks</b>: ` +
          st.blocks.map((b) => `<span class="${PAL[b.c % PAL.length].replace("c-", "")}">${K(setFmt(b.vs))}</span>`).join(", ") +
          `. I <b class="red">cutvertex</b> (in rosso) sono i vertici in più blocks: ${K(setFmt([...st.cut].sort((a, b) => a - b)))}. Tutto in tempo ${K("O(n+m)")}.`;
      }
    }

    function go(k) {
      idx = Math.max(0, Math.min(events.length, k));
      const st = replay(idx);
      stepStat.textContent = idx + "/" + events.length;
      phaseStat.textContent = idx === 0 ? "—" : st.phase;
      H.reset(); GL.clearHulls(svg);
      const colOf = (x) => (st.colour[x] != null ? PAL[st.colour[x] % PAL.length] : null);
      for (const v in G.nodes) {
        let cls = st.visited.has(v) ? "c-dblue" : "";
        if (st.phase === "blocks") cls = st.cut.has(v) ? "on c-red" : "";
        if (v === st.cur) cls = "on c-red";
        if (st.hl.includes(v)) cls = "on c-orange";
        H.nodeClass(v, cls);
        rN[v].style.display = st.visited.has(v) ? "" : "none";
        rN[v].setAttribute("class", "gl-node " + cls);
        rLow[v].textContent = st.low[v] != null ? st.low[v] : "";
        rLow[v].setAttribute("class", "dfs-low" + (st.changed === v ? " changed" : ""));
      }
      for (const x in rTree) {
        const on = st.tree.has(x);
        rTree[x].style.display = on ? "" : "none";
        const c = colOf(x) || "";
        rTree[x].setAttribute("class", "gl-edge " + c);
        if (on) H.edgeClass(x, meta.parent[x], c || "c-dblue");
      }
      for (const key in rBack) {
        const [v, w] = key.split("|");
        const on = st.back.has(key);
        rBack[key].style.display = on ? "" : "none";
        const c = colOf(v) || "";
        rBack[key].setAttribute("class", "gl-edge bk " + c);
        if (on) H.edgeClass(v, w, "bk " + c);
      }
      if (st.phase === "blocks") {
        st.blocks.forEach((b) => GL.hull(svg, G, b.vs, PAL[b.c % PAL.length] + " filled", b.vs.length <= 2 ? 15 : 19));
        drawFG(st);
      } else fgWrap.innerHTML = "";
      info.innerHTML = idx === 0 ? "Premi <b>passo ▶</b> per iniziare. Ordine dei vicini: crescente." : st.msg;
    }

    function drawFG(st) {
      fgWrap.innerHTML = "";
      const head = GL.h("div", { class: "demo-help", html: "<b>Block graph F<sub>G</sub></b> (Def. 2.6): un nodo <span class='red'>s<sub>v</sub></span> per ogni cutvertex, un nodo <span class='sky'>t<sub>B</sub></span> per ogni block (nel suo colore), archi s<sub>v</sub>t<sub>B</sub> se v ∈ B. È una foresta (Thm 2.7) ⇒ dà una tree decomposition di adhesion ≤ 1 (Thm 2.8). Passa sopra un nodo." }, fgWrap);
      head.style.marginTop = "8px";
      const s = GL.svg(fgWrap, 760, 150);
      const ids = [], edges = [];
      st.blocks.forEach((b, i) => { ids.push("B" + i); b.vs.forEach((v) => { if (st.cut.has(v)) edges.push(["B" + i, "S" + v]); }); });
      st.cut.forEach((v) => ids.push("S" + v));
      const adj = GL.adj(ids, edges);
      const comps = GL.components(adj);
      let x0 = 20;
      const total = ids.length;
      const P = {};
      for (const comp of comps) {
        const w = Math.max(40, (720 * comp.length) / total);
        // farthest node from comp[0] for a nice root
        const d = bfsDist(adj, [comp[0]]);
        let r = comp[0]; for (const v of comp) if (d[v] > d[r]) r = v;
        const lay = GL.treeLayout(adj, r, { x: 0, y: 0, w: 110, h: w - 30 });
        for (const v of comp) P[v] = { x: x0 + 15 + lay[v].y, y: 20 + lay[v].x };
        x0 += w;
      }
      for (const [a, b] of edges) GL.el("line", { x1: P[a].x, y1: P[a].y, x2: P[b].x, y2: P[b].y, class: "gl-edge" }, s.layers.edge);
      const hullEls = {};
      st.blocks.forEach((b, i) => {
        const g = GL.el("g", { class: "gl-node on " + PAL[b.c % PAL.length], transform: `translate(${P["B" + i].x},${P["B" + i].y})` }, s.layers.node);
        GL.el("circle", { r: 13 }, g); GL.el("text", { text: "t" + String.fromCharCode(97 + i) }, g);
        GL.tip(g, () => "Block t<sub>" + String.fromCharCode(97 + i) + "</sub> = " + K(setFmt(b.vs)));
        g.addEventListener("mouseenter", () => { hullEls.h = GL.hull(svg, G, b.vs, "c-red", 24); });
        g.addEventListener("mouseleave", () => { if (hullEls.h) hullEls.h.remove(); });
      });
      st.cut.forEach((v) => {
        const g = GL.el("g", { class: "gl-node on c-red", transform: `translate(${P["S" + v].x},${P["S" + v].y})` }, s.layers.node);
        GL.el("circle", { r: 13 }, g); GL.el("text", { text: "s" + v }, g);
        GL.tip(g, "Cutvertex " + v);
      });
    }
    load(true);
  };

  /* =====================================================================
     2. minors — interactive minor maker with branch sets
     ===================================================================== */
  D["minors"] = function (root) {
    frame(root, "Minor maker — contrai, cancella e guarda i branch set",
      "Clicca un arco del minore H (a destra) per <b>contrarlo</b>; con <kbd>Shift</kbd>+click (o in modalità “cancella arco”) lo elimini; in modalità “cancella vertice” clicca un vertice. A sinistra vedi il <b>minor model</b> di H in G (Lemma 3.3): ogni vertice di H è un <b>branch set</b> connesso (colorato) di G.");
    const PRE = {
      grid3: { name: "griglia 3×3", goal: "Obiettivo: ottieni <b>K₄</b>. (tw = 3, h = 4)", make: () => numberedGrid(3, 3) },
      grid4: { name: "griglia 4×4", goal: "Obiettivo: <b>K₄</b> sì… ma <b>K₅</b>? Mai: la griglia è planare (e i minori di grafi planari sono planari).", make: () => numberedGrid(4, 4) },
      petersen: { name: "Petersen", goal: "Obiettivo: ottieni <b>K₅</b> contraendo i 5 “raggi” (h(Petersen) = 5, tw = 4).", make: petersen },
      k33: { name: "K₃,₃", goal: "Obiettivo: <b>K₄</b> (tw(K₃,₃) = 3).", make: () => mkGraph({ 1: [90, 60], 2: [90, 160], 3: [90, 260], 4: [280, 60], 5: [280, 160], 6: [280, 260] }, "1-4 1-5 1-6 2-4 2-5 2-6 3-4 3-5 3-6") },
    };
    function numberedGrid(m, n) {
      const nodes = {}, edges = [], dx = 280 / (n - 1), dy = 240 / (m - 1);
      for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
        const id = String(i * n + j + 1);
        nodes[id] = { x: 45 + j * dx, y: 40 + i * dy };
        if (j < n - 1) edges.push([id, String(i * n + j + 2)]);
        if (i < m - 1) edges.push([id, String((i + 1) * n + j + 1)]);
      }
      return { nodes, edges };
    }
    function petersen() {
      const nodes = {}, edges = [];
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (2 * Math.PI * i) / 5;
        nodes[String(i + 1)] = { x: 185 + 130 * Math.cos(a), y: 160 + 130 * Math.sin(a) };
        nodes[String(i + 6)] = { x: 185 + 62 * Math.cos(a), y: 160 + 62 * Math.sin(a) };
        edges.push([String(i + 1), String(((i + 1) % 5) + 1)], [String(i + 1), String(i + 6)], [String(i + 6), String(((i + 2) % 5) + 6)]);
      }
      return { nodes, edges };
    }
    let key = "grid3", G0, cur, hist = [], mode = "contract", tw0 = null;
    const c1 = controls(root);
    span(c1, "Grafo G:");
    select(c1, Object.entries(PRE).map(([k, p]) => [k, p.name]), (v) => { key = v; load(); });
    const modes = {};
    [["contract", "contrai arco"], ["delE", "cancella arco"], ["delV", "cancella vertice"]].forEach(([m, l]) => {
      modes[m] = button(c1, l, () => { mode = m; Object.values(modes).forEach((b) => b.classList.remove("active")); modes[m].classList.add("active"); });
    });
    modes.contract.classList.add("active");
    button(c1, "↶ annulla", () => { if (hist.length) { cur = hist.pop(); render(); } });
    button(c1, "reset", () => load());
    const goal = GL.h("div", { class: "demo-help" }, root);
    const row = GL.h("div", { class: "demo-row" }, root);
    const colL = GL.h("div", { class: "col" }, row), colR = GL.h("div", { class: "col" }, row);
    GL.h("div", { class: "demo-help", html: "<b>G</b> con il minor model di H" }, colL);
    GL.h("div", { class: "demo-help", html: "<b>H</b> (minore attuale) — clicca gli archi" }, colR);
    const hL = holder(colL), hR = holder(colR);
    const c2 = controls(root);
    const sN = stat(c2, "|V(H)|"), sM = stat(c2, "|E(H)|"), sTw = stat(c2, "tw(H)"), sTw0 = stat(c2, "tw(G)");
    const info = infoBox(root);

    function load() {
      G0 = PRE[key].make();
      goal.innerHTML = PRE[key].goal;
      const ids = Object.keys(G0.nodes);
      cur = { verts: {}, edges: new Set(G0.edges.map(([a, b]) => GL.ek(a, b))) };
      ids.forEach((v, i) => (cur.verts[v] = { set: [v], col: i }));
      hist = [];
      tw0 = treewidth(ids, G0.edges);
      render();
    }
    const clone = (c) => ({ verts: Object.fromEntries(Object.entries(c.verts).map(([k, v]) => [k, { set: [...v.set], col: v.col }])), edges: new Set(c.edges) });
    function contract(u, w) {
      hist.push(clone(cur));
      const U = cur.verts[u], W = cur.verts[w];
      U.set.push(...W.set);
      for (const k of [...cur.edges]) {
        const [a, b] = k.split("|");
        if (a === w || b === w) {
          cur.edges.delete(k);
          const o = a === w ? b : a;
          if (o !== u) cur.edges.add(GL.ek(u, o));
        }
      }
      delete cur.verts[w];
      info.innerHTML = `Contratto l’arco ${K(u + w)}: il branch set di ${u} ora è ${K(setFmt(U.set.sort((a, b) => a - b)))} — resta <b>connesso</b> in G.`;
      render(true);
    }
    function delEdge(a, b) { hist.push(clone(cur)); cur.edges.delete(GL.ek(a, b)); info.innerHTML = `Cancellato l’arco ${K(a + b)}.`; render(true); }
    function delVert(v) {
      hist.push(clone(cur));
      for (const k of [...cur.edges]) { const [a, b] = k.split("|"); if (a === v || b === v) cur.edges.delete(k); }
      delete cur.verts[v];
      info.innerHTML = `Cancellato il vertice ${v} (e il suo branch set sparisce dal modello).`;
      render(true);
    }
    function render(keepInfo) {
      const ids = Object.keys(cur.verts);
      const edges = [...cur.edges].map((k) => k.split("|"));
      // left
      hL.innerHTML = "";
      const sL = GL.svg(hL, 370, 320);
      const HL = GL.drawGraph(sL, G0, { r: 10, labels: true });
      const owner = {};
      ids.forEach((v) => cur.verts[v].set.forEach((o) => (owner[o] = v)));
      for (const o in G0.nodes) HL.nodeClass(o, owner[o] ? PAL[cur.verts[owner[o]].col % PAL.length] : "dim");
      const used = new Set();
      for (const [a, b] of edges) {
        const A = cur.verts[a].set, B = cur.verts[b].set;
        const e = G0.edges.find(([x, y]) => (A.includes(x) && B.includes(y)) || (A.includes(y) && B.includes(x)));
        if (e) used.add(GL.ek(e[0], e[1]));
      }
      for (const [x, y] of G0.edges) {
        const ox = owner[x], oy = owner[y];
        if (ox && ox === oy) HL.edgeClass(x, y, PAL[cur.verts[ox].col % PAL.length]);
        else if (used.has(GL.ek(x, y))) HL.edgeClass(x, y, "");
        else HL.edgeClass(x, y, "dim");
      }
      ids.forEach((v) => { if (cur.verts[v].set.length > 1) GL.hull(sL, G0, cur.verts[v].set, PAL[cur.verts[v].col % PAL.length] + " filled", 16); });
      // right
      hR.innerHTML = "";
      const sR = GL.svg(hR, 370, 320);
      const Hg = { nodes: {}, edges };
      ids.forEach((v) => {
        const S = cur.verts[v].set;
        Hg.nodes[v] = { x: S.reduce((s, o) => s + G0.nodes[o].x, 0) / S.length, y: S.reduce((s, o) => s + G0.nodes[o].y, 0) / S.length };
      });
      const HR = GL.drawGraph(sR, Hg, {
        r: 13,
        onEdge: (a, b, e) => { if (e.shiftKey || mode === "delE") delEdge(a, b); else if (mode === "contract") contract(a, b); else info.innerHTML = "In modalità “cancella vertice” clicca un vertice."; },
        onNode: (v) => { if (mode === "delV") delVert(v); },
      });
      ids.forEach((v) => {
        HR.nodeClass(v, "on " + PAL[cur.verts[v].col % PAL.length]);
        GL.tip(HR.nodeEls[v], () => "branch set " + K("B_{" + v + "}=" + setFmt(cur.verts[v].set)));
      });
      for (const k in HR.edgeEls) GL.tip(HR.edgeEls[k].hit, mode === "contract" ? "click: contrai · Shift+click: cancella" : "click: cancella");
      // stats
      const n = ids.length, m = edges.length;
      sN.textContent = n; sM.textContent = m;
      const tw = treewidth(ids, edges);
      sTw.textContent = tw == null ? "?" : tw; sTw0.textContent = tw0;
      const complete = n >= 2 && m === (n * (n - 1)) / 2;
      let msg = keepInfo ? info.innerHTML + "<br>" : "";
      if (complete) msg += `<b class="ok">H ≅ K<sub>${n}</sub>!</b> Quindi ${K("K_{" + n + "}")} è un minore di G ⇒ ${K("h(G)\\ge " + n)} e, per la monotonia (Lemma 3.5), ${K("\\mathrm{tw}(G)\\ge\\mathrm{tw}(K_{" + n + "})=" + (n - 1))}.`;
      else msg += `${K("\\mathrm{tw}(H)=" + tw + "\\le " + tw0 + "=\\mathrm{tw}(G)")} — la tree width non cresce mai prendendo minori (Lemma 3.5).`;
      info.innerHTML = msg;
    }
    load();
  };

  /* =====================================================================
     3. series-parallel — build (G,s,t) and its width-2 tree decomposition
     ===================================================================== */
  D["series-parallel"] = function (root) {
    frame(root, "Grafi series-parallel e la loro tree decomposition (Lemma 3.6)",
      "Crea pezzi con <b>＋ arco base</b>, selezionane due (click: il primo diventa <span class='green'>A</span>, il secondo <span class='red'>B</span>) e combinali in <b>serie</b> (t<sub>A</sub> = s<sub>B</sub>) o in <b>parallelo</b> (s<sub>A</sub> = s<sub>B</sub>, t<sub>A</sub> = t<sub>B</sub>). A destra la tree decomposition costruita per induzione: c’è sempre una bag che contiene <b>s</b> e <b>t</b>. Passa sopra una bag.");
    let pieces = [], sel = [], shown = null, cnt = 0, small = true, anim = null;
    const c1 = controls(root);
    button(c1, "＋ arco base", () => { addPiece({ t: "e" }, "e"); });
    const bS = button(c1, "serie A∘B", () => combine("s"), "primary");
    const bP = button(c1, "parallelo A∥B", () => combine("p"), "primary");
    button(c1, "▶ esempio delle slide", () => example());
    button(c1, "reset", () => reset());
    const lab = GL.h("label", { html: " <input type='checkbox' checked> rendi small (Lemma 1.8)" }, c1);
    lab.querySelector("input").addEventListener("change", (e) => { small = e.target.checked; draw(); });
    const chips = GL.h("div", { class: "demo-controls sp-chips" }, root);
    const row = GL.h("div", { class: "demo-row" }, root);
    const colL = GL.h("div", { class: "col" }, row), colR = GL.h("div", { class: "col" }, row);
    const hL = holder(colL), hR = holder(colR);
    const c2 = controls(root);
    const sN = stat(c2, "|V|"), sM = stat(c2, "|E|"), sW = stat(c2, "width"), sV = stat(c2, "TD valida");
    const info = infoBox(root);

    function size(e) {
      if (e.t === "e") return { w: 1, h: 1 };
      const a = size(e.a), b = size(e.b);
      return e.t === "s" ? { w: a.w + b.w, h: Math.max(a.h, b.h) } : { w: Math.max(a.w, b.w), h: a.h + b.h };
    }
    function realize(expr) {
      let next = 1, bid = 0;
      const nodes = { s: { x: 25, y: 160, label: "s" }, t: { x: 345, y: 160, label: "t" } };
      const edges = new Set(), bags = {}, tedges = [];
      function rec(e, s, t, x0, x1, y0, y1) {
        const b = "b" + bid++;
        if (e.t === "e") { edges.add(GL.ek(s, t)); bags[b] = [s, t]; return b; }
        const A = size(e.a), B = size(e.b);
        if (e.t === "s") {
          const m = String(next++);
          const xm = x0 + ((x1 - x0) * A.w) / (A.w + B.w);
          nodes[m] = { x: xm, y: (y0 + y1) / 2 };
          bags[b] = [s, m, t];
          const c1 = rec(e.a, s, m, x0, xm, y0, y1), c2 = rec(e.b, m, t, xm, x1, y0, y1);
          tedges.push([b, c1], [b, c2]);
          return b;
        }
        const ym = y0 + ((y1 - y0) * A.h) / (A.h + B.h);
        bags[b] = [s, t];
        const c1 = rec(e.a, s, t, x0, x1, y0, ym), c2 = rec(e.b, s, t, x0, x1, ym, y1);
        tedges.push([b, c1], [b, c2]);
        return b;
      }
      const r = rec(expr, "s", "t", 25, 345, 20, 300);
      return { G: { nodes, edges: [...edges].map((k) => k.split("|")) }, bags, tedges, root: r };
    }
    function makeSmall(bags, tedges, root) {
      bags = { ...bags }; tedges = tedges.map((e) => [...e]);
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < tedges.length; i++) {
          const [a, b] = tedges[i];
          const A = bags[a], B = bags[b];
          let keep = null, drop = null;
          if (A.every((x) => B.includes(x))) { keep = b; drop = a; } else if (B.every((x) => A.includes(x))) { keep = a; drop = b; }
          if (!keep) continue;
          tedges.splice(i, 1);
          tedges = tedges.map(([x, y]) => [x === drop ? keep : x, y === drop ? keep : y]);
          delete bags[drop];
          if (root === drop) root = keep;
          changed = true;
          break;
        }
      }
      return { bags, tedges, root };
    }
    function addPiece(expr, how) {
      const name = "G" + ++cnt;
      pieces.push({ name, expr, how });
      shown = pieces[pieces.length - 1];
      sel = [];
      renderChips(); draw();
    }
    function combine(t) {
      if (sel.length !== 2) { info.innerHTML = "Seleziona prima <b>due</b> pezzi (A e B)."; return; }
      const [A, B] = sel;
      addPiece({ t, a: A.expr, b: B.expr }, (t === "s" ? "serie(" : "parallelo(") + A.name + "," + B.name + ")");
      info.innerHTML = t === "s"
        ? `Serie: identifico ${K("t_A=s_B")}. Nella TD aggiungo una bag ${K("\\{s,m,t\\}")} collegata alle bag-radice di A (che contiene ${K("s,m")}) e di B (che contiene ${K("m,t")}). Width ≤ 2.`
        : `Parallelo: identifico ${K("s_A=s_B,\\ t_A=t_B")}. Nella TD aggiungo una bag ${K("\\{s,t\\}")} collegata alle bag-radice di A e di B, che contengono entrambe ${K("s,t")}.`;
    }
    function renderChips() {
      chips.innerHTML = "";
      span(chips, "<b>Pezzi:</b>");
      pieces.forEach((p) => {
        const r = realize(p.expr);
        const i = sel.indexOf(p);
        const b = button(chips, `${p.name} <span class="muted">(${Object.keys(r.G.nodes).length}v, ${r.G.edges.length}e)</span>` + (i === 0 ? " <b class='green'>A</b>" : i === 1 ? " <b class='red'>B</b>" : ""), () => {
          const j = sel.indexOf(p);
          if (j >= 0) sel.splice(j, 1); else { if (sel.length === 2) sel.shift(); sel.push(p); }
          shown = p; renderChips(); draw();
        }, shown === p ? "active" : "");
        b.title = p.how;
      });
    }
    function draw() {
      hL.innerHTML = ""; hR.innerHTML = "";
      if (!shown) { sN.textContent = sM.textContent = sW.textContent = sV.textContent = "–"; return; }
      const R = realize(shown.expr);
      let { bags, tedges, root: rt } = R;
      if (small) ({ bags, tedges, root: rt } = makeSmall(bags, tedges, rt));
      const sL = GL.svg(hL, 370, 320);
      const H = GL.drawGraph(sL, R.G, { r: 12 });
      bendConflicts(H, R.G);
      H.nodeClass("s", "on c-green"); H.nodeClass("t", "on c-red");
      const tids = Object.keys(bags);
      const tadj = GL.adj(tids, tedges);
      const pos = GL.treeLayout(tadj, rt, { x: 40, y: 25, w: 310, h: 270 });
      const td = { tree: { nodes: pos, edges: tedges }, bags };
      const sR = GL.svg(hR, 390, 320);
      const T = GL.drawTD(sR, td, {
        bagTip: (t) => "bag " + K(setFmt(bags[t])),
      });
      for (const t in T.bagEls) {
        T.bagEls[t].addEventListener("mouseenter", () => { T.bagClass(t, "on c-orange"); bags[t].forEach((v) => H.nodeClass(v, "on c-orange")); });
        T.bagEls[t].addEventListener("mouseleave", () => { T.bagClass(t, ""); H.reset(); H.nodeClass("s", "on c-green"); H.nodeClass("t", "on c-red"); });
      }
      T.bagClass(rt, "c-red");
      const chk = GL.checkTD(R.G, td);
      sN.textContent = Object.keys(R.G.nodes).length; sM.textContent = R.G.edges.length; sW.textContent = chk.width;
      sV.innerHTML = chk.ok ? "<span class='ok'>✓</span>" : "<span class='bad'>✗</span>";
    }
    function reset() { if (anim) clearTimeout(anim); pieces = []; sel = []; shown = null; cnt = 0; renderChips(); draw(); info.innerHTML = "Inizia con <b>＋ arco base</b>: il caso base è un singolo arco st, con la TD di una sola bag {s,t}."; }
    function example() {
      reset();
      const e = { t: "e" };
      const A = { t: "s", a: e, b: e }, B = { t: "s", a: e, b: e }, C = { t: "p", a: A, b: B }, Dd = { t: "p", a: C, b: e };
      const F = { t: "s", a: Dd, b: e }, G2 = { t: "s", a: e, b: e }, G3 = { t: "s", a: G2, b: e }, Fin = { t: "p", a: F, b: G3 };
      const steps = [[A, "serie(e,e)"], [B, "serie(e,e)"], [C, "parallelo(G1,G2)"], [Dd, "parallelo(G3,e)"], [F, "serie(G4,e)"], [G2, "serie(e,e)"], [G3, "serie(G6,e)"], [Fin, "parallelo(G5,G7)"]];
      let i = 0;
      const tick = () => {
        if (i >= steps.length) { info.innerHTML = "Fatto: 8 operazioni (serie, serie, parallelo, parallelo, serie, serie, serie, parallelo). La TD ha width ≤ 2 ad ogni passo ⇒ <b>tw ≤ 2</b>."; return; }
        addPiece(steps[i][0], steps[i][1]);
        info.innerHTML = `Passo ${i + 1}/8: <b>${steps[i][1]}</b>`;
        i++; anim = setTimeout(tick, 1000);
      };
      tick();
    }
    reset();
  };

  /* =====================================================================
     4. grid-td — sliding-window path decomposition of the m×n grid
     ===================================================================== */
  D["grid-td"] = function (root) {
    frame(root, "La griglia m×n ha tree width ≤ min(m, n)",
      "Una <b>finestra scorrevole</b> di min(m,n)+1 vertici consecutivi (colonna per colonna) forma una path decomposition: ogni arco verticale unisce vertici consecutivi, ogni arco orizzontale vertici a distanza m ⇒ sta in qualche finestra. Muovi lo slider: la <b class='red'>bag corrente</b> è anche la posizione di min(m,n)+1 <b class='blue'>poliziotti</b> che spazzano la griglia.");
    let m = 4, n = 5, i = 0, timer = null, PD, G, H, svg, dots = [];
    const c1 = controls(root);
    span(c1, "righe m");
    const rm = GL.h("input", { type: "range", min: 2, max: 7, value: m }, c1);
    const lm = span(c1, m);
    span(c1, "colonne n");
    const rn = GL.h("input", { type: "range", min: 2, max: 7, value: n }, c1);
    const ln = span(c1, n);
    rm.addEventListener("input", () => { m = +rm.value; lm.textContent = m; build(); });
    rn.addEventListener("input", () => { n = +rn.value; ln.textContent = n; build(); });
    const c2 = controls(root);
    button(c2, "◀", () => setI(i - 1));
    const bPlay = button(c2, "▶ play", () => (timer ? stop() : play()), "primary");
    button(c2, "▶", () => setI(i + 1));
    span(c2, "bag");
    const rp = GL.h("input", { type: "range", min: 0, max: 1, value: 0, style: "flex:1;min-width:160px" }, c2);
    rp.addEventListener("input", () => { stop(); setI(+rp.value); });
    const sW = stat(c2, "width"), sB = stat(c2, "#bag");
    const sv = holder(root);
    const info = infoBox(root);
    function stop() { if (timer) clearInterval(timer); timer = null; bPlay.innerHTML = "▶ play"; }
    function play() { if (i >= dots.length - 1) setI(0); bPlay.innerHTML = "❚❚ pausa"; timer = setInterval(() => { if (i >= dots.length - 1) stop(); else setI(i + 1); }, 500); }
    function build() {
      stop();
      const dx = Math.min(80, 460 / Math.max(1, n - 1)), dy = Math.min(72, 250 / Math.max(1, m - 1));
      G = gridGraph(m, n, 40, 40, dx, dy);
      PD = gridPathDecomp(m, n);
      sv.innerHTML = "";
      svg = GL.svg(sv, 760, 360);
      H = GL.drawGraph(svg, G, { r: 11, labels: false });
      for (const id in G.nodes) GL.tip(H.nodeEls[id], "(" + id + ")");
      // path strip at bottom
      const cnt = PD.order.length - PD.w;
      dots = [];
      const x0 = 30, x1 = 730, y = 335;
      GL.el("line", { x1: x0, y1: y, x2: x0 + (cnt > 1 ? x1 - x0 : 0), y2: y, class: "gl-tree-edge" }, svg.layers.edge);
      GL.el("text", { x: x0, y: y - 18, class: "gl-label", style: "text-anchor:start;fill:var(--muted)", text: "path decomposition: " + cnt + " bag" }, svg.layers.top);
      for (let k = 0; k < cnt; k++) {
        const x = cnt > 1 ? x0 + ((x1 - x0) * k) / (cnt - 1) : x0;
        const r = GL.el("rect", { x: x - 6, y: y - 6, width: 12, height: 12, class: "gd-dot" }, svg.layers.node);
        r.addEventListener("click", () => { stop(); setI(k); });
        dots.push(r);
      }
      // current bag box on the right
      svg.bagBox = GL.el("g", {}, svg.layers.top);
      rp.max = cnt - 1;
      sW.textContent = PD.w; sB.textContent = cnt;
      setI(0);
    }
    function setI(k) {
      i = Math.max(0, Math.min(dots.length - 1, k));
      rp.value = i;
      const bag = new Set(PD.order.slice(i, i + PD.w + 1));
      const pos = {}; PD.order.forEach((v, j) => (pos[v] = j));
      H.reset();
      for (const v in G.nodes) {
        if (bag.has(v)) H.nodeClass(v, "cop");
        else if (pos[v] < i) H.nodeClass(v, "c-green");
        else H.nodeClass(v, "esc");
      }
      for (const [a, b] of G.edges) if (bag.has(a) && bag.has(b)) H.edgeClass(a, b, "c-red");
      dots.forEach((d, j) => d.setAttribute("class", "gd-dot" + (j === i ? " cur" : j < i ? " past" : "")));
      // bag listing
      const bb = svg.bagBox; bb.innerHTML = "";
      const lines = [...bag].map((v) => "(" + v + ")");
      GL.el("text", { x: 600, y: 40, class: "gl-label", style: "fill:var(--red);font-weight:700", text: "bag β(t" + (i + 1) + ")" }, bb);
      lines.forEach((t, j) => GL.el("text", { x: 600, y: 64 + j * 20, class: "gl-label", text: t }, bb));
      const rect = GL.el("rect", { x: 555, y: 50, width: 90, height: lines.length * 20 + 6, rx: 4, fill: "none", stroke: "var(--red)", "stroke-width": 2 }, bb);
      bb.insertBefore(rect, bb.firstChild);
      const nxt = PD.order[i + PD.w + 1], out = PD.order[i];
      info.innerHTML = `Bag ${i + 1}/${dots.length}: ${K("|\\beta(t)| = " + (PD.w + 1) + " = \\min(m,n)+1")} ⇒ ${K("\\mathrm{wd} = \\min(" + m + "," + n + ") = " + PD.w)}. ` +
        `<span class="green">Verde</span>: zona già ripulita; <span class="red">rosa</span>: dove può ancora stare il ladro — è separata dal verde dai poliziotti. ` +
        (nxt ? `Prossima mossa: il poliziotto su (${out}) vola su (${nxt}) — la mossa è <b>monotona</b>.` : "Fine: il ladro è stato catturato.") +
        ` Dunque ${K("\\mathrm{cn}(G_{m\\times n}) \\le \\min(m,n)+1")} (Cap. 4) e in realtà vale l’uguaglianza (bramble della griglia).`;
    }
    build();
  };

  /* =====================================================================
     5. ktree — build k-trees and their k-maximal tree decomposition
     ===================================================================== */
  D["ktree"] = function (root) {
    frame(root, "k-trees e decomposizioni k-massimali (Lemma 3.10)",
      "Si parte da una (k+1)-clique. <b>Aggiungi vertice</b>: clicca k vertici che formano una k-clique (stanno in una stessa bag) — oppure <b>a caso</b>. Il nuovo vertice viene collegato alla clique e nasce una nuova bag di k+1 vertici che condivide k vertici con la vecchia. In modalità <b>rimuovi archi</b> ottieni un <i>partial</i> k-tree (stessa TD!). Passa sopra bag e vertici.");
    let k = 2, verts, edges, bags, tedges, sel = [], mode = "add", last = null, removed = 0;
    const c1 = controls(root);
    span(c1, "k =");
    select(c1, [1, 2, 3, 4].map((x) => [x, x]), (v) => { k = +v; reset(); }, 2);
    const bAdd = button(c1, "aggiungi vertice (scegli clique)", () => { mode = "add"; sel = []; bAdd.classList.add("active"); bDel.classList.remove("active"); render(); }, "active");
    button(c1, "🎲 aggiungi a caso", () => randomAdd(), "primary");
    const bDel = button(c1, "✂ rimuovi archi", () => { mode = "del"; sel = []; bDel.classList.add("active"); bAdd.classList.remove("active"); render(); });
    button(c1, "reset", () => reset());
    const row = GL.h("div", { class: "demo-row" }, root);
    const colL = GL.h("div", { class: "col" }, row), colR = GL.h("div", { class: "col" }, row);
    const hL = holder(colL), hR = holder(colR);
    const c2 = controls(root);
    const sN = stat(c2, "n"), sE = stat(c2, "|E|"), sF = stat(c2, "k·n − k(k+1)/2"), sBd = stat(c2, "n·tw"), sWd = stat(c2, "width");
    const info = infoBox(root);
    function reset() {
      verts = {}; edges = new Set(); bags = {}; tedges = []; sel = []; last = null; removed = 0;
      const ids = [];
      for (let i = 1; i <= k + 1; i++) ids.push(String(i));
      const P = GL.circleLayout(ids, 185, 160, 30 + 12 * k);
      ids.forEach((v) => (verts[v] = P[v]));
      ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => edges.add(GL.ek(a, b))));
      bags.b0 = ids;
      info.innerHTML = `Inizio: ${K("K_{" + (k + 1) + "}")}, un ${K(k)}-tree con una sola bag. Ora aggiungi vertici.`;
      render();
    }
    function addVertex(cl) {
      const host = Object.keys(bags).find((b) => cl.every((v) => bags[b].includes(v)));
      if (!host) { info.innerHTML = `<span class="bad">${K(setFmt(cl))} non è contenuto in nessuna bag</span>: in un k-tree le k-clique stanno tutte in una bag (Lemma 1.6), scegline un’altra.`; sel = []; render(); return; }
      const id = String(Object.keys(verts).length + 1);
      const cx = cl.reduce((s, v) => s + verts[v].x, 0) / cl.length, cy = cl.reduce((s, v) => s + verts[v].y, 0) / cl.length;
      const all = Object.values(verts);
      const gx = all.reduce((s, p) => s + p.x, 0) / all.length, gy = all.reduce((s, p) => s + p.y, 0) / all.length;
      let best = null, bestScore = -1;
      for (let t = 0; t < 40; t++) {
        const ang = Math.atan2(cy - gy, cx - gx) + (Math.random() - 0.5) * (t < 20 ? 1.6 : 6.2);
        const R = 45 + Math.random() * 45;
        const p = { x: Math.max(20, Math.min(350, cx + R * Math.cos(ang))), y: Math.max(20, Math.min(300, cy + R * Math.sin(ang))) };
        const score = Math.min(...all.map((q) => Math.hypot(q.x - p.x, q.y - p.y)));
        if (score > bestScore) { bestScore = score; best = p; }
      }
      verts[id] = best;
      cl.forEach((v) => edges.add(GL.ek(v, id)));
      const nb = "b" + Object.keys(bags).length;
      bags[nb] = [...cl, id].sort((a, b) => a - b);
      tedges.push([host, nb]);
      last = id;
      info.innerHTML = `Nuovo vertice <b>${id}</b> collegato alla ${K(k)}-clique ${K(setFmt(cl))}: nuova bag ${K(setFmt(bags[nb]))} attaccata alla bag ${K(setFmt(bags[host]))}; separatore ${K("|\\sigma| = " + k)}. ` +
        `Il vertice ${id} ha grado <b>${k}</b> = tw: è il vertice garantito dal Lemma 3.13.`;
      sel = []; render();
    }
    function randomAdd() {
      const bl = Object.keys(bags);
      const b = bags[bl[Math.floor(Math.random() * bl.length)]];
      const cl = [...b].sort(() => Math.random() - 0.5).slice(0, k);
      addVertex(cl);
    }
    function render() {
      hL.innerHTML = ""; hR.innerHTML = "";
      const sL = GL.svg(hL, 370, 320);
      const G = { nodes: verts, edges: [...edges].map((e) => e.split("|")) };
      const H = GL.drawGraph(sL, G, {
        r: 12,
        onNode: (v) => {
          if (mode !== "add") return;
          const j = sel.indexOf(v);
          if (j >= 0) sel.splice(j, 1); else sel.push(v);
          if (sel.length === k) addVertex([...sel]); else { render(); info.innerHTML = `Scelti ${sel.length}/${k} vertici della clique…`; }
        },
        onEdge: (a, b) => {
          if (mode !== "del") return;
          edges.delete(GL.ek(a, b)); removed++;
          info.innerHTML = `Rimosso l’arco ${K(a + b)}: ora è un <b>partial ${k}-tree</b>. La stessa TD resta valida (Lemma 3.4: i sottografi non aumentano la tree width) — Lemma 3.11 dice che <i>ogni</i> grafo con tw ≤ k si ottiene così.`;
          render();
        },
      });
      bendConflicts(H, G);
      sel.forEach((v) => H.nodeClass(v, "on c-orange"));
      if (last && !sel.includes(last)) H.nodeClass(last, "on c-red");
      // TD
      const tids = Object.keys(bags);
      const pos = GL.treeLayout(GL.adj(tids, tedges), "b0", { x: 40, y: 25, w: 310, h: 270 });
      const td = { tree: { nodes: pos, edges: tedges }, bags };
      const sR = GL.svg(hR, 390, 320);
      const T = GL.drawTD(sR, td, {});
      for (const t of tids) {
        T.bagEls[t].addEventListener("mouseenter", () => { T.bagClass(t, "on c-orange"); bags[t].forEach((v) => H.nodeClass(v, "on c-orange")); });
        T.bagEls[t].addEventListener("mouseleave", () => render());
      }
      for (const v in H.nodeEls) {
        H.nodeEls[v].addEventListener("mouseenter", () => { tids.forEach((t) => { if (bags[t].includes(v)) T.bagClass(t, "on c-blue"); }); });
        H.nodeEls[v].addEventListener("mouseleave", () => tids.forEach((t) => T.bagClass(t, "")));
        GL.tip(H.nodeEls[v], () => "vertice " + v + ": le bag che lo contengono (in blu) formano un sottoalbero connesso");
      }
      if (last) { const lb = tids.find((t) => bags[t].includes(last) && t !== "b0") || tids[0]; T.bagClass(lb, "c-red"); }
      const n = Object.keys(verts).length, chk = GL.checkTD(G, td);
      sN.textContent = n; sE.textContent = edges.size; sF.textContent = k * n - (k * (k + 1)) / 2; sBd.textContent = n * k; sWd.textContent = chk.width + (chk.ok ? " ✓" : " ✗");
      if (mode === "del" && removed === 0) info.innerHTML = "Clicca gli archi da rimuovere.";
    }
    reset();
  };

  /* =====================================================================
     6. balanced-sep — balanced W-separators (Def 3.14, Thm 3.15)
     ===================================================================== */
  D["balanced-sep"] = function (root) {
    frame(root, "Separatori bilanciati",
      "Scegli <b class='orange'>W</b> e un separatore <b class='green'>S</b> cliccando i vertici (modalità a sinistra). Ogni componente di G − S è colorata di <span class='sky'>blu</span> se contiene ≤ |W|/2 vertici di W, di <span class='red'>rosso</span> altrimenti. Prova i bottoni: il <b>minimo</b> trovato per forza bruta e la <b>bag</b> scelta come nella dimostrazione del Thm 3.15.");
    const PRE = {
      tight: {
        name: "esempio slide 3.27 (tight)",
        make: () => mkGraph({ 1: [190, 60], 2: [110, 200], 3: [270, 200], 4: [300, 95], 5: [325, 150], 6: [80, 95], 7: [55, 150], 8: [160, 285], 9: [225, 285] },
          "1-2 1-3 2-3 4-1 4-3 5-1 5-3 6-1 6-2 7-1 7-2 8-2 8-3 9-2 9-3"),
        W: ["4", "5", "6", "7", "8", "9"],
        td: { bags: { r: ["1", "2", "3"], a: ["1", "3", "5"], b: ["1", "3", "4"], c: ["1", "2", "6"], d: ["1", "2", "7"], e: ["2", "3", "8"], f: ["2", "3", "9"] }, edges: [["r", "a"], ["r", "b"], ["r", "c"], ["r", "d"], ["r", "e"], ["r", "f"]], root: "r" },
      },
      grid: {
        name: "griglia 5×5", make: () => gridGraph(5, 5, 45, 30, 70, 65), W: null,
        td: (() => { const p = gridPathDecomp(5, 5); return { bags: p.td.bags, edges: p.td.tree.edges, root: "b0", path: true }; })(),
      },
      tree: {
        name: "albero binario (15)",
        make: () => { const P = {}; for (let i = 1; i <= 15; i++) { const d = Math.floor(Math.log2(i)), idx = i - 2 ** d; P[i] = [(340 * (idx + 0.5)) / 2 ** d + 15, 35 + d * 80]; } const E = []; for (let i = 2; i <= 15; i++) E.push([String(Math.floor(i / 2)), String(i)]); return mkGraph(P, E); },
        W: null,
        td: (() => { const bags = {}, edges = []; for (let i = 2; i <= 15; i++) { bags["e" + i] = [String(Math.floor(i / 2)), String(i)]; const p = Math.floor(i / 2); if (p >= 2) edges.push(["e" + p, "e" + i]); } edges.push(["e2", "e3"]); return { bags, edges, root: "e2" }; })(),
      },
      cycle: {
        name: "ciclo C₁₂",
        make: () => { const ids = []; for (let i = 1; i <= 12; i++) ids.push(String(i)); const P = GL.circleLayout(ids, 185, 160, 130); const E = ids.map((v, i) => [v, ids[(i + 1) % 12]]); return { nodes: P, edges: E }; },
        W: null,
        td: (() => { const bags = {}, edges = []; for (let i = 2; i <= 11; i++) { bags["f" + i] = ["1", String(i), String(i + 1)]; if (i > 2) edges.push(["f" + (i - 1), "f" + i]); } return { bags, edges, root: "f2", path: true }; })(),
      },
    };
    let key = "tight", G, adj, W, S, mode = "S", orient = null;
    const fv = (v) => (key === "grid" ? "(" + v + ")" : v);
    const c1 = controls(root);
    span(c1, "Grafo:");
    select(c1, Object.entries(PRE).map(([k, p]) => [k, p.name]), (v) => { key = v; load(); }, key);
    const bW = button(c1, "modifica <b class='orange'>W</b>", () => setMode("W"));
    const bS = button(c1, "modifica <b class='green'>S</b>", () => setMode("S"), "active");
    button(c1, "W = tutti", () => { W = new Set(Object.keys(G.nodes)); orient = null; render(); });
    button(c1, "S = ∅", () => { S = new Set(); orient = null; render(); });
    const c1b = controls(root);
    button(c1b, "🔍 trova separatore bilanciato minimo", () => brute(), "primary");
    button(c1b, "🌳 usa una bag (Thm 3.15)", () => useBag(), "primary");
    const row = GL.h("div", { class: "demo-row" }, root);
    const colL = GL.h("div", { class: "col" }, row), colR = GL.h("div", { class: "col" }, row);
    const hL = holder(colL), hR = holder(colR);
    const c2 = controls(root);
    const sWs = stat(c2, "|W|"), sHalf = stat(c2, "|W|/2"), sSs = stat(c2, "|S|"), sV = stat(c2, "bilanciato?");
    const info = infoBox(root);
    function setMode(m) { mode = m; bW.classList.toggle("active", m === "W"); bS.classList.toggle("active", m === "S"); }
    function load() {
      G = PRE[key].make();
      adj = GL.adj(Object.keys(G.nodes), G.edges);
      W = new Set(PRE[key].W || Object.keys(G.nodes));
      S = new Set(); orient = null;
      info.innerHTML = key === "tight" ? `Qui ${K("W=\\{4,\\dots,9\\}")} e ${K("\\mathrm{tw}(G)=2")}: il Thm 3.15 garantisce un separatore bilanciato di ordine ≤ 3. Prova a trovarne uno di ordine <b>2</b>: è impossibile — il bound è <b>stretto</b>.` : "Clicca i vertici per costruire S.";
      render();
    }
    function analyse(Sset) {
      const comps = GL.components(adj, Sset);
      const half = W.size / 2;
      const data = comps.map((c) => ({ c, w: c.filter((v) => W.has(v)).length }));
      return { data, ok: data.every((d) => d.w <= half), half };
    }
    function render() {
      hL.innerHTML = "";
      const sL = GL.svg(hL, 370, 320);
      const H = GL.drawGraph(sL, G, {
        r: key === "grid" ? 11 : 13, labels: key !== "grid",
        onNode: (v) => { const T = mode === "W" ? W : S; T.has(v) ? T.delete(v) : T.add(v); orient = null; render(); },
      });
      const A = analyse(S);
      for (const d of A.data) {
        GL.hull(sL, G, d.c, (d.w <= A.half ? "c-blue" : "c-red") + " filled", 16);
        const cx = d.c.reduce((s, v) => s + G.nodes[v].x, 0) / d.c.length, cy = d.c.reduce((s, v) => s + G.nodes[v].y, 0) / d.c.length;
        const t = GL.el("text", { x: cx, y: cy - (d.c.length === 1 ? 24 : 0), class: "gl-label bs-count " + (d.w <= A.half ? "okc" : "badc"), text: d.w + "/" + W.size }, sL.layers.top);
        if (d.c.length > 1) t.setAttribute("y", Math.min(...d.c.map((v) => G.nodes[v].y)) - 22);
      }
      for (const v in G.nodes) H.nodeClass(v, S.has(v) ? "on c-green" : W.has(v) ? "on c-orange" : "");
      sWs.textContent = W.size; sHalf.textContent = A.half; sSs.textContent = S.size;
      sV.innerHTML = A.ok ? "<span class='ok'>sì ✓</span>" : "<span class='bad'>no ✗</span>";
      drawTD();
    }
    function brute() {
      const ids = Object.keys(G.nodes);
      for (let s = 0; s <= Math.min(ids.length, 7); s++) {
        let found = null;
        (function rec(start, acc) {
          if (found) return;
          if (acc.length === s) { if (analyse(new Set(acc)).ok) found = [...acc]; return; }
          for (let i = start; i < ids.length && !found; i++) { acc.push(ids[i]); rec(i + 1, acc); acc.pop(); }
        })(0, []);
        if (found) {
          S = new Set(found); orient = null; render();
          info.innerHTML = `Separatore bilanciato minimo (forza bruta): ${K("S=" + setFmt(found.map((v) => (key === "grid" ? "(" + v + ")" : v))))}, ordine <b>${s}</b>. Nessun insieme con ${s - 1} vertici funziona.` +
            (key === "tight" ? ` Con ${K("\\mathrm{tw}=2")} serve davvero ordine ${K("3 = \\mathrm{tw}+1")}: il Thm 3.15 è stretto.` : "");
          return;
        }
      }
      info.innerHTML = "Troppo grande per la forza bruta.";
    }
    function useBag() {
      const td = PRE[key].td;
      const half = W.size / 2;
      const tids = Object.keys(td.bags);
      const coneW = (s, t) => { // |(γ(s,t) \ σ(st)) ∩ W|
        const side = GL.treeSide(td.edges, s, t);
        const sig = new Set(td.bags[s].filter((x) => td.bags[t].includes(x)));
        const U = new Set(); side.forEach((u) => td.bags[u].forEach((x) => U.add(x)));
        return [...U].filter((x) => !sig.has(x) && W.has(x)).length;
      };
      orient = {};
      let neutral = null;
      for (const [s, t] of td.edges) {
        const a = coneW(s, t), b = coneW(t, s);
        if (a > half) orient[s + "|" + t] = { from: s, to: t, a, b };
        else if (b > half) orient[s + "|" + t] = { from: t, to: s, a, b };
        else { orient[s + "|" + t] = { neutral: true, a, b }; if (!neutral) neutral = [s, t]; }
      }
      let chosen, msg;
      if (neutral) {
        const [s, t] = neutral;
        chosen = td.bags[s].filter((x) => td.bags[t].includes(x));
        orient.pick = { edge: neutral };
        msg = `L’arco ${K("st")} (in verde) non ha un lato “pesante”: allora ${K("\\sigma(st)=" + setFmt(chosen.map(fv)))} è già un separatore bilanciato (prima parte della dimostrazione).`;
      } else {
        const sink = tids.find((t) => td.edges.every(([a, b]) => (a !== t && b !== t) || orient[a + "|" + b].to === t));
        chosen = td.bags[sink];
        orient.pick = { node: sink };
        msg = `Ogni arco di T punta verso il lato con più di ${K("|W|/2")} vertici di W. Per il Lemma 1.5 c’è un nodo <b>pozzo</b> (in rosso) con tutti gli archi entranti: la sua bag ${K("\\beta(s)")} è un separatore bilanciato di ordine ${K("\\le \\mathrm{wd}+1 = " + chosen.length)}.`;
      }
      S = new Set(chosen.map(String));
      render();
      info.innerHTML = msg;
    }
    function drawTD() {
      hR.innerHTML = "";
      const td = PRE[key].td;
      const tids = Object.keys(td.bags);
      const sR = GL.svg(hR, 390, 320);
      const id = nextId("bsarr");
      arrowDefs(sR, id, { k: "var(--graph-ink)", g: "var(--green)" });
      let pos;
      if (td.path) {
        // snake layout
        const per = 6;
        pos = {};
        tids.forEach((t, i) => { const r = Math.floor(i / per), c = i % per; pos[t] = { x: 40 + (r % 2 ? per - 1 - c : c) * 62, y: 40 + r * 75 }; });
      } else pos = GL.treeLayout(GL.adj(tids, td.edges), td.root, { x: 40, y: 50, w: 310, h: 200 });
      GL.el("text", { x: 10, y: 16, class: "gl-label", style: "text-anchor:start;fill:var(--blue);font-weight:600", text: "tree decomposition (passa sopra i nodi)" }, sR.layers.top);
      for (const [s, t] of td.edges) {
        const o = orient && orient[s + "|" + t];
        let a = pos[s], b = pos[t];
        if (o && !o.neutral && o.from === t) [a, b] = [b, a];
        const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, sh = 16;
        const pick = orient && orient.pick && orient.pick.edge && GL.ek(...orient.pick.edge) === GL.ek(s, t);
        const ln = GL.el("line", { x1: a.x + (dx / L) * sh, y1: a.y + (dy / L) * sh, x2: b.x - (dx / L) * sh, y2: b.y - (dy / L) * sh, class: "gl-tree-edge", "stroke-width": pick ? 4 : 1.5, stroke: pick ? "var(--green)" : "var(--graph-ink)" }, sR.layers.edge);
        if (o && !o.neutral) ln.setAttribute("marker-end", `url(#${id}-k)`);
        if (o) GL.tip(ln, `lati: ${o.a} e ${o.b} vertici di W fuori da σ (|W|/2 = ${W.size / 2})`);
      }
      tids.forEach((t, i) => {
        const g = GL.el("g", { class: "gl-node" + (orient && orient.pick && orient.pick.node === t ? " on c-red" : ""), transform: `translate(${pos[t].x},${pos[t].y})` }, sR.layers.node);
        GL.el("circle", { r: 14 }, g); GL.el("text", { text: i + 1 }, g);
        if (tids.length <= 14) GL.el("text", { x: pos[t].x, y: pos[t].y + 26, class: "gl-label", style: "font-size:11px;fill:var(--muted)", text: td.bags[t].join(",") }, sR.layers.top);
        GL.tip(g, () => "bag " + K(setFmt(td.bags[t].map(fv))));
      });
    }
    load();
  };

  /* =====================================================================
     7. cops-robber — playable CR(G,k)
     ===================================================================== */
  D["cops-robber"] = function (root) {
    frame(root, "Cops & Robber — gioca a CR(G, k)",
      "<b>Tu sei la polizia:</b> clicca i vertici per decidere la prossima posizione X<sub>i</sub> (al massimo k), poi premi <b>muovi</b>. I poliziotti si alzano in elicottero, il ladro (velocissimo, vede tutto) corre in G \\ (X<sub>i−1</sub> ∩ X<sub>i</sub>) e i poliziotti atterrano. <b>Tu sei il ladro:</b> la polizia segue la strategia monotona ricavata da una tree decomposition (Lemma 4.4); clicca dove scappare.");
    const tdOf = (bags, edges, root) => ({ bags, edges, root });
    const PRE = {
      ex: { name: "esempio slide 1.5", cn: 3, fact: "tw = 2 ⇒ cn = 3",
        make: () => mkGraph({ 1: [200, 98], 2: [288, 98], 4: [220, 166], 5: [312, 166], 7: [175, 236], 6: [266, 236], 3: [222, 302] }, "1-2 1-4 2-4 2-5 4-5 4-7 4-6 5-6 3-6", (x) => (x - 175) * 2.2 + 60, (y) => (y - 98) * 1.35 + 35),
        td: () => tdOf({ r: ["2", "4", "5"], a: ["1", "2", "4"], b: ["4", "7"], c: ["4", "5", "6"], d: ["3", "6"] }, [["r", "a"], ["r", "b"], ["r", "c"], ["c", "d"]], "r") },
      tree: { name: "albero", cn: 2, fact: "albero con almeno un arco: cn = 2",
        make: () => { const E = parseEdges("1-2 1-3 2-4 2-5 3-6 3-7 5-8 5-9 7-10"); const ids = []; for (let i = 1; i <= 10; i++) ids.push(String(i)); const P = GL.treeLayout(GL.adj(ids, E), "1", { x: 40, y: 35, w: 420, h: 260 }); return { nodes: P, edges: E }; },
        td: () => { const par = { 2: 1, 3: 1, 4: 2, 5: 2, 6: 3, 7: 3, 8: 5, 9: 5, 10: 7 }; const bags = {}, edges = []; for (const v in par) { bags["e" + v] = [String(par[v]), v]; if (par[v] !== 1) edges.push(["e" + par[v], "e" + v]); } edges.push(["e2", "e3"]); return tdOf(bags, edges, "e2"); } },
      c6: { name: "ciclo C₆", cn: 3, fact: "ciclo: cn = 3",
        make: () => { const ids = ["1", "2", "3", "4", "5", "6"]; return { nodes: GL.circleLayout(ids, 250, 165, 125), edges: ids.map((v, i) => [v, ids[(i + 1) % 6]]) }; },
        td: () => tdOf({ a: ["1", "2", "3"], b: ["1", "3", "4"], c: ["1", "4", "5"], d: ["1", "5", "6"] }, [["a", "b"], ["b", "c"], ["c", "d"]], "a") },
      k4: { name: "K₄", cn: 4, fact: "K_n: cn = n",
        make: () => { const ids = ["1", "2", "3", "4"]; const E = []; ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => E.push([a, b]))); return { nodes: GL.circleLayout(ids, 250, 165, 110, -Math.PI / 4), edges: E }; },
        td: () => tdOf({ a: ["1", "2", "3", "4"] }, [], "a") },
      g33: { name: "griglia 3×3", cn: 4, fact: "griglia m×n: cn = min(m,n)+1", make: () => gridGraph(3, 3, 130, 50, 120, 115), td: () => gtd(3, 3) },
      g44: { name: "griglia 4×4", cn: 5, fact: "griglia m×n: cn = min(m,n)+1", make: () => gridGraph(4, 4, 100, 35, 100, 88), td: () => gtd(4, 4) },
      g57: { name: "griglia 5×7 (slide 4.5)", cn: 6, fact: "griglia m×n: cn = min(m,n)+1", make: () => gridGraph(5, 7, 40, 30, 70, 68), td: () => gtd(5, 7) },
    };
    function gtd(m, n) { const p = gridPathDecomp(m, n); return tdOf(p.td.bags, p.td.tree.edges, "b0"); }
    let key = "ex", G, adj, H, svg, k = 3, mode = "cops", X = new Set(), y = null, P = new Set(), round = 0, log = [], over = false, busy = false, TD, curNode = null, showReach = true;
    const c1 = controls(root);
    span(c1, "Grafo:");
    select(c1, Object.entries(PRE).map(([kk, p]) => [kk, p.name]), (v) => { key = v; k = PRE[v].cn; kSel.value = k; load(); }, key);
    span(c1, "k =");
    const kSel = select(c1, [1, 2, 3, 4, 5, 6, 7, 8].map((x) => [x, x]), (v) => { k = +v; load(); }, k);
    const bMC = button(c1, "👮 tu sei la polizia", () => { mode = "cops"; load(); }, "active");
    const bMR = button(c1, "🦹 tu sei il ladro", () => { mode = "robber"; load(); });
    const c2 = controls(root);
    const bMove = button(c2, "muovi ▶", () => copsMove(), "primary");
    button(c2, "ricomincia", () => load());
    const lr = GL.h("label", { html: "<input type='checkbox' checked> mostra dove può correre il ladro" }, c2);
    lr.querySelector("input").addEventListener("change", (e) => { showReach = e.target.checked; paint(); });
    const sR = stat(c2, "round"), sK = stat(c2, "cop scelti"), sF = stat(c2, "fatto");
    const row = GL.h("div", { class: "demo-row" }, root);
    const colL = GL.h("div", { class: "col", style: "flex:2 1 420px" }, row), colR = GL.h("div", { class: "col cr-log" }, row);
    const hL = holder(colL);
    const legend = GL.h("div", { class: "demo-help cr-legend", html: "<span class='lg cop'></span>polizia <span class='lg rob'></span>ladro <span class='lg plan'></span>atterraggio previsto <span class='lg fly'></span>in volo (lascia il vertice) <span class='lg esc'></span>spazio di fuga comp(X,y) <span class='lg reach'></span>raggiungibile ora" }, colL);
    const logEl = holder(colR);
    const info = infoBox(root);

    function load() {
      bMC.classList.toggle("active", mode === "cops"); bMR.classList.toggle("active", mode === "robber");
      G = PRE[key].make(); adj = GL.adj(Object.keys(G.nodes), G.edges);
      TD = PRE[key].td();
      sF.textContent = PRE[key].fact;
      if (mode === "robber") { k = Math.max(...Object.values(TD.bags).map((b) => b.length)); kSel.value = k; }
      kSel.disabled = mode === "robber";
      X = new Set(); P = new Set(); round = 0; log = []; over = false; busy = false; curNode = null;
      hL.innerHTML = "";
      svg = GL.svg(hL, 520, 330);
      H = GL.drawGraph(svg, G, { r: key.startsWith("g") ? 11 : 14, labels: !key.startsWith("g"), onNode: (v) => clickNode(v) });
      if (mode === "cops") {
        y = robberStart();
        log.push({ X: [], y });
        info.innerHTML = `Il ladro si è piazzato in <b>${lbl(y)}</b> (posizione iniziale ${K("(\\emptyset, y_0)")}). Scegli fino a ${k} vertici per ${K("X_1")} e premi <b>muovi</b>.`;
      } else {
        y = null;
        info.innerHTML = `Polizia con ${K("k=" + k + "=\\mathrm{wd}+1")} poliziotti che seguono la tree decomposition. <b>Clicca un vertice</b> per piazzare il ladro.`;
      }
      bMove.style.display = mode === "cops" ? "" : "none";
      paint(); renderLog();
    }
    const lbl = (v) => (key.startsWith("g") ? "(" + v + ")" : v);
    const comp = (Xs, yy) => (yy == null || Xs.has(yy) ? [] : GL.components(adj, Xs).find((c) => c.includes(yy)) || []);
    function robberStart() {
      let best = null, bd = -1;
      for (const v in G.nodes) { const d = adj[v].size; if (d > bd) { bd = d; best = v; } }
      return best;
    }
    function paint(reachOverride) {
      H.reset();
      const esc = new Set(comp(X, y));
      let reach = new Set();
      if (showReach && y != null && !over) {
        const stay = new Set([...X].filter((v) => P.has(v)));
        reach = new Set(comp(stay, y));
      }
      if (reachOverride) reach = reachOverride;
      for (const v in G.nodes) {
        let c = "";
        if (reach.has(v)) c = "reach";
        if (esc.has(v)) c = "esc";
        if (X.has(v) && P.has(v)) c = "cop";
        else if (X.has(v)) c = "fly";
        else if (P.has(v)) c = "plan";
        if (v === y) c = (X.has(v) ? "cop " : "") + "robber";
        H.nodeClass(v, c);
      }
      sR.textContent = round; sK.textContent = P.size + "/" + k;
    }
    function clickNode(v) {
      if (busy || over) return;
      if (mode === "cops") {
        if (P.has(v)) P.delete(v);
        else if (P.size < k) P.add(v);
        else { info.innerHTML = `Hai già ${k} poliziotti: togline uno prima.`; return; }
        const stay = new Set([...X].filter((u) => P.has(u)));
        const R = comp(stay, y).filter((u) => !P.has(u));
        info.innerHTML = `Piano ${K("X_{" + (round + 1) + "}=" + setFmt([...P].map(lbl)))}. Il ladro può correre in ${K("G\\setminus(X_{" + round + "}\\cap X_{" + (round + 1) + "})")}: ${R.length ? "potrà raggiungere " + R.length + " vertici liberi." : "<b>nessuna via di fuga</b> — se muovi ora lo catturi!"}`;
        paint();
      } else {
        if (y == null) { y = v; log.push({ X: [], y }); announce(); return; }
        if (!P.size && !X.size) return;
        const stay = new Set([...X].filter((u) => P.has(u)));
        const R = new Set(comp(stay, y));
        if (!R.has(v) || P.has(v)) { info.innerHTML = `Non puoi andare in ${lbl(v)}: ` + (P.has(v) ? "lì atterra un poliziotto." : "nessun cammino in G \\ (X<sub>i−1</sub> ∩ X<sub>i</sub>)."); return; }
        runRobber(v, stay);
      }
    }
    async function runRobber(target, stay) {
      busy = true;
      const path = bfsPath(adj, y, target, stay) || [y];
      for (let j = 1; j < path.length; j++) { y = path[j]; paint(); await GL.sleep(170); }
      await GL.sleep(150);
      land();
    }
    function land() {
      const prevEsc = new Set(comp(X, log.length ? log[log.length - 1].y : null));
      X = new Set(P); round++;
      const cNow = comp(X, y);
      const mono = round === 1 || cNow.every((v) => prevEsc.has(v));
      log.push({ X: [...X], y, size: cNow.length, mono });
      busy = false;
      if (X.has(y)) {
        over = true;
        info.innerHTML = `🚁 <b class="ok">Preso!</b> Un poliziotto atterra su ${lbl(y)}: la posizione ${K("(X_{" + round + "}, y_{" + round + "})")} ha ${K("y\\in X")} ⇒ vince la polizia al round ${round}.`;
      } else if (mode === "cops") {
        info.innerHTML = `Round ${round}: il ladro è in <b>${lbl(y)}</b>, spazio di fuga ${K("|\\mathrm{comp}(X_{" + round + "},y_{" + round + "})|=" + cNow.length)}` + (mono ? "." : ` — <b class="bad">mossa non monotona</b>: lo spazio di fuga è cresciuto!`) + (round > 25 ? " Il ladro sembra imprendibile con questo k…" : "");
      }
      paint(); renderLog();
      if (mode === "robber" && !over) setTimeout(announce, 350);
    }
    async function copsMove() {
      if (busy || over) return;
      busy = true;
      const stay = new Set([...X].filter((u) => P.has(u)));
      const R = comp(stay, y).filter((u) => !P.has(u));
      if (!R.length) { busy = false; land(); return; }
      // robber AI: maximise size of component of G \ P, then distance from P
      const comps = GL.components(adj, P);
      const sizeOf = {}; comps.forEach((c) => c.forEach((v) => (sizeOf[v] = c.length)));
      const dist = bfsDist(adj, [...P].length ? [...P] : [y]);
      let best = R[0];
      for (const v of R) if (sizeOf[v] > sizeOf[best] || (sizeOf[v] === sizeOf[best] && (dist[v] || 0) > (dist[best] || 0))) best = v;
      paint(); await GL.sleep(350);
      const path = bfsPath(adj, y, best, stay) || [y];
      for (let j = 1; j < path.length; j++) { y = path[j]; paint(); await GL.sleep(170); }
      await GL.sleep(150);
      land();
    }
    function announce() {
      // cops strategy from the tree decomposition (Lemma 4.4)
      let next, why = "la bag del figlio il cui cono contiene il ladro";
      if (curNode == null) { curNode = TD.root; next = TD.bags[curNode]; why = "la bag della radice"; }
      else {
        const nbrs = TD.edges.filter(([a, b]) => a === curNode || b === curNode).map(([a, b]) => (a === curNode ? b : a));
        next = null;
        for (const t of nbrs) {
          const side = GL.treeSide(TD.edges, curNode, t);
          const sig = TD.bags[curNode].filter((x) => TD.bags[t].includes(x));
          const cone = new Set(); side.forEach((u) => TD.bags[u].forEach((x) => cone.add(x)));
          if (cone.has(y) && !sig.includes(y)) { curNode = t; next = TD.bags[t]; break; }
        }
        if (!next) next = TD.bags[curNode];
      }
      P = new Set(next.map(String));
      const stay = new Set([...X].filter((u) => P.has(u)));
      const R = comp(stay, y).filter((u) => !P.has(u));
      paint();
      if (!R.length) {
        info.innerHTML = `La polizia annuncia ${K("X_{" + (round + 1) + "}=\\beta(t)=" + setFmt(P))}: nessuna via di fuga…`;
        setTimeout(land, 700);
        busy = true;
      } else info.innerHTML = `La polizia annuncia ${K("X_{" + (round + 1) + "}=\\beta(t)=" + setFmt([...P].map(lbl)))} (${why}). <b>Clicca un vertice evidenziato</b> dove scappare (o il tuo stesso vertice per restare).`;
    }
    function renderLog() {
      logEl.innerHTML = "";
      const t = GL.h("table", { class: "nice cr-table" }, logEl);
      t.innerHTML = "<tr><th>i</th><th>X<sub>i</sub></th><th>y<sub>i</sub></th><th>|comp|</th><th>mon.</th></tr>";
      log.forEach((r, i) => {
        const tr = GL.h("tr", {}, t);
        tr.innerHTML = `<td>${i}</td><td>{${r.X.map(lbl).join(",")}}</td><td>${r.y == null ? "" : lbl(r.y)}</td><td>${r.size == null ? "" : r.size}</td><td>${r.mono == null ? "" : r.mono ? "<span class='ok'>✓</span>" : "<span class='bad'>✗</span>"}</td>`;
      });
      logEl.scrollTop = logEl.scrollHeight;
    }
    load();
  };

  /* =====================================================================
     8. simple-game — arena of slides 4.19/4.20 + attractor algorithm
     ===================================================================== */
  D["simple-game"] = function (root) {
    frame(root, "Simple graph games e l’algoritmo dell’attrattore (Thm 4.11)",
      "Arena delle slide 4.19–4.20: i <b>cerchi</b> sono posizioni del giocatore 0, i <b>quadrati</b> del giocatore 1. Chi deve muovere da una posizione senza uscite <b>perde</b>; le partite infinite le vince il giocatore 0. Calcola passo passo l’<b>attrattore</b> del giocatore 1, poi gioca contro la strategia posizionale vincente.");
    const POS = { a: [110, 70, 1], b: [270, 70, 0], c: [430, 70, 1], d: [110, 220, 0], e: [270, 220, 0], f: [430, 220, 0] };
    const E = [["a", "b"], ["a", "d"], ["b", "c"], ["b", "d"], ["c", "e"], ["c", "f"], ["e", "b"], ["f", "f"]];
    const out = {}, inn = {};
    for (const v in POS) { out[v] = []; inn[v] = []; }
    for (const [u, v] of E) { out[u].push(v); inn[v].push(u); }
    let steps = [], si = 0, attr = new Set(), strat = {}, done = false, play = null, user = 0;
    const c1 = controls(root);
    button(c1, "passo ▶", () => step(), "primary");
    button(c1, "calcola tutto ⏭", () => { while (!done) step(); });
    button(c1, "reset", () => reset());
    span(c1, "&nbsp;Gioca come:");
    select(c1, [["0", "giocatore 0 (●)"], ["1", "giocatore 1 (■)"]], (v) => { user = +v; if (play) startPlay(play.seq[0]); }, "0");
    const row = GL.h("div", { class: "demo-row" }, root);
    const colL = GL.h("div", { class: "col", style: "flex:2 1 420px" }, row), colR = GL.h("div", { class: "col" }, row);
    const sv = holder(colL);
    const side = GL.h("div", { class: "demo-help" }, colR);
    const info = infoBox(root);
    let svg, nodeG = {}, edgeEl = {};
    const id = nextId("sg");
    function draw() {
      sv.innerHTML = "";
      svg = GL.svg(sv, 540, 290);
      arrowDefs(svg, id, { k: "var(--graph-ink)", r: "var(--red)", b: "var(--sky)", o: "var(--orange)" });
      for (const [u, v] of E) {
        const A = POS[u], B = POS[v];
        let d;
        if (u === v) d = `M ${A[0] + 14} ${A[1] + 16} C ${A[0] + 70} ${A[1] + 70}, ${A[0] - 70} ${A[1] + 70}, ${A[0] - 14} ${A[1] + 16}`;
        else {
          const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), sh = 24;
          const off = u === "e" && v === "b" ? 0 : 0;
          d = `M ${A[0] + (dx / L) * sh} ${A[1] + (dy / L) * sh + off} L ${B[0] - (dx / L) * sh} ${B[1] - (dy / L) * sh}`;
        }
        edgeEl[u + v] = GL.el("path", { d, class: "sg-edge", "marker-end": `url(#${id}-k)` }, svg.layers.edge);
      }
      for (const v in POS) {
        const [x, y, p] = POS[v];
        const g = GL.el("g", { class: "sg-node", transform: `translate(${x},${y})` }, svg.layers.node);
        if (p === 0) GL.el("circle", { r: 20 }, g); else GL.el("rect", { x: -19, y: -19, width: 38, height: 38, rx: 3 }, g);
        GL.el("text", { text: v, class: "gl-label", style: "font-size:16px;font-weight:600" }, g);
        g.addEventListener("click", () => clickPos(v));
        GL.tip(g, () => `posizione ${v} — muove il giocatore ${p} ${p === 0 ? "(●, il ladro)" : "(■, la polizia)"}; uscite: ${out[v].join(", ") || "nessuna"}`);
        nodeG[v] = g;
      }
    }
    function reset() {
      attr = new Set(); strat = {}; done = false; play = null; si = 0;
      const cnt = {};
      for (const v in POS) cnt[v] = out[v].length;
      // precompute steps of the attractor algorithm with counters (linear time)
      steps = [];
      const q = [];
      const inA = new Set();
      for (const v in POS) if (POS[v][2] === 0 && out[v].length === 0) { inA.add(v); q.push(v); steps.push({ add: v, why: `${v} è del giocatore 0 e non ha uscite: chi muove perde ⇒ vince il giocatore 1.` }); }
      while (q.length) {
        const v = q.shift();
        for (const u of inn[v]) {
          if (inA.has(u)) continue;
          if (POS[u][2] === 1) { inA.add(u); q.push(u); steps.push({ add: u, to: v, why: `${u} è del giocatore 1 e ha una mossa verso ${v} ∈ Attr₁ ⇒ ${u} ∈ Attr₁ (strategia ${u} ↦ ${v}).` }); }
          else { cnt[u]--; steps.push({ dec: u, from: v, left: cnt[u], why: `${u} è del giocatore 0: una sua uscita (${v}) è in Attr₁, contatore ${cnt[u] + 1} → ${cnt[u]}.` + (cnt[u] === 0 ? ` Tutte le uscite portano in Attr₁ ⇒ ${u} ∈ Attr₁.` : "") });
            if (cnt[u] === 0) { inA.add(u); q.push(u); steps[steps.length - 1].add = u; } }
        }
      }
      steps.push({ end: true });
      draw(); paint();
      side.innerHTML = "<b>Arena</b><br>V₀ (●): b, d, e, f<br>V₁ (■): a, c<br>Archi: a→b, a→d, b→c, b→d, c→e, c→f, e→b, f→f<br><br><b>Partite</b> dalla slide:<br>(a,b,d): vince 1<br>(a,b,c,f,f,…): vince 0<br>(a,b,c,e,b,c,e,…): vince 0";
      info.innerHTML = "Premi <b>passo ▶</b>: l’algoritmo parte dai vicoli ciechi del giocatore 0 e risale gli archi all’indietro, con un contatore di uscite per ogni posizione del giocatore 0.";
    }
    function step() {
      if (done) return;
      const s = steps[si++];
      if (s.end) {
        done = true;
        const W1 = [...attr], W0 = Object.keys(POS).filter((v) => !attr.has(v));
        for (const v of W0) if (POS[v][2] === 0) strat[v] = out[v].find((w) => !attr.has(w));
        for (const v of W0) if (POS[v][2] === 1) strat[v] = out[v][out[v].length - 1]; // arbitrary: player 1 loses from here anyway
        info.innerHTML = `Fine (tempo ${K("O(n+m)")}). Regione vincente del giocatore 1: ${K(setFmt(W1))} (blu); del giocatore 0: ${K(setFmt(W0))} (rosso). Strategie posizionali: ` +
          `<span class="sky">giocatore 1: ${Object.entries(strat).filter(([u]) => POS[u][2] === 1).map(([u, v]) => u + "↦" + v).join(", ")}</span>, <span class="red">giocatore 0: ${Object.entries(strat).filter(([u]) => POS[u][2] === 0).map(([u, v]) => u + "↦" + v).join(", ")}, d↦⊥</span> — come nella slide 4.20 (c↦f è arbitraria: da c il giocatore 1 perde comunque). <b>Clicca una posizione</b> per iniziare a giocare.`;
      } else {
        if (s.add) { attr.add(s.add); if (s.to) strat[s.add] = s.to; }
        info.innerHTML = s.why;
        s.cur = s.add || s.dec;
      }
      paint(s);
    }
    function paint(s) {
      for (const v in POS) {
        let c = "sg-node";
        if (attr.has(v)) c += " w1"; else if (done) c += " w0";
        if (s && (s.add === v || s.dec === v)) c += " cur";
        if (play && play.pos === v) c += " here";
        nodeG[v].setAttribute("class", c);
      }
      for (const [u, v] of E) {
        let c = "sg-edge", mk = "k";
        if (strat[u] === v) { c += POS[u][2] === 1 ? " s1" : " s0"; mk = POS[u][2] === 1 ? "b" : "r"; }
        if (play && play.pos === u && POS[u][2] === user && !play.over) { c += " choice"; mk = "o"; }
        edgeEl[u + v].setAttribute("class", c);
        edgeEl[u + v].setAttribute("marker-end", `url(#${id}-${mk})`);
      }
    }
    function clickPos(v) {
      if (!done) { info.innerHTML = "Prima completa il calcolo dell’attrattore."; return; }
      if (!play || play.over) { startPlay(v); return; }
      if (POS[play.pos][2] !== user) return;
      if (!out[play.pos].includes(v)) { info.innerHTML = `Da ${play.pos} non puoi andare in ${v}.`; return; }
      move(v);
    }
    function startPlay(v) { play = { pos: v, seq: [v], over: false }; advance(); }
    function move(v) { play.pos = v; play.seq.push(v); advance(); }
    function advance() {
      const v = play.pos, p = POS[v][2];
      const seen = play.seq.slice(0, -1).includes(v) && play.seq.length > 2;
      let msg = `Partita: (${play.seq.join(", ")}${seen ? ", …" : ""}) `;
      if (!out[v].length) { play.over = true; msg += `— in ${v} il giocatore ${p} non può muovere ⇒ <b>vince il giocatore ${1 - p}</b>${1 - p === user ? " (tu!) 🎉" : ""}.`; }
      else if (seen && play.seq.length > 3) { play.over = true; msg += `— la posizione ${v} si ripete e le strategie sono posizionali ⇒ partita infinita ⇒ <b>vince il giocatore 0</b>${user === 0 ? " (tu!) 🎉" : ""}.`; }
      else if (p === user) msg += `— tocca a te (giocatore ${p}): clicca una posizione raggiungibile (archi arancioni).`;
      else {
        const w = strat[v] || out[v][0];
        msg += `— il computer (giocatore ${p}) gioca ${v}↦${w}.`;
        info.innerHTML = msg; paint();
        setTimeout(() => move(w), 700);
        return;
      }
      info.innerHTML = msg + (play.over ? " Clicca una posizione per una nuova partita." : "");
      paint();
    }
    reset();
  };

  /* =====================================================================
     9. bramble-grid — the cross bramble of the grid (slide 4.32)
     ===================================================================== */
  D["bramble-grid"] = function (root) {
    frame(root, "Il bramble delle croci nella griglia",
      "Il bramble: tutte le <b>croci</b> (riga i ∪ colonna j dentro la sotto-griglia (m−1)×(m−1)) più l’<b>ultima colonna</b> e l’<b>ultima riga</b>. Due elementi si toccano sempre. Clicca i vertici per costruire un <b>hitting set</b> X: gli elementi colpiti diventano verdi, uno non colpito è rosso — lì si nasconde il ladro (Lemma 4.18). Passa sopra la lista per vedere un elemento.");
    let m = 5, X = new Set(), G, H, svg, elems = [], focus = null, showAll = false, pair = null;
    const c1 = controls(root);
    span(c1, "m =");
    const rm = GL.h("input", { type: "range", min: 3, max: 6, value: m }, c1);
    const lm = span(c1, m);
    rm.addEventListener("input", () => { m = +rm.value; lm.textContent = m; build(); });
    button(c1, "hitting set minimo", () => { X = new Set(); for (let i = 1; i < m; i++) X.add(i + "," + i); X.add("1," + m); X.add(m + ",1"); pair = null; render(); }, "primary");
    button(c1, "🤝 verifica tocco", () => { const a = Math.floor(Math.random() * elems.length); let b; do b = Math.floor(Math.random() * elems.length); while (b === a); pair = [a, b]; render(); });
    const bAll = button(c1, "mostra tutti", () => { showAll = !showAll; bAll.classList.toggle("active", showAll); render(); });
    button(c1, "svuota X", () => { X = new Set(); pair = null; render(); });
    const row = GL.h("div", { class: "demo-row" }, root);
    const colL = GL.h("div", { class: "col", style: "flex:2 1 400px" }, row), colR = GL.h("div", { class: "col" }, row);
    const sv = holder(colL);
    const list = GL.h("div", { class: "br-list" }, colR);
    const c2 = controls(root);
    const sX = stat(c2, "|X|"), sHit = stat(c2, "colpiti"), sOrd = stat(c2, "ord(𝓑)");
    const info = infoBox(root);
    function build() {
      X = new Set(); pair = null; focus = null;
      const d = Math.min(85, 340 / (m - 1));
      G = gridGraph(m, m, 40, 30, d, d);
      elems = [];
      for (let i = 1; i < m; i++) for (let j = 1; j < m; j++) {
        const vs = new Set();
        for (let t = 1; t < m; t++) { vs.add(i + "," + t); vs.add(t + "," + j); }
        elems.push({ name: `C${i}${j}`, tex: "C_{" + i + j + "}", vs, segs: [[i + ",1", i + "," + (m - 1)], ["1," + j, m - 1 + "," + j]] });
      }
      const col = new Set(), rowS = new Set();
      for (let i = 1; i <= m; i++) col.add(i + "," + m);
      for (let j = 1; j < m; j++) rowS.add(m + "," + j);
      elems.push({ name: "col " + m, tex: "\\text{colonna } " + m, vs: col, segs: [["1," + m, m + "," + m]] });
      elems.push({ name: "riga " + m, tex: "\\text{riga } " + m, vs: rowS, segs: [[m + ",1", m + "," + (m - 1)]] });
      sOrd.textContent = m + 1;
      list.innerHTML = "<b>Elementi di 𝓑</b> (" + elems.length + ")<br>";
      elems.forEach((e, i) => {
        const ch = GL.h("span", { class: "br-chip", text: e.name }, list);
        ch.addEventListener("mouseenter", () => { focus = i; render(); });
        ch.addEventListener("mouseleave", () => { focus = null; render(); });
        e.chip = ch;
      });
      render();
    }
    function render() {
      sv.innerHTML = "";
      svg = GL.svg(sv, 420, 410);
      H = GL.drawGraph(svg, G, { r: 10, labels: false, onNode: (v) => { X.has(v) ? X.delete(v) : X.add(v); pair = null; render(); } });
      for (const v in G.nodes) GL.tip(H.nodeEls[v], "(" + v + ")");
      const hit = elems.map((e) => [...e.vs].some((v) => X.has(v)));
      const unhit = elems.findIndex((h, i) => !hit[i]);
      const drawEl = (e, cls) => {
        const g = GL.el("g", { class: "br-el " + cls }, svg.layers.hull);
        for (const [a, b] of e.segs) {
          const A = G.nodes[a], B = G.nodes[b];
          GL.el("line", { x1: A.x, y1: A.y, x2: B.x, y2: B.y }, g);
        }
      };
      if (showAll) elems.forEach((e, i) => drawEl(e, "faint " + (hit[i] ? "hit" : "")));
      if (pair) {
        const [a, b] = pair.map((i) => elems[i]);
        drawEl(a, "pa"); drawEl(b, "pb");
        const common = [...a.vs].filter((v) => b.vs.has(v));
        if (common.length) { common.forEach((v) => H.nodeClass(v, "on c-orange")); info.innerHTML = `${K(a.tex)} e ${K(b.tex)} si toccano: condividono ${K(setFmt(common.map((v) => "(" + v + ")")))}.`; }
        else {
          const e = G.edges.find(([x, y]) => (a.vs.has(x) && b.vs.has(y)) || (a.vs.has(y) && b.vs.has(x)));
          if (e) { H.edgeClass(e[0], e[1], "c-orange"); info.innerHTML = `${K(a.tex)} e ${K(b.tex)} sono disgiunti ma si toccano tramite l’arco ${K("(" + e[0] + ")(" + e[1] + ")")} (arancione).`; }
        }
      } else if (focus != null) drawEl(elems[focus], hit[focus] ? "hit" : "unhit");
      else if (unhit >= 0) drawEl(elems[unhit], "unhit");
      for (const v of X) H.nodeClass(v, "cop");
      let robber = null;
      if (unhit >= 0 && !pair) { robber = [...elems[unhit].vs].find((v) => !X.has(v)); H.nodeClass(robber, "robber"); }
      elems.forEach((e, i) => e.chip.className = "br-chip " + (hit[i] ? "hit" : "unhit") + (focus === i ? " focus" : ""));
      const nh = hit.filter(Boolean).length;
      sX.textContent = X.size; sHit.textContent = nh + "/" + elems.length;
      if (pair) return;
      if (unhit < 0) info.innerHTML = `<b class="ok">X è un hitting set</b> con ${X.size} vertici. Ogni hitting set ha almeno ${K("m+1=" + (m + 1))} vertici: le due “bande” (ultima riga, ultima colonna) sono disgiunte da tutto il resto e, se X avesse < m−1 vertici nella sotto-griglia, per pigeonhole resterebbero una riga i e una colonna j libere ⇒ la croce ${K("C_{ij}")} non colpita. Dunque ${K("\\mathrm{ord}(\\mathcal B)=m+1")} e ${K("\\mathrm{bn}(G_{m\\times m})\\ge m+1")}.`;
      else info.innerHTML = `${K(elems[unhit].tex)} <b class="bad">non è colpito</b> da X: il ladro si siede lì (${robber ? "(" + robber + ")" : ""}). Quando la polizia si sposta, il ladro passa a un altro elemento non colpito: due elementi si toccano e sono connessi, quindi c’è sempre un cammino che evita ${K("X_{i-1}\\cap X_i")} (Lemma 4.18: ${K("\\mathrm{bn}\\le\\mathrm{cn}")}).`;
    }
    build();
  };

  /* =====================================================================
     10. flaps — partial (<k)-decompositions and k-flaps
     ===================================================================== */
  D["flaps"] = function (root) {
    frame(root, "Decomposizioni parziali e k-flap",
      "Una <b>partial (&lt;k)-decomposition</b> è una TD in cui tutte le bag <i>interne</i> hanno ≤ k vertici; le foglie possono essere grandi. Se una foglia ℓ (vicina di t) ha |β(ℓ)| &gt; k, l’insieme β(ℓ) \\ β(t) è un <b class='magenta'>k-flap</b>: un pezzo di grafo “ancora da decomporre”, dove il ladro può rifugiarsi.");
    const G = mkGraph({ 1: [200, 98], 2: [288, 98], 4: [220, 166], 5: [312, 166], 7: [175, 236], 6: [266, 236], 3: [222, 302] }, "1-2 1-4 2-4 2-5 4-5 4-7 4-6 5-6 3-6", (x) => (x - 175) * 2 + 50, (y) => (y - 98) * 1.35 + 35);
    const STAGES = {
      p1: { k: 3, bags: { c: ["2", "4", "5"], l1: ["1", "2", "4", "7"], l2: ["3", "4", "5", "6"] }, edges: [["c", "l1"], ["c", "l2"]], pos: { c: { x: 195, y: 70 }, l1: { x: 100, y: 200 }, l2: { x: 290, y: 200 } } },
      p2: { k: 3, bags: { c: ["2", "4", "5"], a: ["1", "2", "4"], b: ["4", "7"], d: ["4", "5", "6"], e: ["3", "6"] }, edges: [["c", "a"], ["c", "b"], ["c", "d"], ["d", "e"]], pos: { c: { x: 195, y: 60 }, a: { x: 80, y: 160 }, b: { x: 195, y: 160 }, d: { x: 310, y: 160 }, e: { x: 310, y: 260 } } },
    };
    let stage = "p1", S = new Set(["4", "5"]);
    const c1 = controls(root);
    const bt = {};
    [["p1", "1 · partial (<3)-decomposition"], ["p2", "2 · raffinata: niente flap"], ["ex", "3 · Esempio 4.22: da un separatore"]].forEach(([s, l]) => {
      bt[s] = button(c1, l, () => { stage = s; Object.values(bt).forEach((b) => b.classList.remove("active")); bt[s].classList.add("active"); render(); });
    });
    bt.p1.classList.add("active");
    const row = GL.h("div", { class: "demo-row" }, root);
    const colL = GL.h("div", { class: "col" }, row), colR = GL.h("div", { class: "col" }, row);
    const hL = holder(colL), hR = holder(colR);
    const info = infoBox(root);
    function render() {
      hL.innerHTML = ""; hR.innerHTML = "";
      const sL = GL.svg(hL, 370, 330);
      const H = GL.drawGraph(sL, G, { r: 13, onNode: (v) => { if (stage !== "ex") return; S.has(v) ? S.delete(v) : S.add(v); render(); } });
      let td, k;
      if (stage === "ex") {
        k = S.size;
        const comps = GL.components(GL.adj(Object.keys(G.nodes), G.edges), S);
        const bags = { c: [...S].sort() }, edges = [], pos = { c: { x: 195, y: 60 } };
        comps.forEach((c, i) => { bags["l" + i] = [...c, ...S].sort((a, b) => a - b); edges.push(["c", "l" + i]); pos["l" + i] = { x: comps.length === 1 ? 195 : 60 + (270 * i) / (comps.length - 1), y: 200 }; });
        td = { tree: { nodes: pos, edges }, bags };
        S.forEach((v) => H.nodeClass(v, "on c-green"));
      } else {
        const st = STAGES[stage]; k = st.k;
        td = { tree: { nodes: st.pos, edges: st.edges }, bags: st.bags };
      }
      const sR = GL.svg(hR, 390, 330);
      const T = GL.drawTD(sR, td, { bagTip: (t) => `|β| = ${td.bags[t].length}` });
      const tids = Object.keys(td.bags);
      const deg = {}; tids.forEach((t) => (deg[t] = 0)); td.tree.edges.forEach(([a, b]) => { deg[a]++; deg[b]++; });
      const flaps = [];
      tids.forEach((t) => {
        if (tids.length > 1 && deg[t] === 1 && td.bags[t].length > k) {
          const nb = td.tree.edges.find(([a, b]) => a === t || b === t);
          const par = nb[0] === t ? nb[1] : nb[0];
          const fl = td.bags[t].filter((x) => !td.bags[par].includes(x));
          flaps.push({ t, fl });
        }
      });
      const inner = tids.filter((t) => !(tids.length > 1 && deg[t] === 1));
      const pt1 = inner.every((t) => td.bags[t].length - 1 < k);
      const pt2 = tids.some((t) => td.bags[t].length - 1 < k);
      flaps.forEach((f, i) => {
        const col = ["c-magenta", "c-violet", "c-orange", "c-teal"][i % 4];
        T.bagClass(f.t, "on " + col);
        GL.hull(sL, G, f.fl, col + " filled", 18);
      });
      const chk = GL.checkTD(G, td);
      let msg = `k = ${k}. (PT.1) bag interne con ${K("|\\beta(t)|-1<k")}: ${pt1 ? "<span class='ok'>✓</span>" : "<span class='bad'>✗</span>"} · (PT.2) esiste una bag piccola: ${pt2 ? "<span class='ok'>✓</span>" : "<span class='bad'>✗</span>"} · TD valida: ${chk.ok ? "<span class='ok'>✓</span>" : "<span class='bad'>✗</span>"}<br>`;
      if (flaps.length) msg += `${k}-flap: ` + flaps.map((f) => K(setFmt(f.fl))).join(", ") + ` (le foglie colorate hanno più di ${k} vertici).`;
      else msg += `<b>Nessun ${k}-flap</b> ⇒ per l’Osservazione 4.21 è una vera tree decomposition di width ${K("<" + k)} (qui width ${chk.width}).`;
      if (stage === "ex") msg += `<br>Esempio 4.22: con ${K("S=" + setFmt([...S].sort()))} (verde, clicca per cambiarlo) la stella con centro S e foglie ${K("V(C_i)\\cup S")} ha come ${k}-flap esattamente le <b>componenti di G − S</b>: gli spazi di fuga del ladro se la polizia occupa S.`;
      if (stage === "p1") msg += `<br>Idea del Lemma 4.24: se tw(G) ≥ k, <i>ogni</i> partial (&lt;k)-decomposition ha un k-flap; scegliendo bene i flap (chiusi verso l’alto, minimali) si ottiene un bramble di ordine &gt; k.`;
      info.innerHTML = msg;
    }
    render();
  };
})();
