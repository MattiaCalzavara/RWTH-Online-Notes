/* =========================================================================
   demos-ch1.js — interactive demos for Chapter 1 (tree decompositions,
   simplicial decompositions, chordal graphs, elimination orders) and the
   tree-width playground.
   Requires: graphlib.js (window.GL), KaTeX (optional, window.katex).
   Registers: td-basics, td-builder, helly, small-td, simplicial-sum,
              chordal, elimination, playground.
   ========================================================================= */
(function () {
  "use strict";
  const D = (window.DEMOS = window.DEMOS || {});
  const ek = GL.ek;

  /* ------------------------------------------------------------------ */
  /* helpers                                                             */
  /* ------------------------------------------------------------------ */
  const COL = {
    red: "#cc071e", blue: "#1e88e5", dblue: "#00549f", green: "#00965e", orange: "#f08c00",
    magenta: "#e30066", lime: "#bdcd00", teal: "#0098a1", violet: "#7a6fac", yellow: "#ffd54a", gray: "#9aa3ae",
  };
  const natCmp = (a, b) => {
    const x = +a, y = +b;
    if (!isNaN(x) && !isNaN(y)) return x - y;
    return String(a).localeCompare(String(b));
  };
  const sortV = (a) => [...a].map(String).sort(natCmp);
  const fmtSet = (a) => { const s = sortV(a); return s.length ? "{" + s.join(", ") + "}" : "∅"; };
  const tex = (s) => (window.katex ? window.katex.renderToString(s, { throwOnError: false }) : s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (n) => Math.floor(Math.random() * n);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const subset = (A, B) => { const S = new Set(B); return [...A].every((x) => S.has(x)); };

  function header(root, title, help) {
    GL.h("div", { class: "demo-title", text: title }, root);
    if (help) GL.h("div", { class: "demo-help", html: help }, root);
  }
  const controls = (root) => GL.h("div", { class: "demo-controls" }, root);
  const btn = (p, label, onclick, cls) => GL.h("button", { class: "btn" + (cls ? " " + cls : ""), html: label, onclick }, p);
  const infoBox = (root) => GL.h("div", { class: "demo-info" }, root);
  function stat(p, label) {
    const s = GL.h("span", { class: "stat", html: label + " <b>–</b>" }, p);
    return (v) => { s.querySelector("b").innerHTML = v; };
  }
  function twoCols(root) {
    const r = GL.h("div", { class: "demo-row" }, root);
    return [GL.h("div", { class: "col" }, r), GL.h("div", { class: "col" }, r), r];
  }

  /** translucent "blob" around points+segments (uniform tint thanks to group opacity) */
  function blob(layer, pts, segs, color, w = 34, op = 0.2) {
    const g = GL.el("g", { opacity: op, class: "ch1-blob" }, layer);
    for (const [p, q] of segs) GL.el("line", { x1: p.x, y1: p.y, x2: q.x, y2: q.y, stroke: color, "stroke-width": w, "stroke-linecap": "round" }, g);
    for (const p of pts) GL.el("circle", { cx: p.x, cy: p.y, r: w / 2, fill: color }, g);
    return g;
  }
  /** blob around the induced subgraph on ids */
  function vBlob(layer, pos, edges, ids, color, w, op) {
    const S = new Set([...ids].map(String));
    const pts = [...S].map((i) => pos[i]).filter(Boolean);
    const segs = edges.filter(([a, b]) => S.has(String(a)) && S.has(String(b))).map(([a, b]) => [pos[a], pos[b]]);
    return blob(layer, pts, segs, color, w, op);
  }

  /* --- adjacency helpers (plain objects of Sets) --- */
  function adjOf(ids, edges) {
    const A = {};
    for (const v of ids) A[v] = new Set();
    for (const [a, b] of edges) { A[a].add(b); A[b].add(a); }
    return A;
  }
  function cloneAdj(A) { const B = {}; for (const k in A) B[k] = new Set(A[k]); return B; }

  /* --- elimination & tree decompositions --- */
  /** Eliminate vertices along `order`. Returns steps [{v, N:[...], fill:[[a,b]]}] */
  function eliminate(adj, order) {
    const A = cloneAdj(adj), steps = [];
    for (const v of order) {
      const N = sortV(A[v]);
      const fill = [];
      for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
        const a = N[i], b = N[j];
        if (!A[a].has(b)) { fill.push([a, b]); A[a].add(b); A[b].add(a); }
      }
      for (const w of N) A[w].delete(v);
      delete A[v];
      steps.push({ v, N, fill });
    }
    return steps;
  }
  /** Tree decomposition induced by an elimination order (bag(v) = {v} ∪ N⁺(v)). */
  function tdFromOrder(adj, order) {
    const steps = eliminate(adj, order);
    const pos = {}; order.forEach((v, i) => (pos[v] = i));
    const ids = order.map((v) => "b" + v), bags = {}, edges = [], roots = [];
    let width = -1, fillCount = 0;
    for (const s of steps) {
      bags["b" + s.v] = [s.v, ...s.N];
      width = Math.max(width, s.N.length);
      fillCount += s.fill.length;
      if (s.N.length) {
        let p = s.N[0];
        for (const w of s.N) if (pos[w] < pos[p]) p = w;
        edges.push(["b" + p, "b" + s.v]);
      } else roots.push("b" + s.v);
    }
    // a disconnected graph gives a forest: chain the roots
    for (let i = 0; i + 1 < roots.length; i++) edges.push([roots[roots.length - 1], roots[i]]);
    return { td: { ids, edges, bags }, steps, width, fillCount, root: roots[roots.length - 1] };
  }
  /** Contract tree edges tu with β(t) ⊆ β(u) until small (Lemma 1.8). Returns new td and log. */
  function makeSmall(td, keepPref) {
    let ids = td.ids.slice(), edges = td.edges.map((e) => e.slice()), bags = Object.assign({}, td.bags);
    const log = [];
    for (;;) {
      const pair = findContractible({ ids, edges, bags }, keepPref);
      if (!pair) break;
      const [t, u] = pair;
      log.push([t, u]);
      ({ ids, edges } = contract({ ids, edges }, t, u));
      delete bags[t];
    }
    return { td: { ids, edges, bags }, log };
  }
  function findContractible(td, keepPref) {
    let fallback = null;
    for (const [a, b] of td.edges) {
      const A = td.bags[a] || [], B = td.bags[b] || [];
      const ab = subset(A, B), ba = subset(B, A);
      if (ab && ba) {
        // equal bags: keep the preferred one (root)
        return keepPref === a ? [b, a] : [a, b];
      }
      if (ab) return [a, b];
      if (ba) return [b, a];
    }
    return fallback;
  }
  function contract(td, t, u) {
    const ids = td.ids.filter((x) => x !== t);
    const seen = new Set(), edges = [];
    for (const [a, b] of td.edges) {
      if ((a === t && b === u) || (a === u && b === t)) continue;
      let x = a === t ? u : a, y = b === t ? u : b;
      if (x === y) continue;
      const k = ek(x, y);
      if (seen.has(k)) continue;
      seen.add(k); edges.push([x, y]);
    }
    return { ids, edges };
  }

  /* --- tree layout that also returns the canvas size --- */
  function bagLabel(bag) { return sortV(bag).join(", ") || "∅"; }
  function bagWidth(label) { return Math.max(28, label.length * 6.9 + 16); }
  function layoutTree(td, root, o = {}) {
    const adj = {}; for (const id of td.ids) adj[id] = [];
    for (const [a, b] of td.edges) { adj[a].push(b); adj[b].push(a); }
    if (!(root in adj)) root = td.ids[0];
    const depth = { [root]: 0 }, ch = { [root]: [] }, q = [root];
    while (q.length) {
      const u = q.shift();
      for (const v of adj[u]) if (!(v in depth)) { depth[v] = depth[u] + 1; ch[v] = []; ch[u].push(v); q.push(v); }
    }
    for (const id of td.ids) if (!(id in depth)) { depth[id] = 0; ch[id] = []; } // safety
    let maxW = 0;
    for (const id of td.ids) maxW = Math.max(maxW, o.labelW ? o.labelW(id) : bagWidth(bagLabel(td.bags[id] || [])));
    const dx = maxW + (o.gap || 14), dy = o.dy || 58, padX = o.padX || 24, padY = o.padY || 30;
    let leaf = 0; const xs = {};
    const place = (u) => {
      if (!ch[u].length) { xs[u] = leaf++; return; }
      ch[u].forEach(place);
      xs[u] = (xs[ch[u][0]] + xs[ch[u][ch[u].length - 1]]) / 2;
    };
    place(root);
    for (const id of td.ids) if (!(id in xs)) xs[id] = leaf++;
    const maxD = Math.max(0, ...Object.values(depth));
    const width = Math.max(o.minW || 320, (leaf - 1) * dx + maxW + 2 * padX);
    const height = Math.max(o.minH || 150, maxD * dy + 2 * padY);
    const x0 = (width - (leaf - 1) * dx) / 2, y0 = (height - maxD * dy) / 2;
    const pos = {};
    for (const id of td.ids) pos[id] = { x: x0 + xs[id] * dx, y: y0 + depth[id] * dy };
    return { pos, width, height, root };
  }

  /* --- TreeView: draws a tree decomposition with bag boxes; supports animation --- */
  function TreeView(svg, opts = {}) {
    const L = svg.layers;
    const V = { svg, bagEls: {}, edgeEls: {}, pos: {}, td: null };
    V.draw = function (td, pos) {
      L.edge.innerHTML = ""; L.node.innerHTML = ""; L.hull.innerHTML = "";
      V.bagEls = {}; V.edgeEls = {}; V.td = td; V.pos = {};
      for (const k in pos) V.pos[k] = { x: pos[k].x, y: pos[k].y };
      for (const [s, t] of td.edges) {
        const ln = GL.el("line", { class: "gl-tree-edge" }, L.edge);
        let hit = null;
        if (opts.onEdge || opts.onEdgeHover) {
          hit = GL.el("line", { class: "gl-tree-edge hit" }, L.edge);
          if (opts.onEdge) hit.addEventListener("click", (e) => { e.stopPropagation(); opts.onEdge(s, t); });
          if (opts.onEdgeHover) {
            hit.addEventListener("mouseenter", () => opts.onEdgeHover(s, t));
            hit.addEventListener("mouseleave", () => opts.onEdgeHover(null));
          }
        }
        V.edgeEls[ek(s, t)] = { ln, hit, s, t };
      }
      for (const id of td.ids) {
        const g = GL.el("g", { class: "gl-bag" }, L.node);
        const bag = td.bags[id] || [];
        const segs = opts.format ? opts.format(id, bag) : [[bagLabel(bag), ""]];
        const len = segs.reduce((a, s) => a + s[0].length, 0);
        const w = Math.max(28, len * 6.9 + 16), h = 24;
        GL.el("rect", { x: -w / 2, y: -h / 2, width: w, height: h, class: "under" }, g);
        GL.el("rect", { x: -w / 2, y: -h / 2, width: w, height: h }, g);
        const t = GL.el("text", {}, g);
        for (const [txt, cls] of segs) GL.el("tspan", { class: cls || "", text: txt }, t);
        if (opts.showIds) GL.el("text", { class: "tid", x: -w / 2 - 4, y: 4, text: opts.idLabel ? opts.idLabel(id) : id }, g);
        g.w = w; g.h = h; g.dataset.id = id;
        if (opts.onBag) g.addEventListener("click", (e) => { e.stopPropagation(); opts.onBag(id, e); });
        if (opts.onBagHover) {
          g.addEventListener("mouseenter", () => opts.onBagHover(id));
          g.addEventListener("mouseleave", () => opts.onBagHover(null));
        }
        V.bagEls[id] = g;
      }
      V.update();
    };
    V.update = function () {
      for (const id in V.bagEls) { const p = V.pos[id]; if (p) V.bagEls[id].setAttribute("transform", `translate(${p.x},${p.y})`); }
      for (const k in V.edgeEls) {
        const { ln, hit, s, t } = V.edgeEls[k], A = V.pos[s], B = V.pos[t];
        if (!A || !B) continue;
        for (const l of [ln, hit]) if (l) { l.setAttribute("x1", A.x); l.setAttribute("y1", A.y); l.setAttribute("x2", B.x); l.setAttribute("y2", B.y); }
      }
    };
    V.animate = function (newPos, ms = 550, fade = []) {
      const from = {}; for (const k in V.pos) from[k] = { ...V.pos[k] };
      const t0 = performance.now();
      return new Promise((res) => {
        const frame = (now) => {
          const k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          for (const id in from) {
            const to = newPos[id] || from[id];
            V.pos[id] = { x: from[id].x + (to.x - from[id].x) * e, y: from[id].y + (to.y - from[id].y) * e };
          }
          for (const id of fade) if (V.bagEls[id]) V.bagEls[id].style.opacity = String(1 - e);
          V.update();
          if (k < 1) requestAnimationFrame(frame); else res();
        };
        requestAnimationFrame(frame);
      });
    };
    V.cls = (id, c) => { if (V.bagEls[id]) V.bagEls[id].setAttribute("class", "gl-bag " + (c || "")); };
    V.edgeCls = (s, t, c) => { const e = V.edgeEls[ek(s, t)]; if (e) e.ln.setAttribute("class", "gl-tree-edge " + (c || "")); };
    V.reset = () => {
      for (const id in V.bagEls) V.bagEls[id].setAttribute("class", "gl-bag");
      for (const k in V.edgeEls) V.edgeEls[k].ln.setAttribute("class", "gl-tree-edge");
      L.hull.innerHTML = ""; L.top.innerHTML = "";
    };
    V.blob = (ids, color, pad = 9, op = 0.2) => {
      const S = new Set(ids);
      const g = GL.el("g", { opacity: op }, L.hull);
      for (const id of S) {
        const p = V.pos[id], b = V.bagEls[id];
        if (!p || !b) continue;
        GL.el("rect", { x: p.x - b.w / 2 - pad, y: p.y - b.h / 2 - pad, width: b.w + 2 * pad, height: b.h + 2 * pad, rx: pad + 5, fill: color }, g);
      }
      for (const [s, t] of V.td.edges) if (S.has(s) && S.has(t)) {
        const a = V.pos[s], c = V.pos[t];
        GL.el("line", { x1: a.x, y1: a.y, x2: c.x, y2: c.y, stroke: color, "stroke-width": 24 + 2 * pad, "stroke-linecap": "round" }, g);
      }
      return g;
    };
    return V;
  }
  /** create (or recreate) an SVG for a TD inside container and draw it */
  function drawTDin(container, td, root, opts = {}, lopts = {}) {
    container.innerHTML = "";
    const lay = layoutTree(td, root, lopts);
    const svg = GL.svg(container, lay.width, lay.height);
    const V = TreeView(svg, opts);
    V.draw(td, lay.pos);
    V.layout = lay;
    return V;
  }
  const tdForCheck = (td) => ({ tree: { nodes: Object.fromEntries(td.ids.map((i) => [i, {}])), edges: td.edges }, bags: td.bags });
  const graphObj = (pos, edges) => ({ nodes: pos, edges });

  /* ------------------------------------------------------------------ */
  /* Generic graph editor (used by chordal + playground)                 */
  /* ------------------------------------------------------------------ */
  function GraphEditor(parent, o = {}) {
    const W = o.w || 460, Hh = o.h || 340;
    const svg = GL.svg(parent, W, Hh);
    svg.classList.add("ch1-editor");
    const bg = GL.el("rect", { x: 0, y: 0, width: W, height: Hh, fill: "transparent" });
    svg.insertBefore(bg, svg.firstChild);
    const E = {
      svg, W, H: Hh, nodes: {}, edges: new Set(), sel: null, del: false, next: 1, deco: null,
      onChange: o.onChange || (() => {}), onHover: o.onHover || (() => {}), nodeEls: {}, edgeEls: {},
    };
    E.ids = () => Object.keys(E.nodes).sort(natCmp);
    E.edgeList = () => [...E.edges].map((k) => k.split("|"));
    E.adj = () => adjOf(E.ids(), E.edgeList());
    E.set = (nodes, edges) => {
      E.nodes = {};
      for (const id in nodes) E.nodes[String(id)] = { x: nodes[id].x, y: nodes[id].y };
      E.edges = new Set(edges.map(([a, b]) => ek(String(a), String(b))));
      E.next = 1 + Math.max(0, ...Object.keys(E.nodes).map((x) => +x || 0));
      E.sel = null;
      E.render(); E.onChange();
    };
    E.render = () => {
      const L = svg.layers;
      L.edge.innerHTML = ""; L.node.innerHTML = ""; L.hull.innerHTML = ""; L.top.innerHTML = "";
      E.nodeEls = {}; E.edgeEls = {};
      for (const k of E.edges) {
        const [a, b] = k.split("|"), A = E.nodes[a], B = E.nodes[b];
        E.edgeEls[k] = GL.el("line", { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: "gl-edge" }, L.edge);
        const hit = GL.el("line", { x1: A.x, y1: A.y, x2: B.x, y2: B.y, stroke: "transparent", "stroke-width": 10, style: "cursor:pointer" }, L.edge);
        hit.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (E.del || ev.shiftKey || ev.altKey) { E.edges.delete(k); E.render(); E.onChange(); }
        });
        E.edgeEls[k].hit = hit;
      }
      for (const id of E.ids()) {
        const n = E.nodes[id];
        const g = GL.el("g", { class: "gl-node", transform: `translate(${n.x},${n.y})` }, L.node);
        GL.el("circle", { r: 13 }, g);
        GL.el("text", { text: id }, g);
        g.addEventListener("pointerdown", (ev) => startDrag(ev, id));
        g.addEventListener("mouseenter", () => E.onHover(id));
        g.addEventListener("mouseleave", () => E.onHover(null));
        E.nodeEls[id] = g;
      }
      if (E.deco) E.deco(E);
      if (E.sel && E.nodeEls[E.sel]) E.nodeEls[E.sel].classList.add("sel");
    };
    E.nodeCls = (id, c) => { const g = E.nodeEls[id]; if (g) g.setAttribute("class", "gl-node " + (c || "") + (E.sel === id ? " sel" : "")); };
    E.edgeCls = (a, b, c) => { const e = E.edgeEls[ek(a, b)]; if (e) e.setAttribute("class", "gl-edge " + (c || "")); };
    E.resetCls = () => {
      for (const id in E.nodeEls) E.nodeCls(id, "");
      for (const k in E.edgeEls) E.edgeEls[k].setAttribute("class", "gl-edge");
      svg.layers.hull.innerHTML = ""; svg.layers.top.innerHTML = "";
    };
    let drag = null;
    function toSvg(ev) {
      const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY;
      return p.matrixTransform(svg.getScreenCTM().inverse());
    }
    function startDrag(ev, id) {
      ev.stopPropagation(); ev.preventDefault();
      const p = toSvg(ev);
      drag = { id, x0: p.x, y0: p.y, moved: false, shift: ev.shiftKey || ev.altKey };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp, { once: true });
    }
    function onMove(ev) {
      if (!drag) return;
      const p = toSvg(ev);
      if (!drag.moved && Math.hypot(p.x - drag.x0, p.y - drag.y0) < 4) return;
      drag.moved = true;
      const n = E.nodes[drag.id];
      n.x = clamp(p.x, 15, W - 15); n.y = clamp(p.y, 15, Hh - 15);
      E.nodeEls[drag.id].setAttribute("transform", `translate(${n.x},${n.y})`);
      for (const k in E.edgeEls) {
        const [a, b] = k.split("|");
        if (a !== drag.id && b !== drag.id) continue;
        const A = E.nodes[a], B = E.nodes[b];
        for (const l of [E.edgeEls[k], E.edgeEls[k].hit]) { l.setAttribute("x1", A.x); l.setAttribute("y1", A.y); l.setAttribute("x2", B.x); l.setAttribute("y2", B.y); }
      }
    }
    function onUp() {
      window.removeEventListener("pointermove", onMove);
      const d = drag; drag = null;
      if (!d) return;
      if (d.moved) { E.render(); return; }
      nodeClick(d.id, d.shift);
    }
    function nodeClick(id, shift) {
      if (E.del || shift) {
        delete E.nodes[id];
        for (const k of [...E.edges]) { const [a, b] = k.split("|"); if (a === id || b === id) E.edges.delete(k); }
        if (E.sel === id) E.sel = null;
        E.onHover(null); E.render(); E.onChange(); return;
      }
      if (E.sel === null) { E.sel = id; E.render(); return; }
      if (E.sel === id) { E.sel = null; E.render(); return; }
      const k = ek(E.sel, id);
      if (E.edges.has(k)) E.edges.delete(k); else E.edges.add(k);
      E.sel = null; E.render(); E.onChange();
    }
    bg.addEventListener("click", (ev) => {
      if (E.sel !== null) { E.sel = null; E.render(); return; }
      if (E.del) return;
      if (o.maxN && Object.keys(E.nodes).length >= o.maxN) return;
      const p = toSvg(ev);
      const id = String(E.next++);
      E.nodes[id] = { x: clamp(p.x, 15, W - 15), y: clamp(p.y, 15, Hh - 15) };
      E.render(); E.onChange();
    });
    return E;
  }

  /* --- chordality --- */
  function mcsOrder(ids, adj) {
    const wgt = {}, done = new Set(), order = [];
    for (const v of ids) wgt[v] = 0;
    for (let i = 0; i < ids.length; i++) {
      let best = null;
      for (const v of ids) if (!done.has(v) && (best === null || wgt[v] > wgt[best])) best = v;
      order.push(best); done.add(best);
      for (const w of adj[best]) if (!done.has(w)) wgt[w]++;
    }
    return order;
  }
  function isPEO(adj, peo) {
    const pos = {}; peo.forEach((v, i) => (pos[v] = i));
    for (const v of peo) {
      const later = [...adj[v]].filter((w) => pos[w] > pos[v]);
      for (let i = 0; i < later.length; i++) for (let j = i + 1; j < later.length; j++) if (!adj[later[i]].has(later[j])) return false;
    }
    return true;
  }
  /** shortest chordless cycle of length ≥ 4, or null */
  function chordlessCycle(ids, adj) {
    let best = null;
    for (const v of ids) {
      const N = sortV(adj[v]);
      for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
        const a = N[i], b = N[j];
        if (adj[a].has(b)) continue;
        const banned = new Set([v, ...N]); banned.delete(a); banned.delete(b);
        const prev = { [a]: null }, q = [a];
        while (q.length) {
          const u = q.shift();
          if (u === b) break;
          for (const w of adj[u]) if (!banned.has(w) && !(w in prev)) { prev[w] = u; q.push(w); }
        }
        if (!(b in prev)) continue;
        const path = []; for (let x = b; x !== null; x = prev[x]) path.unshift(x);
        const cyc = [v, ...path];
        if (!best || cyc.length < best.length) best = cyc;
      }
    }
    return best;
  }
  function isChordal(ids, adj) {
    const peo = mcsOrder(ids, adj).reverse();
    return { chordal: isPEO(adj, peo), peo };
  }

  /* ================================================================== */
  /* 1. td-basics                                                        */
  /* ================================================================== */
  const EX = {
    nodes: { 1: { x: 70, y: 45 }, 2: { x: 200, y: 45 }, 4: { x: 95, y: 125 }, 5: { x: 225, y: 125 }, 7: { x: 45, y: 205 }, 6: { x: 170, y: 205 }, 3: { x: 120, y: 268 } },
    edges: [["1", "2"], ["1", "4"], ["2", "4"], ["2", "5"], ["4", "5"], ["4", "7"], ["4", "6"], ["5", "6"], ["6", "3"]],
  };
  const EX_TD = () => ({
    ids: ["t1", "t2", "t3", "t4", "t5"],
    edges: [["t1", "t2"], ["t1", "t3"], ["t1", "t4"], ["t4", "t5"]],
    bags: { t1: ["2", "4", "5"], t2: ["1", "2", "4"], t3: ["4", "7"], t4: ["4", "5", "6"], t5: ["6", "3"] },
  });

  D["td-basics"] = function (root) {
    header(root, "Tree decomposition: bag, β⁻¹(v), coni e separatori",
      "Passa il mouse su <b>vertici</b>, <b>archi</b> o <b>bag</b>. Clicca un <b>arco dell’albero</b> per vedere i coni " +
      "<span class='red'>γ(t,s)</span>, <span class='sky'>γ(s,t)</span> e il separatore <span class='green'>σ(st)</span> (come a pag. 1.10). " +
      "Con le modalità puoi scegliere un insieme X ⊆ V(G) o S ⊆ V(T).");
    const ctr = controls(root);
    const modeBtns = {};
    const setMode = (m) => { mode = m; pin = null; X.clear(); S.clear(); for (const k in modeBtns) modeBtns[k].classList.toggle("active", k === m); paint(); };
    modeBtns.explore = btn(ctr, "Esplora", () => setMode("explore"), "active");
    modeBtns.X = btn(ctr, "Scegli X ⊆ V(G)", () => setMode("X"));
    modeBtns.S = btn(ctr, "Scegli S ⊆ V(T)", () => setMode("S"));
    btn(ctr, "Azzera", () => setMode(mode));
    const td = EX_TD();
    const chk = GL.checkTD(EX, tdForCheck(td));
    stat(ctr, "width")(chk.width); stat(ctr, "adhesion")(chk.adhesion); stat(ctr, "bag")(td.ids.length);

    const [c1, c2] = twoCols(root);
    GL.h("div", { class: "ch1-panel-title", text: "Grafo G" }, c1);
    GL.h("div", { class: "ch1-panel-title", text: "Tree decomposition (T, β)" }, c2);
    const gs = GL.svg(c1, 290, 300);
    const ts = GL.svg(c2, 400, 300);
    const info = infoBox(root);
    const adj = adjOf(Object.keys(EX.nodes), EX.edges);

    let mode = "explore", hover = null, pin = null;
    const X = new Set(), S = new Set();

    const H = GL.drawGraph(gs, EX, {
      onNode: (id) => { if (mode === "X") { X.has(id) ? X.delete(id) : X.add(id); paint(); } },
      onEdge: () => {},
    });
    for (const id in H.nodeEls) {
      H.nodeEls[id].addEventListener("mouseenter", () => { hover = { type: "v", id }; paint(); });
      H.nodeEls[id].addEventListener("mouseleave", () => { hover = null; paint(); });
    }
    for (const [a, b] of EX.edges) {
      const hit = H.edgeEls[ek(a, b)].hit;
      hit.addEventListener("mouseenter", () => { hover = { type: "e", a, b }; paint(); });
      hit.addEventListener("mouseleave", () => { hover = null; paint(); });
    }
    const TV = TreeView(ts, {
      showIds: true,
      onBag: (id) => { if (mode === "S") { S.has(id) ? S.delete(id) : S.add(id); paint(); } },
      onBagHover: (id) => { hover = id ? { type: "b", id } : null; paint(); },
      onEdge: (s, t) => { if (mode !== "explore") setMode("explore"); pin = pin && pin.s === s && pin.t === t ? null : { s, t }; paint(); },
    });
    TV.draw(td, { t1: { x: 200, y: 55 }, t2: { x: 75, y: 150 }, t3: { x: 200, y: 150 }, t4: { x: 325, y: 150 }, t5: { x: 325, y: 245 } });
    ts.addEventListener("click", () => { if (pin) { pin = null; paint(); } });
    gs.addEventListener("click", (e) => { if (pin && e.target.tagName === "svg") { pin = null; paint(); } });

    const occ = (v) => td.ids.filter((t) => td.bags[t].includes(v));
    const tName = (t) => "<b>" + t + "</b>";

    function paint() {
      H.reset(); TV.reset(); GL.clearHulls(gs);
      if (mode === "X") return paintX();
      if (mode === "S") return paintS();
      if (pin) return paintCones(pin.s, pin.t);
      if (!hover) {
        info.innerHTML = "Ogni arco di G sta in qualche bag <b>(T.1)</b> e, per ogni vertice v, le bag che contengono v formano un " +
          "sottoalbero <b>non vuoto e connesso</b> <b>(T.2)</b>. Width = max |β(t)| − 1 = <b>" + chk.width + "</b>, adhesion = max |σ(e)| = <b>" + chk.adhesion + "</b>.";
        return;
      }
      if (hover.type === "v") {
        const v = hover.id, O = occ(v);
        H.nodeClass(v, "c-red on");
        for (const t of O) TV.cls(t, "c-red on");
        TV.blob(O, COL.red);
        info.innerHTML = `Il vertice <b>${v}</b> compare in ${O.length} bag: β⁻¹(${v}) = {${O.map(tName).join(", ")}}. ` +
          `È <b>non vuoto</b> e <b>connesso</b> in T <span class="ok">✓</span> (T.2)` +
          (O.length > 1 ? ` — le bag formano un sottoalbero, non “isole” separate.` : `.`);
      } else if (hover.type === "b") {
        const t = hover.id, B = td.bags[t];
        for (const v of B) H.nodeClass(v, "c-blue on");
        const inside = EX.edges.filter(([a, b]) => B.includes(a) && B.includes(b));
        for (const [a, b] of inside) H.edgeClass(a, b, "c-blue");
        vBlob(gs.layers.hull, EX.nodes, EX.edges, B, COL.blue, 36, 0.18);
        TV.cls(t, "c-blue on");
        info.innerHTML = `β(${tName(t)}) = ${fmtSet(B)}: |β(${t})| = ${B.length}, contribuisce ${B.length - 1} alla width. ` +
          `Archi coperti da questa bag: ${inside.length ? inside.map(([a, b]) => a + b).join(", ") : "nessuno"}.`;
      } else if (hover.type === "e") {
        const { a, b } = hover;
        H.edgeClass(a, b, "c-green"); H.nodeClass(a, "c-green on"); H.nodeClass(b, "c-green on");
        const cov = td.ids.filter((t) => td.bags[t].includes(a) && td.bags[t].includes(b));
        for (const t of cov) TV.cls(t, "c-green on");
        info.innerHTML = `L’arco <b>${a}${b}</b> è contenuto in ${cov.map((t) => "β(" + tName(t) + ") = " + fmtSet(td.bags[t])).join(" e in ")} <span class="ok">✓</span> (T.1).`;
      }
    }
    function paintCones(s, t) {
      const Tst = GL.treeSide(td.edges, s, t), Tts = GL.treeSide(td.edges, t, s);
      const gst = new Set(Tst.flatMap((x) => td.bags[x])), gts = new Set(Tts.flatMap((x) => td.bags[x]));
      const sig = td.bags[s].filter((v) => td.bags[t].includes(v));
      TV.blob(Tts, COL.red, 10, 0.18); TV.blob(Tst, COL.blue, 10, 0.18);
      TV.edgeCls(s, t, "c-green");
      for (const x of Tts) TV.cls(x, "c-red"); for (const x of Tst) TV.cls(x, "c-blue");
      const ps = TV.pos[s], pt = TV.pos[t];
      GL.el("text", { x: ps.x + TV.bagEls[s].w / 2 + 10, y: ps.y + 5, class: "ch1-st", text: "s" }, ts.layers.top);
      GL.el("text", { x: pt.x + TV.bagEls[t].w / 2 + 10, y: pt.y + 5, class: "ch1-st", text: "t" }, ts.layers.top);
      vBlob(gs.layers.hull, EX.nodes, EX.edges, [...gts], COL.red, 40, 0.16);
      vBlob(gs.layers.hull, EX.nodes, EX.edges, [...gst], COL.blue, 30, 0.18);
      vBlob(gs.layers.hull, EX.nodes, EX.edges, sig, COL.green, 20, 0.45);
      for (const v in EX.nodes) {
        if (sig.includes(v)) H.nodeClass(v, "c-green on");
        else if (gts.has(v)) H.nodeClass(v, "c-red");
        else H.nodeClass(v, "c-blue");
      }
      const union = new Set([...gst, ...gts]);
      const inter = [...gst].filter((v) => gts.has(v));
      const comps = GL.components(adj, new Set(sig));
      const sepOK = comps.every((c) => c.every((v) => gts.has(v)) || c.every((v) => gst.has(v)));
      info.innerHTML =
        `Arco <b>st</b> = ${s}–${t}. <span class="red">T<sub>(t,s)</sub> = {${sortV(Tts).join(", ")}}</span>, <span class="sky">T<sub>(s,t)</sub> = {${sortV(Tst).join(", ")}}</span>.<br>` +
        `<span class="red">γ(t,s) = ${fmtSet(gts)}</span>, <span class="sky">γ(s,t) = ${fmtSet(gst)}</span>, <span class="green">σ(st) = β(s) ∩ β(t) = ${fmtSet(sig)}</span>.<br>` +
        `<b>Lemma 1.2</b>: (1) γ(s,t) ∪ γ(t,s) = ${fmtSet(union)} = V(G) ${union.size === 7 ? "<span class='ok'>✓</span>" : "<span class='bad'>✗</span>"} ` +
        `(2) γ(s,t) ∩ γ(t,s) = ${fmtSet(inter)} = σ(st) <span class="ok">✓</span> ` +
        `(3) G − σ(st) ha componenti ${comps.map(fmtSet).join(", ")}: nessuna mescola i due lati ${sepOK ? "<span class='ok'>✓ σ separa</span>" : "<span class='bad'>✗</span>"}.`;
    }
    function paintX() {
      for (const v of X) H.nodeClass(v, "c-orange on");
      const BX = td.ids.filter((t) => td.bags[t].some((v) => X.has(v)));
      for (const t of BX) TV.cls(t, "c-orange on");
      if (BX.length) TV.blob(BX, COL.orange);
      if (X.size) vBlob(gs.layers.hull, EX.nodes, EX.edges, [...X], COL.orange, 34, 0.2);
      const xConn = X.size ? GL.isConnectedSet(adj, [...X]) : false;
      const tAdj = GL.adj(td.ids, td.edges);
      const bConn = BX.length ? GL.isConnectedSet(tAdj, BX) : false;
      info.innerHTML = !X.size ? "Clicca i vertici di G per costruire X. Mostro <b>β⁻¹(X) = { t ∈ V(T) | X ∩ β(t) ≠ ∅ }</b>." :
        `X = ${fmtSet(X)} &nbsp;⇒&nbsp; β⁻¹(X) = {${BX.join(", ")}}.<br>` +
        `X connesso in G? <b>${xConn ? "sì" : "no"}</b>. β⁻¹(X) connesso in T? <b>${bConn ? "sì" : "no"}</b>. ` +
        (xConn ? `<span class="ok">✓ Corollario 1.3: X connesso ⇒ β⁻¹(X) connesso.</span>` :
          `(Il Corollario 1.3 vale solo per X connesso${bConn ? "; qui β⁻¹(X) è connesso comunque" : ": qui infatti β⁻¹(X) si spezza"}.)`);
    }
    function paintS() {
      for (const t of S) TV.cls(t, "c-magenta on");
      if (S.size) TV.blob([...S], COL.magenta);
      const BS = new Set([...S].flatMap((t) => td.bags[t]));
      for (const v of BS) H.nodeClass(v, "c-magenta on");
      if (BS.size) vBlob(gs.layers.hull, EX.nodes, EX.edges, [...BS], COL.magenta, 34, 0.18);
      info.innerHTML = !S.size ? "Clicca le bag per costruire S ⊆ V(T). Mostro <b>β(S) = ⋃<sub>t∈S</sub> β(t)</b>." :
        `S = {${[...S].join(", ")}} &nbsp;⇒&nbsp; β(S) = ${[...S].map((t) => fmtSet(td.bags[t])).join(" ∪ ")} = <b>${fmtSet(BS)}</b>.`;
    }
    paint();
  };

  /* ================================================================== */
  /* 2. td-builder                                                       */
  /* ================================================================== */
  function presetBuilder(key) {
    const P = (nodes, edges, ids, tedges, bags) => ({
      G: { nodes, edges: edges.map(([a, b]) => [String(a), String(b)]) },
      td: { ids, edges: tedges, bags: Object.fromEntries(Object.entries(bags).map(([k, v]) => [k, v.map(String)])) },
    });
    const path = (n) => { const ids = [], e = []; for (let i = 1; i <= n; i++) { ids.push("t" + i); if (i > 1) e.push(["t" + (i - 1), "t" + i]); } return [ids, e]; };
    if (key === "ex") { const t = EX_TD(); return P(EX.nodes, EX.edges, t.ids, t.edges, t.bags); }
    if (key === "tree") {
      return P({ 1: { x: 150, y: 35 }, 2: { x: 70, y: 105 }, 3: { x: 150, y: 105 }, 4: { x: 230, y: 105 }, 5: { x: 70, y: 175 }, 6: { x: 150, y: 175 }, 7: { x: 110, y: 240 }, 8: { x: 190, y: 240 } },
        [[1, 2], [1, 3], [1, 4], [2, 5], [3, 6], [6, 7], [6, 8]],
        ["t1", "t2", "t3", "t4", "t5", "t6", "t7"], [["t1", "t2"], ["t2", "t3"], ["t1", "t4"], ["t4", "t5"], ["t4", "t6"], ["t1", "t7"]],
        { t1: [1, 3], t2: [1, 2], t3: [2, 5], t4: [3, 6], t5: [6, 7], t6: [6, 8], t7: [1, 4] });
    }
    if (key === "c8fan" || key === "c8alt") {
      const pos = GL.circleLayout(["1", "2", "3", "4", "5", "6", "7", "8"], 150, 135, 105);
      const E = []; for (let i = 1; i <= 8; i++) E.push([i, (i % 8) + 1]);
      const [ids, te] = path(6);
      const bags = key === "c8fan"
        ? { t1: [1, 2, 3], t2: [1, 3, 4], t3: [1, 4, 5], t4: [1, 5, 6], t5: [1, 6, 7], t6: [1, 7, 8] }
        : { t1: [1, 2, 3], t2: [1, 3, 8], t3: [3, 4, 8], t4: [4, 7, 8], t5: [4, 5, 7], t6: [5, 6, 7] };
      return P(pos, E, ids, te, bags);
    }
    if (key === "k4") {
      return P({ 1: { x: 150, y: 40 }, 2: { x: 55, y: 215 }, 3: { x: 245, y: 215 }, 4: { x: 150, y: 145 } },
        [[1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]], ["t1"], [], { t1: [1, 2, 3, 4] });
    }
    if (key === "grid") {
      const pos = {}; let k = 1;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) pos[k++] = { x: 60 + 90 * c, y: 45 + 90 * r };
      const E = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const v = 3 * r + c + 1; if (c < 2) E.push([v, v + 1]); if (r < 2) E.push([v, v + 3]); }
      const [ids, te] = path(6);
      return P(pos, E, ids, te, { t1: [1, 2, 3, 4], t2: [2, 3, 4, 5], t3: [3, 4, 5, 6], t4: [4, 5, 6, 7], t5: [5, 6, 7, 8], t6: [6, 7, 8, 9] });
    }
    // "empty": example graph, one empty bag
    return P(EX.nodes, EX.edges, ["t1"], [], { t1: [] });
  }

  D["td-builder"] = function (root) {
    header(root, "Costruisci e verifica una tree decomposition",
      "Modifica le bag (vertici separati da virgola), aggiungi figli o elimina foglie: le proprietà <b>(T.1)</b> e <b>(T.2)</b> vengono verificate in tempo reale. " +
      "Archi scoperti lampeggiano in <span class='red'>rosso</span>; i vertici che violano (T.2) diventano rossi.");
    const ctr = controls(root);
    const sel = GL.h("select", {}, ctr);
    [["ex", "Grafo d’esempio (pag. 1.5)"], ["tree", "Albero (pag. 1.6)"], ["c8fan", "Ciclo C₈ — TD a ventaglio"], ["c8alt", "Ciclo C₈ — TD alternativa"],
      ["k4", "K₄ — decomposizione banale"], ["grid", "Griglia 3×3 — path decomposition"], ["empty", "Da zero (grafo d’esempio)"]]
      .forEach(([v, t]) => GL.h("option", { value: v, text: t }, sel));
    sel.addEventListener("change", () => load(sel.value));
    btn(ctr, "↺ Ripristina", () => load(sel.value));
    btn(ctr, "Rompi la (T.1)", breakT1);
    btn(ctr, "Rompi la (T.2)", breakT2);
    btn(ctr, "Rendi small", doSmall);
    const sW = stat(ctr, "width"), sA = stat(ctr, "adhesion"), sB = stat(ctr, "bag");

    const [c1, c2] = twoCols(root);
    GL.h("div", { class: "ch1-panel-title", text: "Grafo G" }, c1);
    GL.h("div", { class: "ch1-panel-title", text: "Albero T con le bag" }, c2);
    const gWrap = GL.h("div", {}, c1), tWrap = GL.h("div", {}, c2);
    const list = GL.h("div", { class: "ch1-baglist" }, root);
    const info = infoBox(root);

    let P, H, gs, TV, counter, selBag = null, hover = null, msg = "", lastChk = null;

    function load(key) {
      P = presetBuilder(key); msg = ""; selBag = null; hover = null;
      counter = P.td.ids.length;
      gWrap.innerHTML = "";
      gs = GL.svg(gWrap, 300, 280);
      H = GL.drawGraph(gs, P.G, { onEdge: () => {} });
      for (const id in H.nodeEls) {
        H.nodeEls[id].addEventListener("mouseenter", () => { hover = { type: "v", id }; paint(); });
        H.nodeEls[id].addEventListener("mouseleave", () => { hover = null; paint(); });
      }
      buildList(); renderTD(); paint();
    }
    function buildList(focusId) {
      list.innerHTML = "";
      for (const id of P.td.ids) {
        const row = GL.h("div", { class: "ch1-bagrow" + (selBag === id ? " selected" : "") }, list);
        row.dataset.id = id;
        GL.h("span", { class: "tidchip", text: id, onclick: () => { selBag = selBag === id ? null : id; buildList(); paint(); } }, row);
        const inp = GL.h("input", { type: "text", value: sortV(P.td.bags[id]).join(", ") }, row);
        inp.addEventListener("input", () => {
          const parts = inp.value.split(/[\s,;{}]+/).filter(Boolean);
          const known = parts.filter((x) => x in P.G.nodes), unknown = parts.filter((x) => !(x in P.G.nodes));
          P.td.bags[id] = [...new Set(known)];
          msg = unknown.length ? `Vertici sconosciuti ignorati: ${unknown.join(", ")}.` : "";
          renderTD(); paint();
        });
        inp.addEventListener("focus", () => { hover = { type: "b", id }; paint(); });
        inp.addEventListener("blur", () => { hover = null; paint(); });
        row.addEventListener("mouseenter", () => { if (document.activeElement !== inp) { hover = { type: "b", id }; paint(); } });
        row.addEventListener("mouseleave", () => { if (document.activeElement !== inp) { hover = null; paint(); } });
        btn(row, "+ figlio", () => {
          const nid = "t" + ++counter;
          P.td.ids.push(nid); P.td.bags[nid] = []; P.td.edges.push([id, nid]);
          msg = `Aggiunta la bag ${nid} come figlia di ${id}.`;
          buildList(nid); renderTD(); paint();
        });
        const deg = P.td.edges.filter((e) => e.includes(id)).length;
        const del = btn(row, "✕", () => {
          P.td.ids = P.td.ids.filter((x) => x !== id);
          P.td.edges = P.td.edges.filter((e) => !e.includes(id));
          delete P.td.bags[id];
          if (selBag === id) selBag = null;
          msg = `Eliminata la foglia ${id}.`;
          hover = null; buildList(); renderTD(); paint();
        });
        if (deg > 1 || P.td.ids.length === 1) { del.disabled = true; del.title = "Si possono eliminare solo le foglie"; }
        if (focusId === id) setTimeout(() => inp.focus(), 0);
      }
    }
    function renderTD() {
      TV = drawTDin(tWrap, P.td, P.td.ids[0], {
        showIds: true,
        onBagHover: (id) => { hover = id ? { type: "b", id } : null; paint(); },
        onBag: (id) => { selBag = selBag === id ? null : id; buildList(); paint(); },
      }, { minW: 380, minH: 270, dy: 52 });
    }
    function paint() {
      const chk = GL.checkTD(P.G, tdForCheck(P.td)); lastChk = chk;
      H.reset(); TV.reset(); GL.clearHulls(gs);
      for (const r of list.children) r.classList.remove("bad");
      sW(chk.width); sA(chk.adhesion); sB(P.td.ids.length);
      for (const [a, b] of chk.uncovered) H.edgeClass(a, b, "c-red flash");
      for (const v of chk.emptyVertices) H.nodeClass(v, "c-orange on");
      for (const v of chk.badVertices) H.nodeClass(v, "c-red on");
      let gapTxt = "";
      if (chk.badVertices.length) {
        const v = chk.badVertices[0];
        const O = P.td.ids.filter((t) => P.td.bags[t].includes(v));
        for (const t of O) TV.cls(t, "c-red on");
        const tAdj = GL.adj(P.td.ids, P.td.edges);
        const comps = GL.components(tAdj, new Set(), new Set(O));
        // path between the first two pieces
        const path = treePath(P.td, comps[0][0], comps[1][0]);
        const gap = path.filter((t) => !O.includes(t));
        for (const t of gap) TV.cls(t, "c-orange on");
        for (const t of O) { const r = list.querySelector(`[data-id="${t}"]`); if (r) r.classList.add("bad"); }
        gapTxt = `β⁻¹(${v}) = {${O.join(", ")}} si spezza in ${comps.length} pezzi: il cammino ${path.join("–")} passa per ` +
          `<span class="orange">${gap.join(", ")}</span> che non contiene ${v}.`;
      }
      if (selBag && TV.bagEls[selBag] && TV.bagEls[selBag].getAttribute("class") === "gl-bag") TV.cls(selBag, "c-dblue");
      if (hover && hover.type === "v") {
        const O = P.td.ids.filter((t) => P.td.bags[t].includes(hover.id));
        if (!chk.badVertices.includes(hover.id)) { for (const t of O) TV.cls(t, "c-blue on"); if (O.length) TV.blob(O, COL.blue); }
        H.nodeClass(hover.id, chk.badVertices.includes(hover.id) ? "c-red on" : "c-blue on");
      } else if (hover && hover.type === "b" && P.td.bags[hover.id]) {
        const B = P.td.bags[hover.id];
        for (const v of B) if (!chk.badVertices.includes(v)) H.nodeClass(v, "c-blue on");
        if (B.length) vBlob(gs.layers.hull, P.G.nodes, P.G.edges, B, COL.blue, 36, 0.18);
        if (!TV.bagEls[hover.id].getAttribute("class").includes("c-red")) TV.cls(hover.id, "c-blue on");
      }
      const ok = (b) => (b ? "<span class='ok'>✓</span>" : "<span class='bad'>✗</span>");
      let smallTxt = "sì";
      if (!chk.small) {
        outer: for (const s of P.td.ids) for (const t of P.td.ids) if (s !== t && subset(P.td.bags[s], P.td.bags[t])) { smallTxt = `no: β(${s}) ⊆ β(${t})`; break outer; }
      }
      info.innerHTML = (msg ? `<div class="ch1-msg">${msg}</div>` : "") +
        `<div class="ch1-check">${ok(chk.treeOK)} T è un albero</div>` +
        `<div class="ch1-check">${ok(chk.coverOK)} <b>(T.1)</b> ogni arco è in una bag` +
        (chk.coverOK ? "" : ` — archi scoperti: <span class="red">${chk.uncovered.map(([a, b]) => a + b).join(", ")}</span>`) + `</div>` +
        `<div class="ch1-check">${ok(chk.connOK)} <b>(T.2)</b> β⁻¹(v) non vuoto e connesso per ogni v` +
        (chk.emptyVertices.length ? ` — <span class="orange">mai usati: ${chk.emptyVertices.join(", ")}</span>` : "") +
        (gapTxt ? ` — ${gapTxt}` : "") + `</div>` +
        `<div class="ch1-check">width = ${chk.width}, adhesion = ${chk.adhesion}, small (Def. 1.7): <b>${smallTxt}</b></div>` +
        `<div style="margin-top:4px">${chk.ok ? "<span class='ok'>È una tree decomposition di G ✓</span>" : "<span class='bad'>Non è (ancora) una tree decomposition</span>"}</div>`;
    }
    function treePath(td, a, b) {
      const adj = {}; for (const id of td.ids) adj[id] = [];
      for (const [x, y] of td.edges) { adj[x].push(y); adj[y].push(x); }
      const prev = { [a]: null }, q = [a];
      while (q.length) { const u = q.shift(); for (const w of adj[u]) if (!(w in prev)) { prev[w] = u; q.push(w); } }
      const p = []; for (let x = b; x != null; x = prev[x]) p.unshift(x);
      return p;
    }
    function breakT2() {
      const tAdj = GL.adj(P.td.ids, P.td.edges);
      for (const v of sortV(Object.keys(P.G.nodes))) {
        const O = P.td.ids.filter((t) => P.td.bags[t].includes(v));
        for (const t of O) {
          const inner = [...tAdj[t]].filter((u) => O.includes(u)).length;
          if (inner >= 2) {
            P.td.bags[t] = P.td.bags[t].filter((x) => x !== v);
            msg = `Ho tolto ${v} dalla bag ${t}, che sta “in mezzo” al sottoalbero di ${v}: ora β⁻¹(${v}) non è più connesso.`;
            buildList(); renderTD(); paint(); return;
          }
        }
      }
      msg = "Nessun vertice compare in una bag “interna” al suo sottoalbero: prova un altro esempio (es. il ciclo a ventaglio).";
      paint();
    }
    function breakT1() {
      for (const [a, b] of P.G.edges) {
        const cov = P.td.ids.filter((t) => P.td.bags[t].includes(a) && P.td.bags[t].includes(b));
        if (cov.length !== 1) continue;
        const t = cov[0];
        for (const x of [b, a]) {
          const O = P.td.ids.filter((u) => P.td.bags[u].includes(x) && u !== t);
          if (O.length && GL.isConnectedSet(GL.adj(P.td.ids, P.td.edges), O)) {
            P.td.bags[t] = P.td.bags[t].filter((y) => y !== x);
            msg = `Ho tolto ${x} dalla bag ${t}: l’arco ${a}${b} non è più coperto da nessuna bag (ma la (T.2) resta vera).`;
            buildList(); renderTD(); paint(); return;
          }
        }
      }
      msg = "Non trovo un arco da scoprire senza rompere anche la (T.2) — succede con la decomposizione banale.";
      paint();
    }
    function doSmall() {
      if (!lastChk || !lastChk.ok) { msg = "Prima rendi valida la tree decomposition."; paint(); return; }
      const { td, log } = makeSmall(P.td, P.td.ids[0]);
      P.td = td;
      msg = log.length ? `Contratti ${log.length} archi tu con β(t) ⊆ β(u): ${log.map(([t, u]) => t + "→" + u).join(", ")} (Lemma 1.8).` : "Era già small.";
      buildList(); renderTD(); paint();
    }
    load("ex");
  };

  /* ================================================================== */
  /* 3. helly                                                            */
  /* ================================================================== */
  D["helly"] = function (root) {
    header(root, "Proprietà di Helly per alberi (Lemma 1.4 / 1.5)",
      "Sottoalberi connessi che si intersecano <b>a due a due</b> hanno un nodo in comune. Le frecce sono l’orientamento ω della dimostrazione: " +
      "ogni arco punta verso il lato che <i>tutti</i> gli S<sub>i</sub> toccano. Seguendo le frecce si arriva a un pozzo, che sta in tutti gli S<sub>i</sub>. " +
      "Clicca un nodo per scegliere il punto di partenza s₀.");
    const ctr = controls(root);
    btn(ctr, "🎲 Nuova famiglia", () => { newFamily(); }, "primary");
    btn(ctr, "Passo ▶", () => step());
    btn(ctr, "▶ Play", () => play());
    btn(ctr, "↺ Ricomincia", () => { resetWalk(walk[0]); });
    const triBtn = btn(ctr, "Non-esempio: triangolo", () => toggleTri());
    const legend = GL.h("div", { class: "ch1-legend" }, root);
    const wrap = GL.h("div", {}, root);
    const svg = GL.svg(wrap, 620, 290);
    const triWrap = GL.h("div", { style: "display:none" }, root);
    const tsvg = GL.svg(triWrap, 620, 250);
    const info = infoBox(root);

    const tIds = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"];
    const tEdges = [["1", "2"], ["1", "3"], ["1", "4"], ["2", "5"], ["2", "6"], ["3", "7"], ["4", "8"], ["4", "9"], ["6", "10"], ["9", "11"], ["8", "12"]].filter(([a, b]) => tIds.includes(b));
    const tAdj = adjOf(tIds, tEdges);
    const pos = GL.treeLayout(tAdj, "1", { x: 60, y: 40, w: 500, h: 210 });
    const H = GL.drawGraph(svg, { nodes: pos, edges: tEdges }, { onNode: (id) => resetWalk(id) });
    const FC = [COL.red, COL.blue, COL.green, COL.orange], FCn = ["red", "blue", "green", "orange"];
    let fam = [], orient = {}, walk = [], done = false, timer = null, tri = false;

    function randSubtree() {
      const size = 2 + rnd(4);
      const S = new Set([tIds[rnd(tIds.length)]]);
      while (S.size < size) {
        const fr = [...new Set([...S].flatMap((v) => [...tAdj[v]]))].filter((v) => !S.has(v));
        if (!fr.length) break;
        S.add(fr[rnd(fr.length)]);
      }
      return S;
    }
    function newFamily() {
      let best = null;
      for (let tries = 0; tries < 4000; tries++) {
        const k = 3 + rnd(2), F = [];
        for (let i = 0; i < k; i++) F.push(randSubtree());
        let ok = true;
        for (let i = 0; i < k && ok; i++) for (let j = i + 1; j < k; j++) if (![...F[i]].some((x) => F[j].has(x))) { ok = false; break; }
        if (!ok) continue;
        const inter = [...F[0]].filter((x) => F.every((S) => S.has(x)));
        best = F;
        if (inter.length <= 2) break;
      }
      fam = best;
      orient = {};
      for (const [a, b] of tEdges) {
        const sideB = new Set(GL.treeSide(tEdges, a, b));
        orient[ek(a, b)] = fam.every((S) => [...S].some((x) => sideB.has(x))) ? [a, b] : [b, a];
      }
      GL.clearHulls(svg);
      const widths = [50, 40, 30, 20];
      fam.forEach((S, i) => vBlob(svg.layers.hull, pos, tEdges, [...S], FC[i], widths[i], 0.22));
      legend.innerHTML = fam.map((S, i) => `<span style="background:${FC[i]}">S${i + 1} = ${fmtSet(S)}</span>`).join("");
      resetWalk(tIds[rnd(tIds.length)]);
    }
    function resetWalk(s0) {
      clearInterval(timer); timer = null;
      walk = [s0]; done = false; paint();
      info.innerHTML = `Partenza: s₀ = <b>${s0}</b>. Premi <b>Passo</b>: se c’è un arco orientato <i>in uscita</i> da s<sub>i</sub> lo seguo.`;
    }
    function outgoing(v) { return tEdges.map((e) => orient[ek(e[0], e[1])]).filter(([a]) => a === v).map(([, b]) => b); }
    function step() {
      if (done) return;
      const c = walk[walk.length - 1], out = outgoing(c);
      if (out.length) {
        const nx = out[0];
        walk.push(nx);
        info.innerHTML = `Da s<sub>${walk.length - 2}</sub> = <b>${c}</b> l’arco ${c}→${nx} è uscente: tutti gli S<sub>i</sub> toccano il lato di ${nx}. ` +
          `Mi sposto in s<sub>${walk.length - 1}</sub> = <b>${nx}</b>. (Non si torna mai indietro e T non ha cicli ⇒ il cammino termina.)`;
      } else {
        done = true; clearInterval(timer); timer = null;
        const ins = fam.map((S, i) => `<span style="color:${FC[i]}">${S.has(c) ? "✓" : "✗"} S${i + 1}</span>`).join(" ");
        info.innerHTML = `<b>${c}</b> è un pozzo: <i>tutti</i> gli archi incidenti puntano verso ${c}. ` +
          `Se ${c} ∉ S<sub>i</sub>, S<sub>i</sub> (connesso) starebbe tutto in un ramo di T − ${c}, e l’arco di quel ramo non potrebbe puntare verso ${c}. ` +
          `Quindi ${c} ∈ S<sub>1</sub> ∩ … ∩ S<sub>${fam.length}</sub>: ${ins} ⇒ <b>⋂ S<sub>i</sub> ≠ ∅</b> <span class="ok">✓ Helly</span>`;
      }
      paint();
    }
    function play() {
      if (timer) return;
      if (done) resetWalk(walk[0]);
      timer = setInterval(() => { step(); if (done) { clearInterval(timer); timer = null; } }, 750);
    }
    function paint() {
      H.reset(); svg.layers.top.innerHTML = "";
      const inter = fam.length ? [...fam[0]].filter((x) => fam.every((S) => S.has(x))) : [];
      walk.forEach((v, i) => H.nodeClass(v, i === walk.length - 1 ? (done ? "c-green on" : "c-red on") : "c-dblue on"));
      if (done) for (const v of inter) if (!walk.includes(v)) H.nodeClass(v, "c-green");
      const walkE = new Set(); for (let i = 1; i < walk.length; i++) walkE.add(walk[i - 1] + ">" + walk[i]);
      for (const [a, b] of tEdges) {
        const [x, y] = orient[ek(a, b)], P = pos[x], Q = pos[y];
        const dx = Q.x - P.x, dy = Q.y - P.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
        const mx = (P.x + Q.x) / 2, my = (P.y + Q.y) / 2;
        const tip = [mx + ux * 8, my + uy * 8], b1 = [mx - ux * 6 - uy * 6, my - uy * 6 + ux * 6], b2 = [mx - ux * 6 + uy * 6, my - uy * 6 - ux * 6];
        const isW = walkE.has(x + ">" + y);
        const ar = GL.el("path", { d: `M${tip} L${b1} L${b2} Z`, class: "ch1-arrow" + (isW ? " walk" : "") }, svg.layers.top);
        if (isW) H.edgeClass(a, b, "c-red");
        GL.tip(ar, `ω(${a}${b}) = (${x}, ${y}): ogni S<sub>i</sub> interseca il lato di <b>${y}</b>`);
      }
    }
    function toggleTri() {
      tri = !tri;
      triBtn.classList.toggle("active", tri);
      wrap.style.display = tri ? "none" : ""; legend.style.display = tri ? "none" : "";
      triWrap.style.display = tri ? "" : "none";
      if (tri) {
        tsvg.layers.hull.innerHTML = ""; tsvg.layers.edge.innerHTML = ""; tsvg.layers.node.innerHTML = ""; tsvg.layers.top.innerHTML = "";
        const p = { a: { x: 310, y: 50 }, b: { x: 200, y: 200 }, c: { x: 420, y: 200 } };
        const E = [["a", "b"], ["b", "c"], ["c", "a"]];
        vBlob(tsvg.layers.hull, p, E, ["a", "b"], COL.red, 46, 0.22);
        vBlob(tsvg.layers.hull, p, E, ["b", "c"], COL.blue, 34, 0.22);
        vBlob(tsvg.layers.hull, p, E, ["c", "a"], COL.green, 24, 0.3);
        GL.drawGraph(tsvg, { nodes: p, edges: E });
        GL.el("text", { x: 210, y: 115, class: "ch1-cap", fill: COL.red, text: "S₁ = {a,b}" }, tsvg.layers.top);
        GL.el("text", { x: 310, y: 240, class: "ch1-cap", fill: COL.blue, text: "S₂ = {b,c}", "text-anchor": "middle" }, tsvg.layers.top);
        GL.el("text", { x: 375, y: 115, class: "ch1-cap", fill: COL.green, text: "S₃ = {c,a}" }, tsvg.layers.top);
        info.innerHTML = "Nel triangolo K₃ i tre insiemi connessi {a,b}, {b,c}, {c,a} si intersecano a due a due, ma S₁ ∩ S₂ ∩ S₃ = ∅ <span class='bad'>✗</span>. " +
          "Il ciclo permette di “girare intorno”: negli alberi non si può, ed è proprio l’aciclicità che fa terminare il cammino del Lemma 1.5.";
      } else resetWalk(walk[0]);
    }
    newFamily();
  };

  /* ================================================================== */
  /* 4. small-td                                                         */
  /* ================================================================== */
  D["small-td"] = function (root) {
    header(root, "Rendere small una tree decomposition (Lemma 1.8)",
      "Una TD è <b>small</b> se nessuna bag è contenuta in un’altra. Finché esiste un arco tu con β(t) ⊆ β(u), contraiamo t dentro u: " +
      "le bag rimaste sono bag originali e ogni bag originale resta contenuta in una bag nuova.");
    const ctr = controls(root);
    const bStep = btn(ctr, "Passo ▶", () => step(), "primary");
    btn(ctr, "▶▶ Tutto", () => all());
    btn(ctr, "↺ Reset", () => init());
    const sB = stat(ctr, "bag"), sS = stat(ctr, "small?");
    const wrap = GL.h("div", {}, root);
    const info = infoBox(root);
    const ORIG = {
      ids: ["r", "a", "b", "c", "a1", "b1", "b2", "c1", "b21", "c11"],
      edges: [["r", "a"], ["r", "b"], ["r", "c"], ["a", "a1"], ["b", "b1"], ["b", "b2"], ["c", "c1"], ["b2", "b21"], ["c1", "c11"]],
      bags: { r: [1, 2, 3, 4], a: [2, 3, 9], b: [1, 2, 3, 4], c: [3, 4, 7], a1: [2], b1: [1, 2, 4], b2: [1, 5, 6], c1: [7, 8], b21: [5, 6], c11: [7, 8, 10] },
    };
    for (const k in ORIG.bags) ORIG.bags[k] = ORIG.bags[k].map(String);
    let td, TV, pending = null, busy = false;
    const lopts = { minW: 700, minH: 250, dy: 62, gap: 30, labelW: () => 70 };
    function init() {
      td = { ids: ORIG.ids.slice(), edges: ORIG.edges.map((e) => e.slice()), bags: { ...ORIG.bags } };
      pending = null;
      TV = drawTDin(wrap, td, "r", { showIds: false }, lopts);
      update("Premi <b>Passo</b> per cercare un arco tu con β(t) ⊆ β(u).");
    }
    function update(text) {
      const small = !findContractible(td, "r");
      sB(td.ids.length); sS(small ? "<span class='ok'>sì</span>" : "no");
      bStep.disabled = small && !pending;
      const kept = ORIG.ids.map((o) => {
        const host = td.ids.find((t) => subset(ORIG.bags[o], td.bags[t]));
        return `<span class="ch1-chip" title="contenuta in ${fmtSet(td.bags[host])}">${fmtSet(ORIG.bags[o])} ⊆ ${fmtSet(td.bags[host])}</span>`;
      }).join("");
      info.innerHTML = text + `<div style="margin-top:6px;font-size:13.5px">Ogni bag originale è contenuta in una bag attuale <span class="ok">✓</span>: ${kept}</div>`;
    }
    async function step() {
      if (busy) return;
      if (!pending) {
        const pr = findContractible(td, "r");
        if (!pr) { update("<span class='ok'>Fatto: la tree decomposition è small ✓</span> Restano solo le bag “massimali”."); return; }
        pending = pr;
        TV.reset(); TV.cls(pr[0], "c-red on"); TV.cls(pr[1], "c-green on"); TV.edgeCls(pr[0], pr[1], "c-orange");
        update(`Trovato: <span class="red">β(t) = ${fmtSet(td.bags[pr[0]])}</span> ⊆ <span class="green">β(u) = ${fmtSet(td.bags[pr[1]])}</span>. ` +
          `Premi ancora <b>Passo</b> per contrarre t in u (i vicini di t diventano vicini di u).`);
        return;
      }
      busy = true;
      const [t, u] = pending; pending = null;
      const tdNew = { ...contract(td, t, u), bags: { ...td.bags } }; delete tdNew.bags[t];
      const lay = layoutTree(tdNew, "r", lopts);
      const target = { ...lay.pos, [t]: TV.pos[u] };
      // temporarily rewire edges of t to animate the merge
      await TV.animate(target, 600, [t]);
      td = tdNew;
      TV = drawTDin(wrap, td, "r", { showIds: false }, lopts);
      busy = false;
      update(`Contratto ${fmtSet(ORIG.bags[t] || [])} dentro ${fmtSet(td.bags[u])}. ` + (findContractible(td, "r") ? "Continua…" : "<span class='ok'>Ora è small ✓</span>"));
    }
    async function all() { while (findContractible(td, "r") || pending) { await step(); if (busy) await GL.sleep(10); await GL.sleep(80); } }
    init();
  };

  /* ================================================================== */
  /* 5. simplicial-sum                                                   */
  /* ================================================================== */
  D["simplicial-sum"] = function (root) {
    header(root, "Somma simpliciale G₁ ⊕ G₂ (pag. 1.23)",
      "G₁ ⊕ G₂ è definita solo se G₁ ∩ G₂ è un grafo <b>completo</b> (anche vuoto): incolliamo due grafi lungo una clique comune. " +
      "Prova le quattro combinazioni: l’ordine delle parentesi conta!");
    const ctr = controls(root);
    const POS = { 1: { x: 62, y: 45 }, 2: { x: 30, y: 128 }, 3: { x: 105, y: 100 }, 4: { x: 180, y: 128 }, 5: { x: 150, y: 40 }, 6: { x: 105, y: 182 } };
    const mk = (V, E) => ({ V: new Set(V.map(String)), E: new Set(E.map(([a, b]) => ek(String(a), String(b)))) });
    const G1 = mk([1, 2, 3], [[1, 2], [1, 3], [2, 3]]);
    const G2 = mk([3, 4, 5], [[3, 4], [3, 5], [4, 5]]);
    const G3 = mk([2, 3, 4, 6], [[2, 3], [3, 4], [2, 6], [3, 6], [4, 6]]);
    const top = GL.svg(GL.h("div", {}, root), 660, 215);
    const names = ["G₁", "G₂", "G₃"], gcols = [COL.dblue, COL.dblue, COL.dblue];
    [G1, G2, G3].forEach((G, i) => drawSmall(top, G, 10 + i * 220, 10, names[i], gcols[i]));
    const res = GL.svg(GL.h("div", {}, root), 660, 230);
    const info = infoBox(root);

    function drawSmall(svg, G, ox, oy, name, col) {
      const g = GL.el("g", { transform: `translate(${ox},${oy})` }, svg.layers.node);
      GL.el("rect", { x: 0, y: 0, width: 210, height: 200, rx: 10, fill: "none", stroke: "var(--line)" }, g);
      GL.el("text", { x: 12, y: 22, class: "ch1-cap", fill: col, text: name, "text-anchor": "start" }, g);
      for (const k of G.E) { const [a, b] = k.split("|"); GL.el("line", { x1: POS[a].x, y1: POS[a].y, x2: POS[b].x, y2: POS[b].y, class: "gl-edge" }, g); }
      for (const v of G.V) { const n = GL.el("g", { class: "gl-node", transform: `translate(${POS[v].x},${POS[v].y})` }, g); GL.el("circle", { r: 12 }, n); GL.el("text", { text: v }, n); }
    }
    function sum(A, B) {
      const V = new Set([...A.V].filter((v) => B.V.has(v)));
      const E = new Set([...A.E].filter((e) => B.E.has(e)));
      const vs = sortV(V), missing = [];
      for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) if (!E.has(ek(vs[i], vs[j]))) missing.push([vs[i], vs[j]]);
      return { ok: missing.length === 0, inter: vs, interE: [...E], missing, G: { V: new Set([...A.V, ...B.V]), E: new Set([...A.E, ...B.E]) } };
    }
    function show(A, B, nA, nB, r, pre) {
      res.layers.hull.innerHTML = ""; res.layers.edge.innerHTML = ""; res.layers.node.innerHTML = ""; res.layers.top.innerHTML = "";
      const ox = 230, oy = 15;
      const P = {}; for (const v in POS) P[v] = { x: POS[v].x + ox, y: POS[v].y + oy };
      const allV = sortV(r.G.V);
      const interE = r.inter.length ? r.interE.map((k) => k.split("|")) : [];
      if (r.inter.length) vBlob(res.layers.hull, P, interE, r.inter, r.ok ? COL.green : COL.red, 40, 0.25);
      for (const k of r.G.E) {
        const [a, b] = k.split("|"), inA = A.E.has(k), inB = B.E.has(k);
        GL.el("line", { x1: P[a].x, y1: P[a].y, x2: P[b].x, y2: P[b].y, class: "gl-edge " + (inA && inB ? "c-green" : inA ? "c-red" : "c-blue") }, res.layers.edge);
      }
      for (const [a, b] of r.missing) GL.el("line", { x1: P[a].x, y1: P[a].y, x2: P[b].x, y2: P[b].y, class: "gl-edge fill-in" }, res.layers.edge);
      for (const v of allV) {
        const inA = A.V.has(v), inB = B.V.has(v);
        const n = GL.el("g", { class: "gl-node " + (inA && inB ? (r.ok ? "c-green on" : "c-red on") : inA ? "c-red" : "c-blue"), transform: `translate(${P[v].x},${P[v].y})` }, res.layers.node);
        GL.el("circle", { r: 13 }, n); GL.el("text", { text: v }, n);
      }
      GL.el("text", { x: 20, y: 40, class: "ch1-cap", fill: COL.red, "text-anchor": "start", text: nA }, res.layers.top);
      GL.el("text", { x: 20, y: 62, class: "ch1-cap", fill: COL.blue, "text-anchor": "start", text: nB }, res.layers.top);
      GL.el("text", { x: 20, y: 106, class: "ch1-note", style: "text-anchor:start", text: "verde = archi/vertici in comune" }, res.layers.top);
      GL.el("text", { x: 20, y: 84, class: "ch1-cap", fill: r.ok ? COL.green : COL.red, "text-anchor": "start", text: r.ok ? "∩ = clique ✓" : "∩ non completo ✗" }, res.layers.top);
      if (r.missing.length) GL.el("text", { x: 480, y: 200, class: "ch1-note", fill: COL.red, text: "tratteggio = arco mancante" }, res.layers.top);
      const interTxt = r.inter.length ? `${fmtSet(r.inter)} con archi {${r.interE.map((k) => k.replace("|", "")).join(", ")}}` : "∅ (grafo vuoto: va bene!)";
      const par = (x) => (x.includes("⊕") ? "(" + x + ")" : x);
      info.innerHTML = (pre || "") + `<span class="red">${par(nA)}</span> ∩ <span class="sky">${par(nB)}</span> = ${interTxt}. ` +
        (r.ok ? `È un grafo completo ⇒ la somma è <span class="ok">definita ✓</span>: incolliamo lungo la clique (in <span class="green">verde</span>).`
          : `Mancano gli archi ${r.missing.map(([a, b]) => a + b).join(", ")} ⇒ l’intersezione <b>non</b> è completa ⇒ la somma è <span class="bad">non definita ✗</span>.`);
    }
    const ops = [
      ["G₁ ⊕ G₂", () => show(G1, G2, "G₁", "G₂", sum(G1, G2))],
      ["G₂ ⊕ G₃", () => show(G2, G3, "G₂", "G₃", sum(G2, G3))],
      ["G₁ ⊕ (G₂ ⊕ G₃)", () => {
        const inner = sum(G2, G3);
        show(G1, inner.G, "G₁", "G₂ ⊕ G₃", sum(G1, inner.G), `Passo 1: G₂ ⊕ G₃ è definita (∩ = ${fmtSet(inner.inter)}). Passo 2: `);
      }],
      ["(G₁ ⊕ G₂) ⊕ G₃", () => {
        const inner = sum(G1, G2);
        show(inner.G, G3, "G₁ ⊕ G₂", "G₃", sum(inner.G, G3), `Passo 1: G₁ ⊕ G₂ è definita (∩ = ${fmtSet(inner.inter)}). Passo 2: `);
        info.innerHTML += ` <br>Eppure G₁ ⊕ (G₂ ⊕ G₃) era definita e dà lo stesso grafo: per questo in ⨁𝓕 si chiede solo che <i>esista</i> un’enumerazione buona (Def. 1.10).`;
      }],
    ];
    const bs = ops.map(([l, f], i) => btn(ctr, l, () => { bs.forEach((b, j) => b.classList.toggle("active", j === i)); f(); }));
    bs[0].click();
  };

  /* ================================================================== */
  /* 6. chordal                                                          */
  /* ================================================================== */
  const ELIM = {
    nodes: { 1: { x: 50, y: 35 }, 11: { x: 162, y: 35 }, 12: { x: 275, y: 35 }, 5: { x: 77, y: 120 }, 13: { x: 190, y: 120 }, 10: { x: 332, y: 120 },
      2: { x: 20, y: 205 }, 4: { x: 134, y: 205 }, 8: { x: 218, y: 205 }, 9: { x: 305, y: 205 }, 3: { x: 77, y: 290 }, 6: { x: 218, y: 290 }, 7: { x: 332, y: 290 } },
    edges: [[1, 11], [1, 5], [11, 12], [12, 10], [13, 10], [12, 8], [12, 9], [5, 2], [5, 4], [4, 13], [4, 3], [13, 8], [13, 9], [8, 6], [8, 7], [9, 6], [9, 7]].map(([a, b]) => [String(a), String(b)]),
  };
  const shift = (nodes, dx, dy, s = 1) => { const o = {}; for (const k in nodes) o[k] = { x: nodes[k].x * s + dx, y: nodes[k].y * s + dy }; return o; };

  D["chordal"] = function (root) {
    header(root, "Grafi cordali: verifica interattiva",
      "Clicca su uno spazio vuoto per aggiungere un vertice, clicca due vertici per aggiungere/togliere un arco, trascina per spostare, " +
      "<kbd>Shift</kbd>+clic per cancellare. Se il grafo non è cordale evidenzio un <span class='red'>ciclo indotto di lunghezza ≥ 4</span>; " +
      "se è cordale mostro un <b>ordine di eliminazione perfetto</b> e una TD le cui bag sono clique (Teoremi 1.18 e 1.22).");
    const ctr = controls(root);
    const presets = {
      "Esempio cordale": [{ 1: { x: 70, y: 80 }, 2: { x: 190, y: 45 }, 3: { x: 170, y: 170 }, 4: { x: 310, y: 90 }, 5: { x: 300, y: 225 }, 6: { x: 420, y: 170 }, 7: { x: 160, y: 295 } },
        [[1, 2], [1, 3], [2, 3], [2, 4], [3, 4], [3, 5], [4, 5], [4, 6], [5, 6], [3, 7], [5, 7]]],
      "C₄": [GL.circleLayout(["1", "2", "3", "4"], 230, 170, 110, -Math.PI / 4), [[1, 2], [2, 3], [3, 4], [4, 1]]],
      "C₅": [GL.circleLayout(["1", "2", "3", "4", "5"], 230, 170, 120), [[1, 2], [2, 3], [3, 4], [4, 5], [5, 1]]],
      "C₆ con una corda": [GL.circleLayout(["1", "2", "3", "4", "5", "6"], 230, 170, 125), [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 1], [1, 4]]],
      "Pag. 1.26": [{ 1: { x: 80, y: 80 }, 2: { x: 200, y: 80 }, 3: { x: 140, y: 190 }, 4: { x: 270, y: 190 }, 5: { x: 390, y: 110 }, 6: { x: 390, y: 270 } },
        [[1, 2], [1, 3], [2, 3], [2, 4], [3, 4], [4, 5], [4, 6]]],
      "Es. 1.38 + fill-in": [shift(ELIM.nodes, 50, 15, 1.0), [...ELIM.edges, ["5", "11"], ["5", "13"], ["11", "13"], ["8", "9"], ["12", "13"]]],
      "Griglia 3×3": [(() => { const p = {}; let k = 1; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) p[k++] = { x: 130 + 100 * c, y: 60 + 110 * r }; return p; })(),
        [[1, 2], [2, 3], [4, 5], [5, 6], [7, 8], [8, 9], [1, 4], [4, 7], [2, 5], [5, 8], [3, 6], [6, 9]]],
      "Vuoto": [{}, []],
    };
    const sel = GL.h("select", {}, ctr);
    for (const k in presets) GL.h("option", { value: k, text: k }, sel);
    sel.addEventListener("change", () => E.set(...presets[sel.value]));
    const delBtn = btn(ctr, "Modalità cancella", () => { E.del = !E.del; delBtn.classList.toggle("active", E.del); });
    const sC = stat(ctr, "cordale?");
    const [c1, c2] = twoCols(root);
    GL.h("div", { class: "ch1-panel-title", text: "Grafo (modificabile)" }, c1);
    const tTitle = GL.h("div", { class: "ch1-panel-title", text: "Tree decomposition a clique" }, c2);
    const tWrap = GL.h("div", {}, c2);
    const info = infoBox(root);
    let state = null, hoverPeo = null, TV = null, hoverBag = null;

    const E = GraphEditor(c1, { w: 460, h: 340, maxN: 24, onChange: analyse, onHover: (id) => { hoverPeo = id; decorate(); } });
    E.deco = () => decorate(true);

    function analyse() {
      const ids = E.ids(), adj = E.adj();
      if (!ids.length) { state = null; tWrap.innerHTML = ""; info.innerHTML = "Grafo vuoto: aggiungi vertici cliccando."; sC("—"); return; }
      const { chordal, peo } = isChordal(ids, adj);
      state = { ids, adj, chordal, peo };
      if (!chordal) {
        state.cycle = chordlessCycle(ids, adj);
        tTitle.textContent = "Tree decomposition a clique";
        tWrap.innerHTML = `<div class="demo-help" style="padding:30px 10px">Nessuna TD con tutte le bag clique può esistere (Teorema 1.18): il ciclo indotto in rosso lo impedisce.</div>`;
        TV = null;
      } else {
        const r = tdFromOrder(adj, peo);
        const sm = makeSmall(r.td, r.root);
        state.td = sm.td;
        tTitle.textContent = `Albero di clique: ${sm.td.ids.length} bag = clique massimali`;
        TV = drawTDin(tWrap, sm.td, sm.td.ids.includes(r.root) ? r.root : sm.td.ids[sm.td.ids.length - 1], {
          onBagHover: (id) => { hoverBag = id; decorate(); },
        }, { minW: 380, minH: 300, dy: 56 });
      }
      decorate();
    }
    function decorate(fromRender) {
      if (!state) return;
      if (!fromRender) { E.resetCls(); } else { E.svg.layers.hull.innerHTML = ""; }
      if (TV) TV.reset();
      const P = E.nodes, EL = E.edgeList();
      if (!state.chordal) {
        const c = state.cycle;
        sC("<span class='bad'>no</span>");
        if (c) {
          for (const v of c) E.nodeCls(v, "c-red on");
          for (let i = 0; i < c.length; i++) E.edgeCls(c[i], c[(i + 1) % c.length], "c-red");
          info.innerHTML = `<span class="bad">Non cordale.</span> Ciclo indotto di lunghezza ${c.length}: <b>${c.join(" – ")} – ${c[0]}</b>, nessuna corda. ` +
            `Aggiungi una corda (clicca due vertici non consecutivi del ciclo) e guarda cosa succede.`;
        }
        return;
      }
      sC("<span class='ok'>sì</span>");
      const pos = {}; state.peo.forEach((v, i) => (pos[v] = i));
      let focus = hoverPeo && state.adj[hoverPeo] ? hoverPeo : null;
      if (focus) {
        const later = [...state.adj[focus]].filter((w) => pos[w] > pos[focus]);
        E.nodeCls(focus, "c-red on");
        for (const w of later) E.nodeCls(w, "c-orange on");
        for (const w of later) E.edgeCls(focus, w, "c-orange");
        for (let i = 0; i < later.length; i++) for (let j = i + 1; j < later.length; j++) E.edgeCls(later[i], later[j], "c-orange");
        if (TV) { for (const t of state.td.ids) if (state.td.bags[t].includes(focus)) TV.cls(t, "c-red on"); }
      }
      if (hoverBag && state.td && state.td.bags[hoverBag]) {
        const B = state.td.bags[hoverBag];
        for (const v of B) E.nodeCls(v, "c-blue on");
        for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) E.edgeCls(B[i], B[j], "c-blue");
        vBlob(E.svg.layers.hull, P, EL, B, COL.blue, 36, 0.18);
        if (TV) TV.cls(hoverBag, "c-blue on");
      }
      const peoTxt = state.peo.map((v) => `<span class="ch1-chip${v === focus ? " cur" : ""}">${v}</span>`).join("&lt; ");
      info.innerHTML = `<span class="ok">Cordale ✓</span> Ordine di eliminazione perfetto (da Maximum Cardinality Search): ${peoTxt}<br>` +
        (focus ? `Eliminando <b>${focus}</b>, i suoi vicini successivi {${[...state.adj[focus]].filter((w) => pos[w] > pos[focus]).join(", ")}} formano già una <b>clique</b> ⇒ nessun arco di fill-in.`
          : `Passa sopra un vertice: i suoi vicini “successivi” formano una clique. Passa sopra una bag: è una clique massimale.`);
    }
    E.set(...presets["Esempio cordale"]);
  };

  /* ================================================================== */
  /* 7. elimination                                                      */
  /* ================================================================== */
  D["elimination"] = function (root) {
    header(root, "Ordini di eliminazione e fill-in (pag. 1.38–1.40)",
      "Eliminiamo i vertici uno alla volta: i vicini del vertice eliminato vengono collegati tra loro (archi di <span class='red'>fill-in</span>, tratteggiati). " +
      "Ogni vertice v<sub>i</sub> produce la bag {v<sub>i</sub>} ∪ N(v<sub>i</sub>): ecco la tree decomposition compatibile del Lemma 1.21.");
    const ctr = controls(root);
    btn(ctr, "◀", () => go(i - 1));
    const bNext = btn(ctr, "Passo ▶", () => go(i + 1), "primary");
    btn(ctr, "▶▶", () => go(order.length));
    btn(ctr, "↺", () => go(0));
    GL.h("span", { text: "Ordine:", class: "muted" }, ctr);
    btn(ctr, "1…13", () => setOrder(sortV(Object.keys(ELIM.nodes)), "naturale 1 < 2 < … < 13"));
    btn(ctr, "min-degree", () => setOrder(greedy("deg"), "min-degree"));
    btn(ctr, "min-fill", () => setOrder(greedy("fill"), "min-fill"));
    btn(ctr, "casuale", () => setOrder(shuffle(Object.keys(ELIM.nodes)), "casuale"));
    const pick = btn(ctr, "✎ scegli cliccando", () => startPick());
    const smallCb = GL.h("label", { html: "<input type='checkbox'> TD small", style: "font-size:14px" }, ctr);
    smallCb.querySelector("input").addEventListener("change", () => drawTD());

    const [c1, c2] = twoCols(root);
    c1.style.flex = "1 1 360px"; c2.style.flex = "1 1 260px";
    const gs = GL.svg(c1, 360, 320);
    const right = GL.h("div", {}, c2);
    GL.h("div", { class: "ch1-panel-title", text: "Tree decomposition indotta dall’ordine" }, root);
    const tWrap = GL.h("div", {}, root);
    const info = infoBox(root);
    const ids = Object.keys(ELIM.nodes), adj = adjOf(ids, ELIM.edges);
    let order = sortV(ids), i = 0, steps = [], res = null, TV = null, picking = null, orderName = "naturale 1 < 2 < … < 13";

    const H = GL.drawGraph(gs, ELIM, { onNode: (id) => { if (picking) pickNode(id); } });
    function greedy(kind) {
      const A = cloneAdj(adj), out = [];
      while (out.length < ids.length) {
        let best = null, bv = Infinity;
        for (const v of sortV(Object.keys(A))) {
          let val;
          if (kind === "deg") val = A[v].size;
          else { const N = [...A[v]]; val = 0; for (let a = 0; a < N.length; a++) for (let b = a + 1; b < N.length; b++) if (!A[N[a]].has(N[b])) val++; }
          if (val < bv) { bv = val; best = v; }
        }
        out.push(best);
        const N = [...A[best]];
        for (let a = 0; a < N.length; a++) for (let b = a + 1; b < N.length; b++) { A[N[a]].add(N[b]); A[N[b]].add(N[a]); }
        for (const w of N) A[w].delete(best);
        delete A[best];
      }
      return out;
    }
    function setOrder(o, name) {
      picking = null; pick.classList.remove("active");
      order = o; orderName = name;
      res = tdFromOrder(adj, order); steps = res.steps;
      // (re)draw fill edges
      for (const k in H.edgeEls) if (H.edgeEls[k].dataset.base === "fill-in") { H.edgeEls[k].remove(); delete H.edgeEls[k]; }
      for (const s of steps) for (const [a, b] of s.fill) H.addEdge(a, b, "fill-in");
      drawTD(); go(0);
    }
    function drawTD() {
      const small = smallCb.querySelector("input").checked;
      let td = res.td, rootId = res.root;
      if (small) { const sm = makeSmall(td, rootId); td = sm.td; if (!td.ids.includes(rootId)) rootId = td.ids[td.ids.length - 1]; }
      TV = drawTDin(tWrap, td, rootId, {
        format: (id, bag) => { const v = id.slice(1); const rest = sortV(bag.filter((x) => x !== v)); return small ? [[bagLabel(bag), ""]] : [[v, "em"], [rest.length ? ", " + rest.join(", ") : "", ""]]; },
        onBagHover: (id) => { hb = id; paint(); },
      }, { minW: 720, minH: 230, dy: 50, gap: 10 });
      TV.small = small;
      paint();
    }
    let hb = null;
    function go(k) { i = clamp(k, 0, order.length); paint(); }
    function paint() {
      H.reset(); gs.layers.top.innerHTML = ""; GL.clearHulls(gs);
      const elim = new Set(order.slice(0, i));
      const cur = i > 0 ? steps[i - 1] : null;
      const shownFill = new Set();
      for (let j = 0; j < i; j++) for (const [a, b] of steps[j].fill) shownFill.add(ek(a, b));
      for (const k in H.edgeEls) {
        const [a, b] = k.split("|"), el = H.edgeEls[k];
        const isFill = el.dataset.base === "fill-in";
        el.style.display = isFill && !shownFill.has(k) ? "none" : "";
        const deadA = elim.has(a) && !(cur && cur.v === a), deadB = elim.has(b) && !(cur && cur.v === b);
        if (deadA || deadB) H.edgeClass(a, b, "dim");
      }
      for (const v of elim) H.nodeClass(v, "ghost");
      if (cur) {
        H.nodeClass(cur.v, "c-red on");
        for (const w of cur.N) { H.nodeClass(w, "c-orange on"); H.edgeClass(cur.v, w, "c-orange"); }
        for (const [a, b] of cur.fill) H.edgeClass(a, b, "c-red");
      }
      if (sortV(order).join() !== order.join() || picking) {
        const po = picking || order;
        po.forEach((v, j) => { const p = ELIM.nodes[v]; GL.el("text", { x: p.x + 15, y: p.y - 13, class: "ch1-badge", text: "#" + (j + 1) }, gs.layers.top); });
      }
      bNext.disabled = i >= order.length;
      // right panel: F lists
      const total = steps.reduce((a, s) => a + s.fill.length, 0);
      let html = `<div class="ch1-statgrid"><span class="stat">passo <b>${i}/${order.length}</b></span>` +
        `<span class="stat">|F<sup>≤</sup>| <b>${total}</b></span><span class="stat">width TD <b>${res.width}</b></span></div>`;
      html += `<div class="ch1-flist">`;
      for (let j = 0; j < i; j++) {
        const s = steps[j];
        html += `<div class="${j === i - 1 ? "cur" : ""}">${tex(`F^{\\le}_{${j + 1}} = ${s.fill.length ? "\\{" + s.fill.map(([a, b]) => a + "\\," + b).join(",\\ ") + "\\}" : "\\emptyset"}`)} <span class="muted" style="font-size:12.5px">(v = ${s.v})</span></div>`;
      }
      if (i === order.length) {
        const all = steps.flatMap((s) => s.fill);
        html += `<div style="margin-top:4px">${tex(`F^{\\le} = ${all.length ? "\\{" + all.map(([a, b]) => a + "\\," + b).join(",\\ ") + "\\}" : "\\emptyset"}`)}</div>`;
        html += total === 0 ? `<div class="ok">Ordine di eliminazione perfetto ✓ ⇒ il grafo è cordale (Teor. 1.22)</div>` : "";
      }
      html += `</div>`;
      right.innerHTML = html;
      // TD
      if (TV) {
        TV.reset();
        const bagOf = (v) => { if (!TV.small) return "b" + v; const B = [v, ...steps[order.indexOf(v)].N]; return TV.td.ids.find((t) => subset(B, TV.td.bags[t])); };
        if (!TV.small) for (const t of TV.td.ids) if (!elim.has(t.slice(1))) TV.cls(t, "dim");
        if (cur) TV.cls(bagOf(cur.v), "c-red on");
        if (hb && TV.bagEls[hb]) {
          TV.cls(hb, "c-blue on");
          for (const v of TV.td.bags[hb]) H.nodeClass(v, "c-blue on");
        }
      }
      if (picking) {
        info.innerHTML = `Clicca i vertici nell’ordine di eliminazione desiderato: ${picking.map((v) => `<span class="ch1-chip">${v}</span>`).join("")} (${picking.length}/${ids.length})`;
      } else if (cur) {
        info.innerHTML = `Passo ${i}: elimino <b class="red">v<sub>${i}</sub> = ${cur.v}</b>. Vicini in G<sub>${i - 1}</sub><sup>≤</sup>: <span class="orange">${fmtSet(cur.N)}</span>. ` +
          (cur.fill.length ? `Li collego: nuovi archi F<sub>${i}</sub><sup>≤</sup> = {${cur.fill.map(([a, b]) => a + " " + b).join(", ")}}.` : cur.N.length ? `Sono già una clique: nessun fill-in.` : `Nessun vicino rimasto: nessun fill-in.`) +
          ` Bag: {${cur.v}} ∪ N = <b>${fmtSet([cur.v, ...cur.N])}</b>. ` +
          `<br><span class="muted">Ordine ${orderName}: width = max |N(v<sub>i</sub>)| = ${res.width}, |F<sup>≤</sup>| = ${total}.</span>`;
      } else {
        info.innerHTML = `Ordine ${orderName}. Premi <b>Passo</b>. Confronta gli ordini: min-fill/min-degree producono meno fill-in e spesso width più piccola. ` +
          `(La width minima su tutti gli ordini è proprio la tree width!)`;
      }
    }
    function startPick() { picking = []; pick.classList.add("active"); i = 0; paint(); }
    function pickNode(id) {
      if (picking.includes(id)) return;
      picking.push(id);
      if (picking.length === ids.length) setOrder(picking.slice(), "scelto da te");
      else paint();
    }
    setOrder(sortV(ids), "naturale 1 < 2 < … < 13");
  };

  /* ================================================================== */
  /* 8. playground                                                       */
  /* ================================================================== */
  function popcount(x) { x = x - ((x >>> 1) & 0x55555555); x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; }
  /** exact tree width by DP over subsets (Bodlaender et al.). Returns {tw, order}. */
  function exactTW(ids, adj) {
    const n = ids.length, idx = {}; ids.forEach((v, i) => (idx[v] = i));
    const A = new Int32Array(n);
    for (const v of ids) for (const w of adj[v]) A[idx[v]] |= 1 << idx[w];
    const N = 1 << n, tw = new Int8Array(N), best = new Int8Array(N);
    tw[0] = -1;
    for (let S = 1; S < N; S++) {
      let bv = 127, bvv = -1, T = S;
      while (T) {
        const lb = T & -T, v = 31 - Math.clz32(lb); T ^= lb;
        const R = S ^ lb;
        let val = tw[R];
        if (val >= bv) continue;
        // Q(R, v): vertices outside R∪{v} reachable from v through R
        let comp = lb, todo = lb, Q = 0;
        while (todo) {
          const l2 = todo & -todo, u = 31 - Math.clz32(l2); todo ^= l2;
          const nb = A[u];
          Q |= nb & ~R;
          const nr = nb & R & ~comp; comp |= nr; todo |= nr;
        }
        Q &= ~lb;
        const q = popcount(Q);
        if (q > val) val = q;
        if (val < bv) { bv = val; bvv = v; }
      }
      tw[S] = bv; best[S] = bvv;
    }
    const order = []; let S = N - 1;
    while (S) { const v = best[S]; order.unshift(ids[v]); S ^= 1 << v; }
    return { tw: tw[N - 1], order };
  }
  function minFillOrder(ids, adj) {
    const A = cloneAdj(adj), out = [];
    while (out.length < ids.length) {
      let best = null, bv = Infinity;
      for (const v of Object.keys(A)) {
        const N = [...A[v]]; let f = 0;
        for (let a = 0; a < N.length; a++) for (let b = a + 1; b < N.length; b++) if (!A[N[a]].has(N[b])) f++;
        if (f < bv || (f === bv && A[v].size < A[best].size)) { bv = f; best = v; }
      }
      out.push(best);
      const N = [...A[best]];
      for (let a = 0; a < N.length; a++) for (let b = a + 1; b < N.length; b++) { A[N[a]].add(N[b]); A[N[b]].add(N[a]); }
      for (const w of N) A[w].delete(best);
      delete A[best];
    }
    return out;
  }
  function degeneracy(ids, adj) {
    const A = cloneAdj(adj); let d = 0;
    while (Object.keys(A).length) {
      let m = null; for (const v in A) if (m === null || A[v].size < A[m].size) m = v;
      d = Math.max(d, A[m].size);
      for (const w of A[m]) A[w].delete(m);
      delete A[m];
    }
    return d;
  }

  D["playground"] = function (root) {
    header(root, "Playground: calcola la tree width di qualsiasi grafo",
      "Disegna un grafo (clic sullo sfondo = nuovo vertice, clic su due vertici = arco, trascina per spostare, <kbd>Shift</kbd>+clic = cancella) " +
      "oppure scegli un esempio. Calcolo la tree width <b>esatta</b> (programmazione dinamica sui sottoinsiemi, fino a 16 vertici) e disegno una tree decomposition ottima e small.");
    const ctr = controls(root);
    const sel = GL.h("select", {}, ctr);
    const PRE = playgroundPresets();
    for (const k in PRE) GL.h("option", { value: k, text: k }, sel);
    sel.addEventListener("change", () => { const [n, e] = PRE[sel.value](); E.set(n, e); });
    btn(ctr, "🎲 di nuovo", () => { const [n, e] = PRE[sel.value](); E.set(n, e); });
    const delBtn = btn(ctr, "Modalità cancella", () => { E.del = !E.del; delBtn.classList.toggle("active", E.del); });
    btn(ctr, "Svuota", () => E.set({}, []));
    const sTW = stat(ctr, "tw(G)");
    const [c1, c2] = twoCols(root);
    GL.h("div", { class: "ch1-panel-title", text: "Grafo G (modificabile)" }, c1);
    const tTitle = GL.h("div", { class: "ch1-panel-title", text: "Tree decomposition ottima (small)" }, c2);
    const tWrap = GL.h("div", {}, c2);
    const info = infoBox(root);
    let R = null, TV = null, hv = null, hb = null, timer = null;
    const E = GraphEditor(c1, { w: 460, h: 340, maxN: 30, onChange: schedule, onHover: (id) => { hv = id; paint(); } });
    E.deco = () => paint(true);

    function schedule() {
      clearTimeout(timer);
      sTW("…");
      timer = setTimeout(compute, 60);
    }
    function compute() {
      const ids = E.ids(), adj = E.adj(), m = E.edges.size, n = ids.length;
      if (!n) { R = null; tWrap.innerHTML = ""; sTW("−1"); info.innerHTML = "Grafo vuoto: tw(∅) = −1 per convenzione."; return; }
      const exact = n <= 16;
      const t0 = performance.now();
      let tw, order;
      if (exact) ({ tw, order } = exactTW(ids, adj));
      else { order = minFillOrder(ids, adj); tw = null; }
      const ms = performance.now() - t0;
      const r = tdFromOrder(adj, order);
      if (!exact) tw = r.width;
      const sm = makeSmall(r.td, r.root);
      const td = sm.td, rootId = td.ids.includes(r.root) ? r.root : td.ids[td.ids.length - 1];
      const chk = GL.checkTD({ nodes: E.nodes, edges: E.edgeList() }, tdForCheck(td));
      const degs = ids.map((v) => adj[v].size);
      const comps = GL.components(GL.adj(ids, E.edgeList())).length;
      R = { ids, adj, n, m, tw, exact, order, td, chk, ms, maxDeg: Math.max(...degs), minDeg: Math.min(...degs), degen: degeneracy(ids, adj),
        forest: m === n - comps, chordal: isChordal(ids, adj).chordal, comps };
      sTW(exact ? `<span>${tw}</span>` : `≤ ${tw}`);
      tTitle.textContent = exact ? `Tree decomposition ottima (small) — width ${chk.width}` : `TD da euristica min-fill — width ${chk.width} (limite superiore)`;
      TV = drawTDin(tWrap, td, rootId, { onBagHover: (id) => { hb = id; paint(); } }, { minW: 380, minH: 320, dy: 54 });
      paint();
    }
    function paint(fromRender) {
      if (!R) return;
      if (!fromRender) E.resetCls(); else E.svg.layers.hull.innerHTML = "";
      if (TV) TV.reset();
      if (hv && E.nodes[hv] && TV) {
        const O = R.td.ids.filter((t) => R.td.bags[t].includes(hv));
        E.nodeCls(hv, "c-red on");
        for (const t of O) TV.cls(t, "c-red on");
        if (O.length) TV.blob(O, COL.red);
      }
      if (hb && TV && R.td.bags[hb]) {
        const B = R.td.bags[hb];
        for (const v of B) E.nodeCls(v, "c-blue on");
        for (const [a, b] of E.edgeList()) if (B.includes(a) && B.includes(b)) E.edgeCls(a, b, "c-blue");
        vBlob(E.svg.layers.hull, E.nodes, E.edgeList(), B, COL.blue, 36, 0.18);
        TV.cls(hb, "c-blue on");
      }
      const yes = (b) => (b ? "<span class='ok'>sì</span>" : "no");
      const twv = R.tw;
      const bound = R.n * Math.max(twv, 0);
      info.innerHTML =
        `<div class="ch1-statgrid">` +
        `<span class="stat">n <b>${R.n}</b></span><span class="stat">m <b>${R.m}</b></span>` +
        `<span class="stat">tw <b>${R.exact ? twv : "≤ " + twv}</b></span>` +
        `<span class="stat">bag <b>${R.td.ids.length}</b></span><span class="stat">adhesion <b>${R.chk.adhesion}</b></span>` +
        `<span class="stat">grado max <b>${R.maxDeg}</b></span><span class="stat">grado min <b>${R.minDeg}</b></span>` +
        `<span class="stat">degenerazione <b>${R.degen}</b></span>` +
        `<span class="stat">foresta <b>${yes(R.forest)}</b></span><span class="stat">cordale <b>${yes(R.chordal)}</b></span>` +
        `</div>` +
        `<div class="ch1-check">${R.chk.ok ? "<span class='ok'>✓</span>" : "<span class='bad'>✗</span>"} La TD disegnata è valida (T.1, T.2), small, width ${R.chk.width}.</div>` +
        `<div class="ch1-check">Teorema 3.12: |E| = ${R.m} ≤ n·tw = ${bound} ${R.m <= bound || R.m === 0 ? "<span class='ok'>✓</span>" : "<span class='bad'>✗</span>"} &nbsp;·&nbsp; ` +
        `Lemma 3.13: esiste un vertice di grado ≤ tw (grado min ${R.minDeg} ≤ ${twv}; anzi degenerazione ${R.degen} ≤ ${twv}) ${R.minDeg <= twv ? "<span class='ok'>✓</span>" : ""}</div>` +
        (R.forest && R.m > 0 ? `<div class="ch1-check">È una foresta con archi ⇒ tw = 1 (pag. 3.3).</div>` : "") +
        `<div class="ch1-check" style="font-size:13.5px">Ordine di eliminazione ${R.exact ? "ottimo" : "min-fill"}: ${R.order.map((v) => `<span class="ch1-chip">${v}</span>`).join("")}` +
        (R.exact ? ` <span class="muted">(${R.ms.toFixed(0)} ms)</span>` : ` <span class="muted">— oltre 16 vertici uso un’euristica: il valore è solo un <b>limite superiore</b>.</span>`) + `</div>` +
        `<div class="muted" style="font-size:13px">Passa sopra un vertice per vedere β⁻¹(v), sopra una bag per vedere i suoi vertici.</div>`;
    }
    const first = Object.keys(PRE)[0];
    E.set(...PRE[first]());
  };

  function playgroundPresets() {
    const W = 460, H = 340, cx = W / 2, cy = H / 2;
    const circ = (n, R = 130, start) => GL.circleLayout(Array.from({ length: n }, (_, i) => String(i + 1)), cx, cy, R, start);
    const grid = (m, n) => {
      const p = {}, e = []; const dx = Math.min(100, 380 / Math.max(1, n - 1)), dy = Math.min(100, 280 / Math.max(1, m - 1));
      const x0 = cx - ((n - 1) * dx) / 2, y0 = cy - ((m - 1) * dy) / 2;
      for (let r = 0; r < m; r++) for (let c = 0; c < n; c++) {
        const v = r * n + c + 1; p[v] = { x: x0 + c * dx, y: y0 + r * dy };
        if (c < n - 1) e.push([v, v + 1]); if (r < m - 1) e.push([v, v + n]);
      }
      return [p, e];
    };
    const cyc = (n) => { const e = []; for (let i = 1; i <= n; i++) e.push([i, (i % n) + 1]); return e; };
    return {
      "Esempio slide (pag. 1.5)": () => [shift(EX.nodes, 80, 25, 1.05), EX.edges],
      "Cammino P₆": () => { const p = {}, e = []; for (let i = 1; i <= 6; i++) { p[i] = { x: 50 + (i - 1) * 72, y: cy + (i % 2 ? -30 : 30) }; if (i > 1) e.push([i - 1, i]); } return [p, e]; },
      "Albero casuale": () => {
        const n = 10, e = [], adj = { 1: [] };
        for (let i = 2; i <= n; i++) { const p = 1 + rnd(i - 1); e.push([p, i]); adj[i] = [String(p)]; adj[p].push(String(i)); }
        const A = {}; for (const k in adj) A[k] = adj[k].map(String);
        return [GL.treeLayout(A, "1", { x: 40, y: 35, w: W - 80, h: H - 70 }), e];
      },
      "Ciclo C₇": () => [circ(7), cyc(7)],
      "K₅": () => { const e = []; for (let i = 1; i <= 5; i++) for (let j = i + 1; j <= 5; j++) e.push([i, j]); return [circ(5), e]; },
      "Griglia 3×3": () => grid(3, 3),
      "Griglia 3×4": () => grid(3, 4),
      "Griglia 4×4": () => grid(4, 4),
      "Petersen": () => {
        const o = GL.circleLayout(["1", "2", "3", "4", "5"], cx, cy, 145), i = GL.circleLayout(["6", "7", "8", "9", "10"], cx, cy, 65);
        return [{ ...o, ...i }, [[1, 2], [2, 3], [3, 4], [4, 5], [5, 1], [1, 6], [2, 7], [3, 8], [4, 9], [5, 10], [6, 8], [8, 10], [10, 7], [7, 9], [9, 6]]];
      },
      "K₃,₃": () => {
        const p = { 1: { x: 110, y: 70 }, 2: { x: 230, y: 70 }, 3: { x: 350, y: 70 }, 4: { x: 110, y: 270 }, 5: { x: 230, y: 270 }, 6: { x: 350, y: 270 } };
        const e = []; for (let a = 1; a <= 3; a++) for (let b = 4; b <= 6; b++) e.push([a, b]); return [p, e];
      },
      "Ruota W₇": () => {
        const p = { 1: { x: cx, y: cy }, ...GL.circleLayout(["2", "3", "4", "5", "6", "7", "8"], cx, cy, 135) };
        const e = []; for (let i = 2; i <= 8; i++) { e.push([1, i]); e.push([i, i === 8 ? 2 : i + 1]); } return [p, e];
      },
      "Serie-parallelo": () => [{ 1: { x: 50, y: 170 }, 2: { x: 150, y: 70 }, 3: { x: 150, y: 270 }, 4: { x: 260, y: 170 }, 5: { x: 330, y: 70 }, 6: { x: 330, y: 270 }, 7: { x: 420, y: 170 } },
        [[1, 2], [1, 3], [2, 4], [3, 4], [4, 5], [4, 6], [5, 7], [6, 7], [1, 4]]],
      "Casuale G(9, 0.35)": () => { const e = []; for (let i = 1; i <= 9; i++) for (let j = i + 1; j <= 9; j++) if (Math.random() < 0.35) e.push([i, j]); return [circ(9, 140), e]; },
      "Vuoto": () => [{}, []],
    };
  }
})();
