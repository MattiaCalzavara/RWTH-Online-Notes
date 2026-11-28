/* =========================================================================
   graphlib.js — tiny SVG + graph toolkit shared by all demos.
   Exposes window.GL.  No dependencies.

   Conventions
   - A graph is { nodes: { id: {x, y, label?} }, edges: [[a,b], ...] } (ids are strings).
   - A tree decomposition is { tree: { nodes: { tid: {x,y} }, edges: [[s,t],...] },
                               bags: { tid: [v1, v2, ...] } }.
   - Edge keys are GL.ek(a,b) = sorted "a|b".
   ========================================================================= */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const GL = {};

  /* ---------------- DOM helpers ---------------- */
  GL.el = function (tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "class") e.setAttribute("class", attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(e);
    return e;
  };
  GL.h = function (tag, attrs, parent) {        // HTML element helper
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "html") e.innerHTML = attrs[k];
      else if (k === "class") e.className = attrs[k];
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(e);
    return e;
  };
  GL.svg = function (parent, w, h) {
    const s = GL.el("svg", { viewBox: `0 0 ${w} ${h}`, width: w, height: h }, parent);
    s.style.maxWidth = w + "px";
    // layer order: hulls below edges below nodes
    s.layers = {
      hull: GL.el("g", { class: "layer-hull" }, s),
      edge: GL.el("g", { class: "layer-edge" }, s),
      node: GL.el("g", { class: "layer-node" }, s),
      top: GL.el("g", { class: "layer-top" }, s),
    };
    return s;
  };
  GL.ek = (a, b) => (String(a) < String(b) ? a + "|" + b : b + "|" + a);

  /* ---------------- shared tooltip ---------------- */
  let tipEl = null;
  function ensureTip() {
    if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "gl-tip"; document.body.appendChild(tipEl); }
    return tipEl;
  }
  GL.showTip = function (html, x, y) {
    const t = ensureTip();
    t.innerHTML = html;
    t.classList.add("show");
    const pad = 14, r = t.getBoundingClientRect();
    let left = x + pad, top = y + pad;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - pad;
    if (top + r.height > window.innerHeight - 8) top = y - r.height - pad;
    t.style.left = Math.max(6, left) + "px";
    t.style.top = Math.max(6, top) + "px";
  };
  GL.hideTip = function () { if (tipEl) tipEl.classList.remove("show"); };
  /** Attach a hover tooltip; html may be a string or a function returning a string. */
  GL.tip = function (el, html) {
    el.addEventListener("mousemove", (e) => GL.showTip(typeof html === "function" ? html() : html, e.clientX, e.clientY));
    el.addEventListener("mouseleave", GL.hideTip);
  };

  /* ---------------- drawing ---------------- */
  /**
   * Draw a graph. opts: { r: node radius (13), labels: true, onNode(id, evt), onEdge(a,b,evt) }
   * Returns a handle with nodeEls, edgeEls and helpers.
   */
  GL.drawGraph = function (svg, g, opts = {}) {
    const r = opts.r || 13;
    const nodeEls = {}, edgeEls = {};
    const layers = svg.layers || { edge: svg, node: svg };
    for (const [a, b] of g.edges) {
      const A = g.nodes[a], B = g.nodes[b];
      const ln = GL.el("line", { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: "gl-edge" }, layers.edge);
      edgeEls[GL.ek(a, b)] = ln;
      if (opts.onEdge) {
        const hit = GL.el("line", { x1: A.x, y1: A.y, x2: B.x, y2: B.y, stroke: "transparent", "stroke-width": 12, style: "cursor:pointer" }, layers.edge);
        hit.addEventListener("click", (e) => opts.onEdge(a, b, e));
        ln.hit = hit;
      }
    }
    for (const id in g.nodes) {
      const n = g.nodes[id];
      const grp = GL.el("g", { class: "gl-node", transform: `translate(${n.x},${n.y})` }, layers.node);
      GL.el("circle", { r }, grp);
      if (opts.labels !== false) GL.el("text", { text: n.label != null ? n.label : id }, grp);
      grp.dataset.id = id;
      if (opts.onNode) grp.addEventListener("click", (e) => opts.onNode(id, e));
      nodeEls[id] = grp;
    }
    const H = {
      svg, g, nodeEls, edgeEls, r,
      node: (id) => nodeEls[id],
      edge: (a, b) => edgeEls[GL.ek(a, b)],
      /** remove all modifier classes from nodes & edges */
      reset() {
        for (const id in nodeEls) nodeEls[id].setAttribute("class", "gl-node");
        for (const k in edgeEls) edgeEls[k].setAttribute("class", "gl-edge" + (edgeEls[k].dataset.base ? " " + edgeEls[k].dataset.base : ""));
      },
      nodeClass(id, cls) { if (nodeEls[id]) nodeEls[id].setAttribute("class", "gl-node " + (cls || "")); },
      edgeClass(a, b, cls) {
        const e = edgeEls[GL.ek(a, b)];
        if (e) e.setAttribute("class", "gl-edge " + (e.dataset.base ? e.dataset.base + " " : "") + (cls || ""));
      },
      addEdge(a, b, cls) {
        const A = g.nodes[a], B = g.nodes[b];
        const ln = GL.el("line", { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: "gl-edge " + (cls || "") }, layers.edge);
        if (cls) ln.dataset.base = cls;
        edgeEls[GL.ek(a, b)] = ln;
        return ln;
      },
      removeEdge(a, b) { const k = GL.ek(a, b); if (edgeEls[k]) { edgeEls[k].remove(); delete edgeEls[k]; } },
    };
    return H;
  };

  /** A rectangular "bag" box like on the slides. Returns the <g>. */
  GL.drawBag = function (parent, x, y, text, opts = {}) {
    const g = GL.el("g", { class: "gl-bag", transform: `translate(${x},${y})` }, parent);
    const t = GL.el("text", { text }, g);
    const w = opts.w || Math.max(26, text.length * 7.2 + 14), h = opts.h || 24;
    const rect = GL.el("rect", { x: -w / 2, y: -h / 2, width: w, height: h }, g);
    g.insertBefore(rect, t);
    g.w = w; g.h = h;
    return g;
  };

  /** Draw a tree decomposition (tree + bag boxes). Returns handle {bagEls, edgeEls}. opts.onBag(tid), opts.onTreeEdge(s,t) */
  GL.drawTD = function (svg, td, opts = {}) {
    const layers = svg.layers || { edge: svg, node: svg };
    const bagEls = {}, edgeEls = {};
    for (const [s, t] of td.tree.edges) {
      const A = td.tree.nodes[s], B = td.tree.nodes[t];
      const ln = GL.el("line", { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: "gl-tree-edge" }, layers.edge);
      edgeEls[GL.ek(s, t)] = ln;
      if (opts.onTreeEdge) {
        const hit = GL.el("line", { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: "gl-tree-edge hit" }, layers.edge);
        hit.addEventListener("click", (e) => opts.onTreeEdge(s, t, e));
        if (opts.edgeTip) GL.tip(hit, () => opts.edgeTip(s, t));
      }
    }
    for (const tid in td.tree.nodes) {
      const n = td.tree.nodes[tid];
      const label = (opts.format || ((b) => b.join(",")))(td.bags[tid] || []);
      const g = GL.drawBag(layers.node, n.x, n.y, label);
      g.dataset.id = tid;
      if (opts.onBag) g.addEventListener("click", (e) => opts.onBag(tid, e));
      if (opts.bagTip) GL.tip(g, () => opts.bagTip(tid));
      bagEls[tid] = g;
    }
    return {
      bagEls, edgeEls,
      reset() {
        for (const t in bagEls) bagEls[t].setAttribute("class", "gl-bag");
        for (const k in edgeEls) edgeEls[k].setAttribute("class", "gl-tree-edge");
      },
      bagClass(t, cls) { bagEls[t] && bagEls[t].setAttribute("class", "gl-bag " + (cls || "")); },
    };
  };

  /* ---------------- hulls (rounded outlines around point sets) ---------------- */
  function convexHull(pts) {
    const P = pts.map((p) => [p.x, p.y]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const uniq = P.filter((p, i) => i === 0 || p[0] !== P[i - 1][0] || p[1] !== P[i - 1][1]);
    if (uniq.length <= 2) return uniq;
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of uniq) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = uniq.length - 1; i >= 0; i--) { const p = uniq[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    up.pop(); lo.pop();
    return lo.concat(up);
  }
  /** SVG path "d" of the convex hull of pts, inflated by radius pad (rounded corners). */
  GL.hullPath = function (pts, pad = 20) {
    let H = convexHull(pts);
    if (H.length === 0) return "";
    if (H.length === 1) {
      const [x, y] = H[0];
      return `M ${x - pad} ${y} A ${pad} ${pad} 0 1 1 ${x + pad} ${y} A ${pad} ${pad} 0 1 1 ${x - pad} ${y} Z`;
    }
    // ensure positive orientation (shoelace in raw coords)
    let area = 0;
    for (let i = 0; i < H.length; i++) { const a = H[i], b = H[(i + 1) % H.length]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area < 0) H = H.reverse();
    const n = H.length, N = [];
    for (let i = 0; i < n; i++) {
      const a = H[i], b = H[(i + 1) % n];
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      N.push([dy / L, -dx / L]);
    }
    let d = "";
    for (let i = 0; i < n; i++) {
      const p = H[i], nPrev = N[(i - 1 + n) % n], nCur = N[i];
      const s = [p[0] + pad * nPrev[0], p[1] + pad * nPrev[1]];
      const e = [p[0] + pad * nCur[0], p[1] + pad * nCur[1]];
      d += (i === 0 ? `M ${s[0]} ${s[1]} ` : `L ${s[0]} ${s[1]} `) + `A ${pad} ${pad} 0 0 1 ${e[0]} ${e[1]} `;
    }
    return d + "Z";
  };
  /** Draw a hull around node ids of a graph. cls e.g. "c-red" or "c-blue filled". */
  GL.hull = function (svg, g, ids, cls, pad = 20) {
    const pts = ids.map((id) => g.nodes[id]).filter(Boolean);
    const layer = svg.layers ? svg.layers.hull : svg;
    return GL.el("path", { d: GL.hullPath(pts, pad), class: "gl-hull " + (cls || "") }, layer);
  };
  GL.clearHulls = function (svg) { if (svg.layers) svg.layers.hull.innerHTML = ""; };

  /* ---------------- layout ---------------- */
  /** Layered tree layout. adj: {id:[nbrs]}, root. box {x,y,w,h}. Returns {id:{x,y}} */
  GL.treeLayout = function (adj, root, box) {
    const depth = {}, children = {}, order = [];
    const q = [root]; depth[root] = 0; children[root] = [];
    while (q.length) {
      const u = q.shift(); order.push(u);
      for (const v of adj[u] || []) if (!(v in depth)) { depth[v] = depth[u] + 1; children[v] = []; children[u].push(v); q.push(v); }
    }
    const leaves = {}; let leafCount = 0;
    const x = {};
    (function place(u) {
      if (!children[u].length) { x[u] = leafCount++; return; }
      children[u].forEach(place);
      x[u] = (x[children[u][0]] + x[children[u][children[u].length - 1]]) / 2;
    })(root);
    const maxD = Math.max(...Object.values(depth));
    const pos = {};
    for (const u of order) {
      pos[u] = {
        x: box.x + (leafCount <= 1 ? box.w / 2 : (x[u] / (leafCount - 1)) * box.w),
        y: box.y + (maxD === 0 ? box.h / 2 : (depth[u] / maxD) * box.h),
      };
    }
    return pos;
  };
  /** Place nodes on a circle. */
  GL.circleLayout = function (ids, cx, cy, R, start = -Math.PI / 2) {
    const pos = {};
    ids.forEach((id, i) => { const a = start + (2 * Math.PI * i) / ids.length; pos[id] = { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) }; });
    return pos;
  };

  /* ---------------- graph algorithms ---------------- */
  GL.adj = function (vertices, edges) {
    const A = {};
    for (const v of vertices) A[v] = new Set();
    for (const [a, b] of edges) { if (!A[a]) A[a] = new Set(); if (!A[b]) A[b] = new Set(); A[a].add(b); A[b].add(a); }
    return A;
  };
  /** connected components of G \ removed restricted to `within` (default all). Returns array of arrays. */
  GL.components = function (adj, removed = new Set(), within = null) {
    const seen = new Set(), comps = [];
    const allowed = (v) => !removed.has(v) && (!within || within.has(v));
    for (const s in adj) {
      if (!allowed(s) || seen.has(s)) continue;
      const comp = [], st = [s]; seen.add(s);
      while (st.length) {
        const u = st.pop(); comp.push(u);
        for (const w of adj[u]) if (allowed(w) && !seen.has(w)) { seen.add(w); st.push(w); }
      }
      comps.push(comp);
    }
    return comps;
  };
  GL.isConnectedSet = function (adj, set) {
    const S = set instanceof Set ? set : new Set(set);
    if (S.size === 0) return false;
    return GL.components(adj, new Set(), S).length === 1;
  };
  /**
   * Validate a tree decomposition.
   * graph: {nodes, edges}, td: {tree:{nodes,edges}, bags}
   * Returns { ok, coverOK, uncovered:[[a,b]], connOK, badVertices:[v], emptyVertices:[v], treeOK, width, adhesion, small }
   */
  GL.checkTD = function (graph, td) {
    const tids = Object.keys(td.tree.nodes);
    const tAdj = GL.adj(tids, td.tree.edges);
    const treeOK = td.tree.edges.length === tids.length - 1 && GL.isConnectedSet(tAdj, tids);
    const bagSet = {}; for (const t of tids) bagSet[t] = new Set((td.bags[t] || []).map(String));
    const uncovered = [];
    for (const [a, b] of graph.edges) if (!tids.some((t) => bagSet[t].has(String(a)) && bagSet[t].has(String(b)))) uncovered.push([a, b]);
    const badVertices = [], emptyVertices = [];
    for (const v in graph.nodes) {
      const occ = tids.filter((t) => bagSet[t].has(v));
      if (!occ.length) emptyVertices.push(v);
      else if (!GL.isConnectedSet(tAdj, occ)) badVertices.push(v);
    }
    let width = -1; for (const t of tids) width = Math.max(width, bagSet[t].size - 1);
    let adhesion = 0;
    for (const [s, t] of td.tree.edges) adhesion = Math.max(adhesion, [...bagSet[s]].filter((x) => bagSet[t].has(x)).length);
    let small = true;
    for (const s of tids) for (const t of tids) if (s !== t && [...bagSet[s]].every((x) => bagSet[t].has(x))) small = false;
    const coverOK = uncovered.length === 0, connOK = badVertices.length === 0 && emptyVertices.length === 0;
    return { ok: treeOK && coverOK && connOK, treeOK, coverOK, uncovered, connOK, badVertices, emptyVertices, width, adhesion, small };
  };
  /** Nodes of the component of T - st containing t  (i.e. V(T_(s,t))). */
  GL.treeSide = function (treeEdges, s, t) {
    const ids = new Set(); treeEdges.forEach(([a, b]) => { ids.add(a); ids.add(b); });
    const A = GL.adj([...ids], treeEdges.filter(([a, b]) => GL.ek(a, b) !== GL.ek(s, t)));
    return GL.components(A, new Set(), null).find((c) => c.includes(String(t))) || [String(t)];
  };

  /* ---------------- small utils ---------------- */
  GL.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  GL.setStr = (arr) => "{" + [...arr].join(", ") + "}";
  GL.katex = function (tex, el, display = false) {
    if (window.katex) window.katex.render(tex, el, { throwOnError: false, displayMode: display });
    else el.textContent = tex;
  };

  window.GL = GL;
})();
