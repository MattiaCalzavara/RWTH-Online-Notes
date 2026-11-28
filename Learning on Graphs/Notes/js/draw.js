/* =========================================================================
   draw.js — SVG graph view / editor, unrolling trees, histograms, palette
   ========================================================================= */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';

  const PAL = ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f', '#edc948', '#b07aa1', '#ff9da7',
    '#9c755f', '#86bcb6', '#d37295', '#8cd17d', '#b6992d', '#499894', '#f1ce63', '#a0cbe8', '#ffbe7d', '#d4a6c8', '#79706e', '#fabfd2'];
  function pal(i) {
    if (i < 0 || i == null) return 'var(--node)';
    if (i < PAL.length) return PAL[i];
    return `hsl(${(i * 137.508) % 360}, 52%, 58%)`;
  }
  function textOn(col) {
    if (!col || col[0] !== '#') return 'var(--ink)';
    const r = parseInt(col.slice(1, 3), 16), g = parseInt(col.slice(3, 5), 16), b = parseInt(col.slice(5, 7), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#1b1b1b' : '#ffffff';
  }

  /* Map color ids -> palette index, inheriting the parent's hue when a class does not split */
  function paletteMap(prevArrs, curArrs, prevMap) {
    const m = new Map(); const used = new Set();
    const parent = new Map();
    curArrs.forEach((arr, gi) => arr.forEach((c, i) => { if (!parent.has(c)) parent.set(c, prevArrs ? prevArrs[gi][i] : null); }));
    const ids = Array.from(parent.keys()).sort((a, b) => a - b);
    for (const c of ids) {
      const p = parent.get(c);
      const want = prevMap && p != null ? prevMap.get(p) : undefined;
      if (want !== undefined && !used.has(want)) { m.set(c, want); used.add(want); }
    }
    let nxt = 0;
    for (const c of ids) if (!m.has(c)) { while (used.has(nxt)) nxt++; m.set(c, nxt); used.add(nxt); }
    return m;
  }

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  /* ------------------------------------------------------------------
     GraphView
     ------------------------------------------------------------------ */
  function GraphView(container, graph, opts = {}) {
    const o = Object.assign({ w: 360, h: 250, r: 14, pad: 24, editable: false, fontSize: 11 }, opts);
    const self = { g: graph, o };
    const svg = el('svg', { viewBox: `0 0 ${o.w} ${o.h}`, class: 'gview' + (o.editable ? ' editable' : '') });
    container.appendChild(svg);
    self.svg = svg;
    const P = p => [o.pad + p[0] * (o.w - 2 * o.pad), o.pad + p[1] * (o.h - 2 * o.pad)];
    const invP = (x, y) => [(x - o.pad) / (o.w - 2 * o.pad), (y - o.pad) / (o.h - 2 * o.pad)];
    let selected = null;

    self.set = function (patch) { Object.assign(o, patch); self.render(); return self; };
    self.setGraph = function (g) { self.g = g; selected = null; self.render(); return self; };

    self.render = function () {
      const g = self.g;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      if (o.title) { const t = el('text', { x: 6, y: 14, class: 'gv-title' }, svg); t.textContent = o.title; }
      const eg = el('g', {}, svg);
      g.edges.forEach(([u, v]) => {
        const a = P(g.pos[u]), b = P(g.pos[v]);
        const cls = 'gv-edge ' + (o.edgeClass ? (o.edgeClass(u, v) || '') : '');
        el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cls }, eg);
      });
      if (o.extra) o.extra(svg, P);
      const ng = el('g', {}, svg);
      for (let v = 0; v < g.n; v++) {
        const [x, y] = P(g.pos[v]);
        const grp = el('g', { class: 'gv-node ' + (o.nodeClass ? (o.nodeClass(v) || '') : '') + (selected === v ? ' sel' : ''), transform: `translate(${x},${y})`, 'data-v': v }, ng);
        const fill = o.colors ? o.colors[v] : null;
        const shape = o.shape ? o.shape(v) : 'circle';
        if (shape === 'square') el('rect', { x: -o.r * 0.85, y: -o.r * 0.85, width: o.r * 1.7, height: o.r * 1.7, rx: 3, style: fill ? `fill:${fill}` : null }, grp);
        else el('circle', { r: o.r, style: fill ? `fill:${fill}` : null }, grp);
        const txt = o.text ? o.text[v] : (o.showNames === false ? '' : g.names[v]);
        if (txt != null && txt !== '') {
          const t = el('text', { 'text-anchor': 'middle', dy: '0.35em', style: `font-size:${o.fontSize}px;fill:${fill ? textOn(fill) : 'var(--ink)'}` }, grp);
          t.textContent = txt;
        }
        if (o.sub && o.sub[v] != null) {
          const t = el('text', { 'text-anchor': 'middle', y: o.r + 11, class: 'gv-sub' }, grp);
          t.textContent = o.sub[v];
        }
      }
    };

    /* -------- interaction -------- */
    function svgPoint(evt) {
      const pt = svg.createSVGPoint(); pt.x = evt.clientX; pt.y = evt.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y];
    }
    let drag = null;
    svg.addEventListener('pointerdown', e => {
      const n = e.target.closest('.gv-node');
      if (n && o.editable) {
        drag = { v: +n.dataset.v, moved: false, start: svgPoint(e) };
        svg.setPointerCapture(e.pointerId);
      }
    });
    svg.addEventListener('pointermove', e => {
      if (drag) {
        const p = svgPoint(e);
        if (Math.hypot(p[0] - drag.start[0], p[1] - drag.start[1]) > 4) drag.moved = true;
        if (drag.moved) {
          const q = invP(p[0], p[1]);
          self.g.pos[drag.v] = [Math.min(1.05, Math.max(-0.05, q[0])), Math.min(1.05, Math.max(-0.05, q[1]))];
          self.render();
        }
        return;
      }
      if (o.onHover) {
        const n = e.target.closest('.gv-node');
        o.onHover(n ? +n.dataset.v : null);
      }
    });
    svg.addEventListener('pointerleave', () => { if (o.onHover && !drag) o.onHover(null); });
    svg.addEventListener('pointerup', e => {
      const n = e.target.closest('.gv-node');
      if (drag) {
        const d = drag; drag = null;
        if (d.moved) { if (o.onChange) o.onChange('move'); return; }
        // click on node in editor
        if (selected === null) { selected = d.v; self.render(); }
        else if (selected === d.v) { selected = null; self.render(); }
        else {
          const g = self.g, a = selected, b = d.v;
          const idx = g.edges.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a));
          if (idx >= 0) g.edges.splice(idx, 1); else g.edges.push([a, b]);
          selected = null; self.render(); if (o.onChange) o.onChange('edge');
        }
        if (o.onClick) o.onClick(d.v);
        return;
      }
      if (n) { if (o.onClick) o.onClick(+n.dataset.v); return; }
      if (o.editable) {
        if (selected !== null) { selected = null; self.render(); return; }
        const p = invP(...svgPoint(e));
        const g = self.g;
        if (g.n >= (o.maxN || 14)) return;
        g.pos.push(p); g.label.push(g.label[0] || '·'); g.names.push(String(g.n + 1)); g.n++;
        self.render(); if (o.onChange) o.onChange('add');
      } else if (o.onBackground) o.onBackground();
    });
    svg.addEventListener('dblclick', e => {
      const n = e.target.closest('.gv-node');
      if (!n || !o.editable) return;
      const v = +n.dataset.v, g = self.g;
      g.edges = g.edges.filter(([a, b]) => a !== v && b !== v).map(([a, b]) => [a > v ? a - 1 : a, b > v ? b - 1 : b]);
      g.pos.splice(v, 1); g.label.splice(v, 1); g.names.splice(v, 1); g.n--;
      g.names = g.names.map((_, i) => String(i + 1));
      selected = null; self.render(); if (o.onChange) o.onChange('del');
    });
    svg.addEventListener('contextmenu', e => {
      const n = e.target.closest('.gv-node');
      if (!n || !o.editable) return;
      e.preventDefault();
      const v = +n.dataset.v, g = self.g;
      const L = ['·', 'C', 'N', 'O'];
      g.label[v] = L[(L.indexOf(g.label[v]) + 1) % L.length];
      self.render(); if (o.onChange) o.onChange('label');
    });

    self.render();
    return self;
  }

  /* ------------------------------------------------------------------
     TreeView — draws a rooted tree {children:[...]} ; label(node), color(node)
     subtree triangles drawn when node.cut is true
     ------------------------------------------------------------------ */
  function TreeView(container, tree, opts = {}) {
    const o = Object.assign({ w: 520, h: 230, r: 11, pad: 18 }, opts);
    container.innerHTML = '';
    // count leaves & depth
    let maxD = 0; const leaves = [];
    (function walk(nd, d) { nd._d = d; maxD = Math.max(maxD, d); if (!nd.children.length) leaves.push(nd); nd.children.forEach(c => walk(c, d + 1)); })(tree, 0);
    const W = Math.max(o.w, leaves.length * (o.r * 2 + 4) + 2 * o.pad);
    const svg = el('svg', { viewBox: `0 0 ${W} ${o.h}`, class: 'tview' });
    container.appendChild(svg);
    let li = 0;
    const dy = maxD ? (o.h - 2 * o.pad) / maxD : 0;
    (function place(nd) {
      if (!nd.children.length) { nd._x = o.pad + (leaves.length > 1 ? (li++) * (W - 2 * o.pad) / (leaves.length - 1) : (W - 2 * o.pad) / 2); }
      else { nd.children.forEach(place); nd._x = (nd.children[0]._x + nd.children[nd.children.length - 1]._x) / 2; }
      nd._y = o.pad + nd._d * dy;
    })(tree);
    (function edges(nd) {
      nd.children.forEach(c => {
        el('line', { x1: nd._x, y1: nd._y, x2: c._x, y2: c._y, class: 'tv-edge' + (c.edgeClass ? ' ' + c.edgeClass : '') }, svg);
        if (c.elab) { const t = el('text', { x: (nd._x + c._x) / 2 + 3, y: (nd._y + c._y) / 2 - 2, class: 'tv-elab' }, svg); t.textContent = c.elab; }
        edges(c);
      });
    })(tree);
    (function nodes(nd) {
      const col = o.color ? o.color(nd) : null;
      const g = el('g', { transform: `translate(${nd._x},${nd._y})`, class: 'tv-node' }, svg);
      el('circle', { r: o.r, style: col ? `fill:${col}` : null }, g);
      const lab = o.label ? o.label(nd) : '';
      if (lab) { const t = el('text', { 'text-anchor': 'middle', dy: '0.35em', style: `fill:${col ? textOn(col) : 'var(--ink)'};font-size:${o.r > 10 ? 10 : 8}px` }, g); t.textContent = lab; }
      nd.children.forEach(nodes);
    })(tree);
    return svg;
  }

  /* ------------------------------------------------------------------
     Histogram comparison: hists = [Map, Map], order = color ids
     ------------------------------------------------------------------ */
  function drawHistPair(container, hists, opts = {}) {
    const ids = Array.from(new Set(hists.flatMap(h => Array.from(h.keys())))).sort((a, b) => a - b);
    const max = Math.max(1, ...hists.flatMap(h => Array.from(h.values())));
    const name = opts.name || (x => x);
    const color = opts.color || (() => 'var(--accent)');
    const labels = opts.labels || ['G', 'H'];
    container.innerHTML = '<div class="hist">' + hists.map((h, gi) => `
      <div class="hist-col"><div class="hist-lab">${labels[gi]}</div><div class="hist-bars">` +
      ids.map(c => {
        const val = h.get(c) || 0;
        return `<div class="hb" title="${name(c)}: ${val}"><div class="hb-val">${val}</div><div class="hb-bar" style="height:${(val / max) * 100}%;background:${color(c)}"></div><div class="hb-name">${name(c)}</div></div>`;
      }).join('') + '</div></div>').join('') + '</div>';
  }

  /* ------------------------------------------------------------------
     Matrix heatmap (n×n) for pair colours. cell(i,j) -> {fill, text}
     ------------------------------------------------------------------ */
  function drawMatrix(container, n, cell, opts = {}) {
    const cs = opts.cs || Math.max(12, Math.min(30, Math.floor(260 / n)));
    const names = opts.names || Array.from({ length: n }, (_, i) => i + 1);
    const W = cs * n + 22, H = cs * n + 22;
    container.innerHTML = '';
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'mview', style: `max-width:${W * 1.4}px` });
    container.appendChild(svg);
    for (let i = 0; i < n; i++) {
      const t1 = el('text', { x: 22 + i * cs + cs / 2, y: 14, 'text-anchor': 'middle', class: 'mv-lab' }, svg); t1.textContent = names[i];
      const t2 = el('text', { x: 16, y: 22 + i * cs + cs / 2, 'text-anchor': 'end', dy: '0.35em', class: 'mv-lab' }, svg); t2.textContent = names[i];
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const c = cell(i, j);
      const r = el('rect', { x: 22 + j * cs, y: 22 + i * cs, width: cs - 1, height: cs - 1, rx: 2, class: 'mv-cell ' + (c.cls || ''), style: `fill:${c.fill}`, 'data-i': i, 'data-j': j }, svg);
      if (c.text && cs >= 16) { const t = el('text', { x: 22 + j * cs + cs / 2 - 0.5, y: 22 + i * cs + cs / 2, 'text-anchor': 'middle', dy: '0.35em', class: 'mv-txt', style: `fill:${textOn(c.fill)}` }, svg); t.textContent = c.text; }
    }
    if (opts.onHover) {
      svg.addEventListener('pointermove', e => { const r = e.target.closest('.mv-cell'); opts.onHover(r ? [+r.dataset.i, +r.dataset.j] : null); });
      svg.addEventListener('pointerleave', () => opts.onHover(null));
    }
    if (opts.onClick) svg.addEventListener('click', e => { const r = e.target.closest('.mv-cell'); if (r) opts.onClick([+r.dataset.i, +r.dataset.j]); });
    return svg;
  }

  window.Draw = { PAL, pal, textOn, paletteMap, GraphView, TreeView, drawHistPair, drawMatrix, svgEl: el };
})();
