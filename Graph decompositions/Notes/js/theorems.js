/* =========================================================================
   theorems.js — interactive "Mappa dei teoremi" (Cytoscape + dagre).
   Deep links: theorems.html#<anchor-id>  (e.g. #lemma-1.6 → view A, selected)
               theorems.html#p-twk         (property node → view B)
               theorems.html#deps / #props (just switch view)
   ========================================================================= */
(function () {
  "use strict";
  const D = window.THM_DATA;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const depById = Object.fromEntries(D.deps.map((d) => [d.id, d]));
  const propById = Object.fromEntries(D.props.map((p) => [p.id, p]));

  const state = {
    view: "props",
    sel: null,           // selected node id
    chain: false,        // show only chain of selected
    pathMode: false,
    pathStart: null,
    path: null,          // array of node ids
    search: "",
    off: new Set(),      // filter keys: g:<group>, k:<kind>, e:<edgetype>
  };
  let cy = null;
  const cache = { layout: {}, graph: {} };

  /* ---------------- KaTeX helper ---------------- */
  const mdCache = new Map();
  function md(s) {
    if (!s) return "";
    if (mdCache.has(s)) return mdCache.get(s);
    const out = s.split(/(\$[^$]+\$)/g).map((p) => {
      if (p.length > 2 && p[0] === "$" && p[p.length - 1] === "$") {
        try { return window.katex.renderToString(p.slice(1, -1), { throwOnError: false }); }
        catch (e) { return esc(p); }
      }
      return p;
    }).join("");
    mdCache.set(s, out);
    return out;
  }
  const plain = (s) => (s || "").replace(/\$/g, "").replace(/\\[a-zA-Z]+/g, " ").toLowerCase();

  /* ---------------- tooltip ---------------- */
  const tip = document.createElement("div");
  tip.className = "gl-tip";
  document.body.appendChild(tip);
  function showTip(html, x, y) {
    tip.innerHTML = html;
    tip.classList.add("show");
    const r = tip.getBoundingClientRect(), pad = 16;
    let left = x + pad, top = y + pad;
    if (left + r.width > innerWidth - 8) left = x - r.width - pad;
    if (top + r.height > innerHeight - 8) top = y - r.height - pad;
    tip.style.left = Math.max(6, left) + "px";
    tip.style.top = Math.max(6, top) + "px";
  }
  const hideTip = () => tip.classList.remove("show");

  /* ---------------- text measuring & wrapping ---------------- */
  const FONT = '500 12.5px "Fira Sans", "Helvetica Neue", Arial, sans-serif';
  const ctx = document.createElement("canvas").getContext("2d");
  function textW(s) { ctx.font = FONT; return ctx.measureText(s).width; }
  function wrap(text, max) {
    const words = text.split(" "), lines = [];
    let cur = "";
    for (const w of words) {
      if (!cur) cur = w;
      else if ((cur + " " + w).length <= max) cur += " " + w;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function sizeOf(lines) {
    return { w: Math.max(84, Math.ceil(Math.max(...lines.map(textW))) + 24), h: lines.length * 16 + 14 };
  }

  /* ---------------- graph models per view ---------------- */
  function buildModel(view) {
    if (cache.graph[view]) return cache.graph[view];
    const nodes = [], edges = [];
    if (view === "deps") {
      for (const d of D.deps) {
        const lines = [d.num, ...wrap(d.name, 24)];
        const k = D.kinds[d.kind];
        nodes.push({ id: d.id, group: d.ch, kind: d.kind, label: lines.join("\n"), ...sizeOf(lines), col: k.color, bg: k.bg });
      }
      for (const d of D.deps) for (const u of d.uses) {
        edges.push({ id: u + "->" + d.id, s: u, t: d.id, type: "dep", cross: depById[u].ch !== d.ch });
      }
    } else {
      for (const p of D.props) {
        const lines = wrap(p.label, 24);
        const c = D.clusters[p.cl];
        nodes.push({ id: p.id, group: p.cl, kind: "prop", label: lines.join("\n"), ...sizeOf(lines), col: c.color, bg: "#ffffff" });
      }
      D.propEdges.forEach(([s, t, type, label, ref], i) => {
        edges.push({ id: "e" + i, s, t, type, label, ref, cross: propById[s].cl !== propById[t].cl });
      });
    }
    // adjacency for reasoning: eq edges both ways; "no" edges are not implications
    const out = {}, inn = {};
    nodes.forEach((n) => { out[n.id] = new Set(); inn[n.id] = new Set(); });
    for (const e of edges) {
      if (e.type === "no") continue;
      out[e.s].add(e.t); inn[e.t].add(e.s);
      if (e.type === "eq") { out[e.t].add(e.s); inn[e.s].add(e.t); }
    }
    const model = { nodes, edges, out, inn, byId: Object.fromEntries(nodes.map((n) => [n.id, n])) };
    cache.graph[view] = model;
    return model;
  }

  /* ---------------- layout: dagre per group, groups arranged in rows ---------------- */
  function computeLayout(view) {
    if (cache.layout[view]) return cache.layout[view];
    const M = buildModel(view);
    const rows = view === "deps" ? D.depRows : D.propRows;
    const groups = {};
    M.nodes.forEach((n) => (groups[n.group] = groups[n.group] || []).push(n));
    const boxes = {};
    for (const g in groups) {
      const G = new dagre.graphlib.Graph();
      G.setGraph({ rankdir: "TB", nodesep: view === "deps" ? 16 : 26, ranksep: view === "deps" ? 40 : 62, marginx: 0, marginy: 0 });
      G.setDefaultEdgeLabel(() => ({}));
      groups[g].forEach((n) => G.setNode(n.id, { width: n.w, height: n.h }));
      M.edges.forEach((e) => {
        if (M.byId[e.s].group === g && M.byId[e.t].group === g && e.type !== "no") G.setEdge(e.s, e.t);
      });
      dagre.layout(G);
      const pos = {};
      G.nodes().forEach((id) => { const n = G.node(id); pos[id] = { x: n.x, y: n.y }; });
      boxes[g] = { w: G.graph().width, h: G.graph().height, pos };
    }
    const PADX = view === "deps" ? 110 : 140, PADY = 120;
    const out = {};
    const widths = rows.map((r) => r.filter((g) => boxes[g]).reduce((s, g) => s + boxes[g].w, 0) + PADX * (r.length - 1));
    const maxW = Math.max(...widths);
    let y = 0;
    rows.forEach((r, i) => {
      let x = (maxW - widths[i]) / 2;
      const rh = Math.max(...r.map((g) => (boxes[g] ? boxes[g].h : 0)));
      r.forEach((g) => {
        const b = boxes[g];
        if (!b) return;
        for (const id in b.pos) out[id] = { x: x + b.pos[id].x, y: y + b.pos[id].y };
        x += b.w + PADX;
      });
      y += rh + PADY;
    });
    cache.layout[view] = out;
    return out;
  }

  /* ---------------- cytoscape elements ---------------- */
  function elementsFor(view) {
    const M = buildModel(view), pos = computeLayout(view);
    const els = [];
    const groupMeta = view === "deps" ? D.chapters : D.clusters;
    for (const g of new Set(M.nodes.map((n) => n.group))) {
      const m = groupMeta[g];
      els.push({ group: "nodes", data: { id: "g:" + g, label: m.label, col: m.color, bg: m.bg || "#f5f7fb", isGroup: true }, classes: "grp" });
    }
    for (const n of M.nodes) {
      els.push({
        group: "nodes",
        data: { id: n.id, parent: "g:" + n.group, label: n.label, w: n.w, h: n.h, col: n.col, bg: n.bg, kind: n.kind, grp: n.group },
        position: { ...pos[n.id] },
        classes: "item k-" + n.kind,
      });
    }
    for (const e of M.edges) {
      els.push({
        group: "edges",
        data: { id: e.id, source: e.s, target: e.t, type: e.type, label: e.label || "", ref: e.ref || "" },
        classes: "t-" + e.type + (e.cross ? " cross" : ""),
      });
    }
    return els;
  }

  const SKY = "#1e88e5", GREEN = "#00965e", VIOLET = "#7a6fac", ORANGE = "#f08c00";
  const style = [
    { selector: "node", style: {
      shape: "round-rectangle", label: "data(label)",
      "font-family": '"Fira Sans", "Helvetica Neue", Arial, sans-serif', "font-size": 12.5, "font-weight": 500,
      "text-wrap": "wrap", "text-max-width": 1000, "text-valign": "center", "text-halign": "center",
      "line-height": 1.28, color: "#1b2330", "background-color": "data(bg)", "border-color": "data(col)",
      "border-width": 2, "transition-property": "opacity, background-color, border-color", "transition-duration": "0.15s",
    } },
    { selector: "node[w]", style: { width: "data(w)", height: "data(h)" } },
    { selector: "node.k-prop", style: { "border-width": 2.2, "font-size": 12.5 } },
    { selector: "node.k-thm", style: { "border-width": 3 } },
    { selector: "node.k-ext", style: { "border-style": "dashed" } },
    { selector: "node.grp", style: {
      shape: "round-rectangle", label: "data(label)", "text-valign": "top", "text-halign": "center",
      "font-size": 17, "font-weight": 700, color: "data(col)", "text-margin-y": -6,
      "background-color": "data(bg)", "background-opacity": 0.38, "border-color": "data(col)",
      "border-width": 1.5, "border-style": "dashed", "border-opacity": 0.6, padding: 22,
    } },
    { selector: "edge", style: {
      width: 1.5, "line-color": "#a9b2bf", "target-arrow-color": "#a9b2bf", "target-arrow-shape": "triangle",
      "arrow-scale": 0.85, "curve-style": "bezier", opacity: 0.9,
      "transition-property": "opacity, line-color, width", "transition-duration": "0.15s",
    } },
    { selector: "edge.cross", style: { opacity: 0.35 } },
    { selector: "edge.t-imp, edge.t-eq, edge.t-loss, edge.t-aux, edge.t-no", style: {
      label: "data(label)", "font-size": 10, "font-family": '"Fira Sans", Arial, sans-serif', color: "#475467",
      "text-background-color": "#ffffff", "text-background-opacity": 0.92, "text-background-padding": 2,
      "text-background-shape": "roundrectangle", "line-color": "#6b7686", "target-arrow-color": "#6b7686", width: 1.8,
    } },
    { selector: "edge.t-eq", style: {
      "line-color": "#00549f", "target-arrow-color": "#00549f", "source-arrow-color": "#00549f",
      "source-arrow-shape": "triangle", width: 2.6, color: "#00549f", "font-weight": 600,
    } },
    { selector: "edge.t-loss", style: { "line-style": "dashed", "line-dash-pattern": [7, 4], "line-color": "#0098a1", "target-arrow-color": "#0098a1", color: "#00747b" } },
    { selector: "edge.t-aux", style: { "line-style": "dotted", "line-color": "#b8c0cc", "target-arrow-color": "#b8c0cc", "target-arrow-shape": "vee", width: 1.5, color: "#8a94a3", "font-size": 9.5 } },
    { selector: "edge.t-no", style: { "line-style": "dashed", "line-color": "#cc071e", "target-arrow-color": "#cc071e", "target-arrow-shape": "tee", color: "#cc071e", "font-weight": 600 } },
    { selector: "edge.cross.t-imp, edge.cross.t-eq, edge.cross.t-loss, edge.cross.t-no", style: { opacity: 0.75 } },
    { selector: "edge.cross.t-aux", style: { opacity: 0.45 } },

    /* interaction states */
    { selector: "node.item.hover", style: { "underlay-color": "#00549f", "underlay-opacity": 0.12, "underlay-padding": 5 } },
    { selector: ".faded", style: { opacity: 0.13 } },
    { selector: "edge.faded", style: { opacity: 0.05 } },
    { selector: "node.grp.faded", style: { opacity: 0.35 } },
    { selector: "node.anc", style: { "border-color": SKY, "border-width": 3.2, "background-color": "#e3f1fd", opacity: 1 } },
    { selector: "node.desc", style: { "border-color": GREEN, "border-width": 3.2, "background-color": "#e3f5ec", opacity: 1 } },
    { selector: "node.both", style: { "border-color": VIOLET, "border-width": 3.2, "background-color": "#f0eef7", opacity: 1 } },
    { selector: "edge.anc-e", style: { "line-color": SKY, "target-arrow-color": SKY, "source-arrow-color": SKY, width: 3, opacity: 1, color: "#0d5fb0" } },
    { selector: "edge.desc-e", style: { "line-color": GREEN, "target-arrow-color": GREEN, "source-arrow-color": GREEN, width: 3, opacity: 1, color: "#00744a" } },
    { selector: "node.sel", style: {
      "border-color": "#e0a100", "border-width": 4.5, "background-color": "#fff3c4", opacity: 1,
      "underlay-color": "#ffd54a", "underlay-opacity": 0.55, "underlay-padding": 7, "z-index": 20,
    } },
    { selector: "node.match", style: { "underlay-color": "#ffd54a", "underlay-opacity": 0.8, "underlay-padding": 6, opacity: 1 } },
    { selector: "node.path", style: { "border-color": ORANGE, "border-width": 4, "background-color": "#fff3e0", opacity: 1 } },
    { selector: "node.path-start", style: { "underlay-color": ORANGE, "underlay-opacity": 0.45, "underlay-padding": 7 } },
    { selector: "edge.path-e", style: { "line-color": ORANGE, "target-arrow-color": ORANGE, "source-arrow-color": ORANGE, width: 4.2, opacity: 1, color: "#9a5a00", "z-index": 30 } },
    { selector: ".hide", style: { display: "none" } },
  ];

  function themedStyle() {
    if (document.documentElement.dataset.theme !== "dark") return style;

    const tokens = {
      "#ffffff": "--bg", "#f5f7fb": "--bg-soft", "#eef0f3": "--bg-softer",
      "#1b2330": "--ink", "#475467": "--ink-soft", "#667085": "--muted", "#8a94a3": "--muted",
      "#6b7686": "--muted", "#a9b2bf": "--muted", "#b8c0cc": "--muted",
      "#00549f": "--blue", "#0d5fb0": "--blue", [SKY]: "--sky",
      [GREEN]: "--green", "#00744a": "--green", "#cc071e": "--red", "#e30066": "--magenta",
      "#0098a1": "--teal", "#00747b": "--teal", [VIOLET]: "--violet",
      [ORANGE]: "--orange", "#9a5a00": "--orange",
      "#e8f0fa": "--blue-bg", "#e3f1fd": "--blue-bg",
      "#e6f5ef": "--green-bg", "#e3f5ec": "--green-bg", "#fcebed": "--red-bg",
      "#e5f5f6": "--teal-bg", "#f0eef7": "--violet-bg",
      "#fde8f1": "--magenta-bg", "#fff3e0": "--orange-bg", "#fff3c4": "--idea-bg",
    };
    const css = getComputedStyle(document.documentElement);
    const palette = Object.fromEntries(Object.entries(tokens).map(([color, token]) => [color, css.getPropertyValue(token).trim()]));
    const recolor = value => palette[value] ?? value;
    return style.map(rule => ({
      selector: rule.selector,
      style: Object.fromEntries(Object.entries(rule.style).map(([property, value]) => {
        if (value === "data(bg)") return [property, node => recolor(node.data("bg"))];
        if (value === "data(col)") return [property, node => recolor(node.data("col"))];
        return [property, recolor(value)];
      })),
    }));
  }

  document.addEventListener("graph-themechange", () => {
    if (cy) cy.style(themedStyle());
  });

  /* ---------------- reasoning ---------------- */
  function reach(adj, start) {
    const seen = new Set([start]), q = [start];
    while (q.length) { const u = q.shift(); for (const w of adj[u] || []) if (!seen.has(w)) { seen.add(w); q.push(w); } }
    seen.delete(start);
    return seen;
  }
  function shortestPath(adj, a, b) {
    const prev = { [a]: null }, q = [a];
    while (q.length) {
      const u = q.shift();
      if (u === b) break;
      for (const w of adj[u] || []) if (!(w in prev)) { prev[w] = u; q.push(w); }
    }
    if (!(b in prev)) return null;
    const p = []; for (let x = b; x != null; x = prev[x]) p.unshift(x);
    return p;
  }

  /* ---------------- chain mode: re-layout only the chain ---------------- */
  let elKey = null;
  function chainSet() {
    if (!state.chain) return null;
    if (state.path) return new Set(state.path);
    if (state.sel) {
      const M = buildModel(state.view);
      return new Set([state.sel, ...reach(M.inn, state.sel), ...reach(M.out, state.sel)]);
    }
    return null;
  }
  function chainElements(ids) {
    const M = buildModel(state.view);
    const G = new dagre.graphlib.Graph();
    G.setGraph({ rankdir: "TB", nodesep: 24, ranksep: state.view === "deps" ? 48 : 66 });
    G.setDefaultEdgeLabel(() => ({}));
    ids.forEach((id) => { const n = M.byId[id]; G.setNode(id, { width: n.w, height: n.h }); });
    M.edges.forEach((e) => { if (ids.has(e.s) && ids.has(e.t) && e.type !== "no") G.setEdge(e.s, e.t); });
    dagre.layout(G);
    const els = elementsFor(state.view).filter((el) =>
      el.group === "nodes" ? ids.has(el.data.id) : ids.has(el.data.source) && ids.has(el.data.target));
    els.forEach((el) => {
      if (el.group !== "nodes") return;
      delete el.data.parent;
      const p = G.node(el.data.id);
      el.position = { x: p.x, y: p.y };
    });
    return els;
  }
  /** make sure the right elements are in the graph; returns true if they changed */
  function ensureElements() {
    const ids = chainSet();
    const key = state.view + (ids ? ":" + [...ids].sort().join(",") : "");
    if (key === elKey) return false;
    elKey = key;
    cy.elements().remove();
    cy.add(ids ? chainElements(ids) : elementsFor(state.view));
    return true;
  }

  /* ---------------- refresh visual state ---------------- */
  function refresh() {
    if (!cy) return;
    const changed = ensureElements();
    const M = buildModel(state.view);
    let anc = new Set(), desc = new Set();
    if (state.sel) { anc = reach(M.inn, state.sel); desc = reach(M.out, state.sel); }
    const chainIds = state.sel ? new Set([state.sel, ...anc, ...desc]) : null;
    const pathSet = state.path ? new Set(state.path) : null;
    const q = state.search.trim().toLowerCase();
    const matches = q ? new Set(M.nodes.filter((n) => searchText(n.id).includes(q)).map((n) => n.id)) : null;

    cy.batch(() => {
      cy.elements().removeClass("faded anc desc both sel match path path-start anc-e desc-e path-e hide");
      // visibility
      cy.nodes(".item").forEach((n) => {
        const id = n.id(), d = n.data();
        let hidden = state.off.has("g:" + d.grp) || state.off.has("k:" + d.kind);
        if (state.chain && chainIds && !chainIds.has(id)) hidden = true;
        if (state.chain && pathSet && !pathSet.has(id)) hidden = true;
        if (hidden) n.addClass("hide");
      });
      cy.edges().forEach((e) => { if (state.off.has("e:" + e.data("type"))) e.addClass("hide"); });
      cy.nodes(".grp").forEach((g) => { if (g.children().not(".hide").length === 0) g.addClass("hide"); });

      if (pathSet) {
        cy.elements().not(".grp").addClass("faded");
        state.path.forEach((id, i) => {
          cy.getElementById(id).removeClass("faded").addClass("path");
          if (i > 0) edgesBetween(state.path[i - 1], id).removeClass("faded").addClass("path-e");
        });
      } else if (state.sel) {
        cy.elements().not(".grp").addClass("faded");
        cy.getElementById(state.sel).removeClass("faded").addClass("sel");
        for (const id of anc) cy.getElementById(id).removeClass("faded").addClass(desc.has(id) ? "both" : "anc");
        for (const id of desc) if (!anc.has(id)) cy.getElementById(id).removeClass("faded").addClass("desc");
        const A = new Set([...anc, state.sel]), Dd = new Set([...desc, state.sel]);
        cy.edges().forEach((e) => {
          const t = e.data("type"); if (t === "no") return;
          const s = e.source().id(), g = e.target().id();
          const fwd = (x, y) => (t === "eq" ? (x(s) && y(g)) || (x(g) && y(s)) : x(s) && y(g));
          if (fwd((v) => anc.has(v), (v) => A.has(v))) e.removeClass("faded").addClass("anc-e");
          else if (fwd((v) => Dd.has(v), (v) => desc.has(v))) e.removeClass("faded").addClass("desc-e");
        });
      }
      if (state.pathMode && state.pathStart) cy.getElementById(state.pathStart).removeClass("faded").addClass("path-start");
      if (matches) {
        cy.nodes(".item").forEach((n) => {
          if (matches.has(n.id())) n.removeClass("faded").addClass("match");
          else if (!state.sel && !pathSet) n.addClass("faded");
        });
        if (!state.sel && !pathSet) cy.edges().addClass("faded");
      }
    });
    $("#btn-chain").classList.toggle("on", state.chain);
    $("#btn-path").classList.toggle("on", state.pathMode);
    if (changed) {
      cy.stop(true, false);
      if (chainSet()) cy.fit(cy.elements(), 50);
      else {
        cy.fit(cy.elements(), 30);
        if (state.sel) { const n = cy.getElementById(state.sel); cy.zoom({ level: 0.95, position: n.position() }); cy.center(n); }
      }
    }
    return changed;
  }
  function edgesBetween(a, b) {
    return cy.edges().filter((e) => {
      const s = e.source().id(), t = e.target().id(), ty = e.data("type");
      if (ty === "no") return false;
      return (s === a && t === b) || (ty === "eq" && s === b && t === a) || (s === b && t === a);
    });
  }
  function searchText(id) {
    if (state.view === "deps") {
      const d = depById[id];
      return [d.num, d.name, d.id, plain(d.st), plain(d.in), D.kinds[d.kind].label].join(" ").toLowerCase();
    }
    const p = propById[id];
    const ref = depById[p.ref];
    return [p.label, p.id, plain(p.st), plain(p.in), ref ? ref.num + " " + ref.name : ""].join(" ").toLowerCase();
  }

  /* ---------------- panel ---------------- */
  const panel = $("#panel");
  function nodeTitle(view, id) {
    if (view === "deps") { const d = depById[id]; return d.num + " · " + d.name; }
    return propById[id].label;
  }
  function chip(view, id, extra, cls) {
    const isDep = view === "deps";
    const k = isDep ? D.kinds[depById[id].kind] : D.clusters[propById[id].cl];
    const title = isDep ? depById[id].num + " · " + depById[id].name : propById[id].label;
    return `<button class="nchip ${cls || ""}" data-goto="${id}" style="--kc:${k.color};--kb:${k.bg || "#f5f7fb"}">${esc(title)}${extra ? `<small>${extra}</small>` : ""}</button>`;
  }
  function chipList(items) { return items.length ? `<div class="chips">${items.join("")}</div>` : `<div class="empty">nessuno</div>`; }

  function panelWelcome() {
    const isDeps = state.view === "deps";
    panel.innerHTML = `<div class="welcome">
      <span class="kind" style="--kc:var(--blue);background:var(--blue)">Guida</span>
      <h2>${isDeps ? "Dipendenze tra risultati" : "Implicazioni tra proprietà"}</h2>
      ${isDeps
        ? `<p>Ogni nodo è una definizione, un lemma o un teorema del corso. Una freccia <b>X → Y</b> significa: <i>X è usato per dimostrare (o definire) Y</i>.</p>`
        : `<p>Ogni nodo è una <b>proprietà</b> che un grafo può avere. Una freccia <b>A ⇒ B</b> significa: <i>se G ha A, allora ha B</i>; l'etichetta dice quale risultato del corso lo garantisce.</p>
           <p>Frecce blu a due punte = <b>equivalenze</b>; tratteggiato teal = implicazione <b>con perdita</b>; puntinato grigio = <b>ingrediente</b> della dimostrazione; rosso con barra = <b>non</b> implica.</p>`}
      <ul>
        <li><b>Passa sopra</b> un nodo per leggere l'enunciato.</li>
        <li><b>Clicca</b> un nodo: in <span style="color:${SKY};font-weight:700">blu</span> ciò da cui dipende, in <span style="color:${GREEN};font-weight:700">verde</span> ciò che ne segue${isDeps ? "" : `, in <span style="color:${VIOLET};font-weight:700">viola</span> ciò che è sia causa che conseguenza (equivalenze, cicli)`}.</li>
        <li><b>Solo catena</b> nasconde tutto il resto; <b>Percorso</b> trova una catena di implicazioni tra due nodi.</li>
        ${isDeps ? "" : "<li>Clicca un'<b>etichetta di freccia</b> per vedere il teorema che giustifica l'implicazione.</li>"}
        <li>Cerca per numero (<code>1.6</code>), nome o parola chiave; <kbd>Invio</kbd> salta al primo risultato, <kbd>Esc</kbd> annulla.</li>
      </ul>
      <p class="muted">Suggerimento: ${isDeps
        ? `prova con <a href="#thm-4.16">Thm 4.16</a> e attiva “Solo catena” per vedere tutto ciò che serve per la dualità tw+1 = mcn = cn = bn.`
        : `clicca <b>tw(G) ≤ k</b>: è il nodo centrale; nota il ciclo tw ≤ k ⇒ mcn ⇒ cn ⇒ bn ⇒ tw ≤ k che dimostra il Thm 4.16.`}</p>
    </div>`;
  }

  function panelNode(id) {
    const M = buildModel(state.view);
    const anc = reach(M.inn, id), desc = reach(M.out, id);
    const legend = `<div class="hl-legend"><span><i style="background:${SKY}"></i>dipende da (${anc.size})</span><span><i style="background:${GREEN}"></i>abilita (${desc.size})</span></div>`;
    if (state.view === "deps") {
      const d = depById[id], k = D.kinds[d.kind];
      const users = D.deps.filter((x) => x.uses.includes(id));
      panel.innerHTML = `
        <span class="kind" style="background:${k.color}">${k.label}</span><span class="chap">${esc(D.chapters[d.ch].label)}</span>
        <h2>${esc(d.num)} · ${esc(d.name)}</h2>
        <div class="stmt" style="--kc:${k.color};--kb:${k.bg}">${md(d.st)}</div>
        <div class="intu"><b>Intuizione.</b> ${md(d.in)}</div>
        ${legend}
        <h3>Usa</h3>${chipList(d.uses.map((u) => chip("deps", u, "", "anc")))}
        <h3>Serve per</h3>${chipList(users.map((u) => chip("deps", u.id, "", "desc")))}
        <a class="open-notes" href="index.html#${encodeURIComponent(id)}">Apri negli appunti →</a>`;
    } else {
      const p = propById[id], c = D.clusters[p.cl], ref = depById[p.ref];
      const E = D.propEdges.map((e, i) => ({ s: e[0], t: e[1], type: e[2], label: e[3], ref: e[4], i }));
      const via = (e) => esc(e.label) + (e.type === "loss" ? " · con perdita" : e.type === "aux" ? " · ingrediente" : "");
      const eqs = E.filter((e) => e.type === "eq" && (e.s === id || e.t === id)).map((e) => chip("props", e.s === id ? e.t : e.s, esc(e.label), "both"));
      const outs = E.filter((e) => e.s === id && e.type !== "eq" && e.type !== "no").map((e) => chip("props", e.t, via(e), "desc"));
      const ins = E.filter((e) => e.t === id && e.type !== "eq" && e.type !== "no").map((e) => chip("props", e.s, via(e), "anc"));
      const nos = E.filter((e) => e.type === "no" && (e.s === id || e.t === id)).map((e) => chip("props", e.s === id ? e.t : e.s, (e.s === id ? "non implica · " : "non è implicato da · ") + esc(e.label)));
      panel.innerHTML = `
        <span class="kind" style="background:${c.color}">Proprietà</span><span class="chap">${esc(c.label)}</span>
        <h2>${esc(p.label)}</h2>
        <div class="stmt" style="--kc:${c.color};--kb:${c.bg}">${md(p.st)}</div>
        <div class="intu"><b>Intuizione.</b> ${md(p.in)}</div>
        ${legend}
        ${eqs.length ? `<h3>Equivalente a ⇔</h3>${chipList(eqs)}` : ""}
        <h3>Se vale, allora ⇒</h3>${chipList(outs)}
        <h3>È garantita da ⇐</h3>${chipList(ins)}
        ${nos.length ? `<h3>Attenzione ⇏</h3>${chipList(nos)}` : ""}
        ${ref ? `<h3>Risultato di riferimento</h3>${chip("deps", ref.id, "vedi nella mappa delle dipendenze")}` : ""}
        <a class="open-notes" href="index.html#${encodeURIComponent(p.ref)}">Apri ${ref ? esc(ref.num) : ""} negli appunti →</a>`;
    }
  }

  function panelEdge(edge) {
    const d = edge.data(), ref = depById[d.ref];
    const sP = propById[d.source], tP = propById[d.target];
    const sym = { imp: "⇓  implica", eq: "⇕  equivalenti", loss: "⇓  implica (con perdita)", aux: "⇣  ingrediente della dimostrazione", no: "⇏  NON implica" }[d.type];
    panel.innerHTML = `
      <span class="kind" style="background:${d.type === "no" ? "var(--red)" : "var(--blue)"}">${esc(D.edgeTypes[d.type].label)}</span>
      <h2>${esc(d.label)}</h2>
      <div class="chips">${chip("props", sP.id)}</div>
      <div class="edge-arrow">${sym}</div>
      <div class="chips">${chip("props", tP.id)}</div>
      ${ref ? `<h3>Perché vale</h3>
        <div class="stmt" style="--kc:${D.kinds[ref.kind].color};--kb:${D.kinds[ref.kind].bg}"><b>${esc(ref.num)} · ${esc(ref.name)}.</b> ${md(ref.st)}</div>
        <div class="intu"><b>Intuizione.</b> ${md(ref.in)}</div>
        <a class="open-notes" href="index.html#${encodeURIComponent(ref.id)}">Apri ${esc(ref.num)} negli appunti →</a>` : ""}`;
  }

  function panelPath(a, b, path, note) {
    const view = state.view;
    if (!path) {
      panel.innerHTML = `<span class="kind" style="background:var(--orange)">Percorso</span>
        <h2>Nessun percorso</h2><p>Non c'è una catena di frecce da <b>${esc(nodeTitle(view, a))}</b> a <b>${esc(nodeTitle(view, b))}</b>, in nessuna delle due direzioni.</p>`;
      return;
    }
    let html = `<span class="kind" style="background:var(--orange)">Percorso</span><h2>${path.length - 1} passi</h2>`;
    if (note) html += `<p class="muted">${note}</p>`;
    html += `<ul class="pathlist">`;
    path.forEach((id, i) => {
      if (i > 0) {
        let lab = "";
        if (view === "props") {
          const e = D.propEdges.find((x) => (x[0] === path[i - 1] && x[1] === id) || (x[1] === path[i - 1] && x[0] === id));
          if (e) lab = (e[2] === "eq" ? "⇔ " : "⇒ ") + e[3];
        } else lab = "↓ usato in";
        html += `<li class="via">${esc(lab)}</li>`;
      }
      html += `<li>${chip(view, id)}</li>`;
    });
    panel.innerHTML = html + `</ul><button class="btn" id="path-clear">Chiudi percorso</button>`;
    $("#path-clear").onclick = () => { state.path = null; state.pathStart = null; refresh(); panelWelcome(); };
  }

  panel.addEventListener("click", (e) => {
    const b = e.target.closest("[data-goto]");
    if (!b) return;
    const id = b.dataset.goto;
    if (depById[id] && state.view !== "deps") setView("deps");
    else if (propById[id] && state.view !== "props") setView("props");
    select(id, true);
  });

  /* ---------------- selection ---------------- */
  function select(id, center) {
    state.sel = id;
    state.path = null;
    refresh();
    panelNode(id);
    openPanelMobile(true);
    history.replaceState(null, "", "#" + id);
    if (center && !chainSet()) {
      const n = cy.getElementById(id);
      cy.stop(true, false);
      if (n && n.length) {
        const z = Math.max(cy.zoom(), 0.95), pos = n.position();
        const top = $("#cy").getBoundingClientRect().top;
        // on phones the bottom sheet covers the lower 55% of the screen
        const visH = innerWidth <= 900 ? Math.max(120, innerHeight * 0.45 - top) : cy.height();
        cy.animate({ zoom: z, pan: { x: cy.width() / 2 - pos.x * z, y: visH / 2 - pos.y * z } }, { duration: 420 });
      }
    }
  }
  function clearSel() {
    state.sel = null; state.path = null; state.pathStart = null;
    refresh(); panelWelcome();
    history.replaceState(null, "", location.pathname + location.search);
  }

  /* ---------------- filters & legend ---------------- */
  function buildFilters() {
    const f = $("#filters");
    let html = "";
    if (state.view === "deps") {
      html += `<span class="flabel">Capitoli:</span>`;
      const chapters = Object.keys(D.chapters).sort((a, b) => Number(a) - Number(b));
      for (const ch of chapters) html += `<button class="chip ${state.off.has("g:" + ch) ? "off" : ""}" data-key="g:${ch}" style="--cc:${D.chapters[ch].color}"><span class="dot"></span>${esc(D.chapters[ch].label)}</button>`;
      html += `<span class="flabel" style="margin-left:10px">Tipi:</span>`;
      for (const k in D.kinds) html += `<button class="chip small ${state.off.has("k:" + k) ? "off" : ""}" data-key="k:${k}" style="--cc:${D.kinds[k].color}"><span class="dot"></span>${esc(D.kinds[k].label)}</button>`;
    } else {
      html += `<span class="flabel">Temi:</span>`;
      for (const c in D.clusters) html += `<button class="chip ${state.off.has("g:" + c) ? "off" : ""}" data-key="g:${c}" style="--cc:${D.clusters[c].color}"><span class="dot"></span>${esc(D.clusters[c].label)}</button>`;
      html += `<span class="flabel" style="margin-left:10px">Frecce:</span>`;
      for (const t of ["aux", "no"]) html += `<button class="chip small ${state.off.has("e:" + t) ? "off" : ""}" data-key="e:${t}" style="--cc:${t === "no" ? "#cc071e" : "#9aa3ae"}"><span class="dot"></span>${esc(D.edgeTypes[t].label)}</button>`;
    }
    html += `<button class="chip small" data-key="__all" style="--cc:var(--blue)">mostra tutto</button>`;
    f.innerHTML = html;
  }
  $("#filters").addEventListener("click", (e) => {
    const b = e.target.closest("[data-key]");
    if (!b) return;
    const k = b.dataset.key;
    if (k === "__all") state.off.clear();
    else if (e.altKey || e.metaKey) { // solo this one
      const prefix = k.slice(0, 2);
      const all = [...b.parentElement.querySelectorAll(`[data-key^="${prefix}"]`)].map((x) => x.dataset.key);
      all.forEach((x) => state.off.add(x)); state.off.delete(k);
    } else state.off.has(k) ? state.off.delete(k) : state.off.add(k);
    buildFilters(); refresh();
  });

  function edgeSwatch(type) {
    const st = {
      imp: `stroke="#6b7686"`, eq: `stroke="#00549f" stroke-width="2.6"`, loss: `stroke="#0098a1" stroke-dasharray="5 3"`,
      aux: `stroke="#b8c0cc" stroke-dasharray="1.5 2.5"`, no: `stroke="#cc071e" stroke-dasharray="5 3"`, dep: `stroke="#a9b2bf"`,
    }[type];
    const col = { imp: "#6b7686", eq: "#00549f", loss: "#0098a1", aux: "#b8c0cc", no: "#cc071e", dep: "#a9b2bf" }[type];
    const head = type === "no" ? `<line x1="30" y1="2" x2="30" y2="12" stroke="${col}" stroke-width="2"/>` : `<path d="M24 3 L32 7 L24 11 Z" fill="${col}"/>`;
    const tail = type === "eq" ? `<path d="M10 3 L2 7 L10 11 Z" fill="${col}"/>` : "";
    return `<svg width="34" height="14"><line x1="3" y1="7" x2="28" y2="7" ${st} stroke-width="${type === "eq" ? 2.6 : 1.8}"/>${head}${tail}</svg>`;
  }
  function buildLegend() {
    const L = $("#legend");
    let html = `<div class="lt">Legenda <span>▾</span></div>`;
    if (state.view === "deps") {
      for (const k in D.kinds) html += `<div class="row"><span class="sw" style="--kc:${D.kinds[k].color};--kb:${D.kinds[k].bg}"></span>${esc(D.kinds[k].label)}</div>`;
      html += `<div class="row">${edgeSwatch("dep")} X usato per Y</div>`;
    } else {
      for (const t of ["imp", "eq", "loss", "aux", "no"]) html += `<div class="row">${edgeSwatch(t)} ${esc(D.edgeTypes[t].label)}</div>`;
    }
    html += `<div class="row"><span class="sw" style="--kc:${SKY};--kb:#e3f1fd"></span>dipende da (selezione)</div>
             <div class="row"><span class="sw" style="--kc:${GREEN};--kb:#e3f5ec"></span>segue da (selezione)</div>`;
    if (state.view === "props") html += `<div class="row"><span class="sw" style="--kc:${VIOLET};--kb:#f0eef7"></span>entrambi (equivalenze/cicli)</div>`;
    L.innerHTML = html;
  }
  $("#legend").addEventListener("click", (e) => { if (e.target.closest(".lt")) $("#legend").classList.toggle("collapsed"); });

  /* ---------------- view switching ---------------- */
  function setView(view) {
    if (view === state.view && cy && cy.nodes().length) return;
    state.view = view;
    state.sel = null; state.path = null; state.pathStart = null; state.chain = false;
    state.off.clear();
    document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    elKey = null;
    buildFilters(); buildLegend(); refresh(); panelWelcome();
    cy.fit(cy.elements(), 30);
  }
  document.querySelectorAll(".seg-btn").forEach((b) => b.addEventListener("click", () => {
    setView(b.dataset.view);
    history.replaceState(null, "", "#" + b.dataset.view);
  }));

  /* ---------------- toolbar ---------------- */
  $("#btn-fit").onclick = () => cy.fit(cy.elements().not(".hide"), 30);
  $("#btn-reset").onclick = () => {
    state.off.clear(); state.chain = false; state.pathMode = false; state.search = ""; $("#search").value = "";
    $("#mode-banner").hidden = true;
    buildFilters(); clearSel(); cy.fit(cy.elements(), 30);
  };
  $("#btn-chain").onclick = () => {
    state.chain = !state.chain;
    refresh();
  };
  $("#btn-path").onclick = () => {
    state.pathMode = !state.pathMode;
    state.pathStart = null;
    const bn = $("#mode-banner");
    bn.hidden = !state.pathMode;
    bn.textContent = "Percorso: clicca il nodo di partenza";
    refresh();
  };
  const searchEl = $("#search");
  searchEl.addEventListener("input", () => { state.search = searchEl.value; refresh(); });
  searchEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const n = cy.nodes(".match").not(".hide").first();
      if (n.length) { state.search = ""; searchEl.value = ""; select(n.id(), true); }
    } else if (e.key === "Escape") { state.search = ""; searchEl.value = ""; refresh(); searchEl.blur(); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.activeElement !== searchEl) {
      if (state.pathMode) $("#btn-path").click();
      clearSel();
    } else if (e.key === "/" && document.activeElement !== searchEl) { e.preventDefault(); searchEl.focus(); }
  });

  /* ---------------- mobile panel ---------------- */
  const toggle = $("#panel-toggle");
  function openPanelMobile(open) {
    if (innerWidth > 900) return;
    panel.classList.toggle("open", open);
    toggle.classList.toggle("up", open);
    toggle.textContent = open ? "×" : "ⓘ";
  }
  toggle.onclick = () => openPanelMobile(!panel.classList.contains("open"));

  /* ---------------- deep links ---------------- */
  function handleHash() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (!h) return;
    if (h === "deps" || h === "props") { setView(h); return; }
    if (depById[h]) { if (state.view !== "deps") setView("deps"); state.off.clear(); buildFilters(); select(h, true); }
    else if (propById[h]) { if (state.view !== "props") setView("props"); state.off.clear(); buildFilters(); select(h, true); }
  }
  window.addEventListener("hashchange", handleHash);

  /* ---------------- init ---------------- */
  function init() {
    cy = cytoscape({
      container: $("#cy"),
      elements: [],
      style: themedStyle(),
      layout: { name: "preset" },
      minZoom: 0.12, maxZoom: 2.6,
      boxSelectionEnabled: false, autoungrabify: false, selectionType: "single",
    });
    cy.on("tap", "node.item", (e) => {
      const id = e.target.id();
      hideTip();
      if (state.pathMode) {
        if (!state.pathStart) {
          state.pathStart = id; state.sel = null; state.path = null;
          $("#mode-banner").textContent = "Percorso: ora clicca il nodo d'arrivo";
          refresh();
          return;
        }
        const a = state.pathStart, b = id, M = buildModel(state.view);
        let path = shortestPath(M.out, a, b), note = "";
        if (!path) { const r = shortestPath(M.out, b, a); if (r) { path = r; note = "Non c'è un percorso nella direzione scelta: ecco quello inverso."; } }
        state.path = path; state.pathStart = null; state.sel = null;
        state.pathMode = false; $("#mode-banner").hidden = true;
        refresh(); panelPath(a, b, path, note); openPanelMobile(true);
        if (path) cy.animate({ fit: { eles: cy.collection(path.map((p) => cy.getElementById(p))), padding: 80 } }, { duration: 450 });
        return;
      }
      if (state.sel === id) clearSel(); else select(id, false);
    });
    cy.on("tap", "edge", (e) => {
      if (state.view !== "props") return;
      hideTip();
      panelEdge(e.target); openPanelMobile(true);
    });
    cy.on("tap", (e) => { if (e.target === cy && !state.pathMode) clearSel(); });
    cy.on("tap", "node.grp", (e) => {   // click on chapter box → select nothing, just zoom
      cy.animate({ fit: { eles: e.target, padding: 40 } }, { duration: 350 });
    });

    cy.on("mouseover", "node.item", (e) => {
      const n = e.target; n.addClass("hover");
      $("#cy").style.cursor = "pointer";
      const id = n.id();
      let html;
      if (state.view === "deps") { const d = depById[id]; html = `<div class="t-head">${esc(d.num)} · ${esc(d.name)}</div>${md(d.st)}`; }
      else { const p = propById[id]; html = `<div class="t-head">${esc(p.label)}</div>${md(p.st)}`; }
      const oe = e.originalEvent; if (oe) showTip(html, oe.clientX, oe.clientY);
      n.scratch("_tip", html);
    });
    cy.on("mousemove", "node.item", (e) => { const oe = e.originalEvent, h = e.target.scratch("_tip"); if (oe && h) showTip(h, oe.clientX, oe.clientY); });
    cy.on("mouseout", "node.item", (e) => { e.target.removeClass("hover"); hideTip(); $("#cy").style.cursor = ""; });
    cy.on("mouseover", "edge", (e) => {
      if (state.view !== "props") return;
      const d = e.target.data(), ref = depById[d.ref];
      const html = `<div class="t-head">${esc(propById[d.source].label)} ${d.type === "eq" ? "⇔" : d.type === "no" ? "⇏" : "⇒"} ${esc(propById[d.target].label)}</div>${esc(D.edgeTypes[d.type].label)} · <b>${esc(d.label)}</b>${ref ? `<br><span style="opacity:.8">${esc(ref.num)} · ${esc(ref.name)} — clicca per i dettagli</span>` : ""}`;
      const oe = e.originalEvent; if (oe) showTip(html, oe.clientX, oe.clientY);
      $("#cy").style.cursor = "pointer";
    });
    cy.on("mouseout", "edge", () => { hideTip(); $("#cy").style.cursor = ""; });
    cy.on("pan zoom", hideTip);

    window.thmMap = { cy, state, select, setView };   // handy for debugging from the console
    state.view = null;
    const h = decodeURIComponent(location.hash.slice(1));
    setView(depById[h] || h === "deps" ? "deps" : "props");
    handleHash();
    $("#loading").classList.add("hidden");
  }

  function start() {
    if (!window.cytoscape || !window.dagre || !window.katex) {
      $("#loading").innerHTML = "Impossibile caricare le librerie (Cytoscape / dagre / KaTeX).<br>Serve una connessione a Internet.";
      return;
    }
    const ready = document.fonts && document.fonts.load ? document.fonts.load(FONT) : Promise.resolve();
    Promise.race([ready, new Promise((r) => setTimeout(r, 1500))]).then(init, init);
  }
  start();
})();
