/* =========================================================================
   demo_unroll.js — unrolling trees side by side
   - pick a root in each graph, choose depth
   - hover a tree node -> the corresponding WALK is drawn in the graph
   - nodes whose walk returns to the root are ringed ("closed walks")
   - verdict: canonical tree codes vs 1-WL colours (the theorem, checked live)
   ========================================================================= */
(function () {
  'use strict';
  const D = window.Draw, GR = window.Graphs, W = window.WL, U = window.U;
  const NS = 'http://www.w3.org/2000/svg';

  function unroll(g, v, depth) {
    const adj = GR.adjList(g);
    const rec = (x, d, path) => {
      const nd = { v: x, d, path, children: [] };
      if (d < depth) {
        // backtrack child first: makes the two trees easier to compare by eye
        const parent = path.length > 1 ? path[path.length - 2] : null;
        const order = adj[x].slice().sort((a, b) => (a === parent ? -1 : b === parent ? 1 : a - b));
        for (const u of order) nd.children.push(rec(u, d + 1, path.concat([u])));
      }
      return nd;
    };
    return rec(v, 0, [v]);
  }
  function treeSize(g, v, depth) {
    const adj = GR.adjList(g); let cur = new Array(g.n).fill(0); cur[v] = 1; let tot = 1;
    for (let d = 0; d < depth; d++) {
      const nx = new Array(g.n).fill(0);
      for (let x = 0; x < g.n; x++) if (cur[x]) for (const u of adj[x]) nx[u] += cur[x];
      cur = nx; tot += cur.reduce((a, b) => a + b, 0);
    }
    return tot;
  }
  const code = (nd, g) => g.label[nd.v] + '(' + nd.children.map(c => code(c, g)).sort().join('') + ')';

  function demoUnroll(root) {
    const pairs = {
      c6: ['C6', 'twoC3', 'C6 vs 2C3 — alberi uguali', 0, 0],
      dec: ['decalin', 'bicyclopentyl', 'Decalina vs Biciclopentile — alberi uguali', 0, 0],
      k33: ['K33', 'prism', 'K3,3 vs Prisma — alberi uguali', 0, 0],
      p6: ['P6', 'P3uC3', 'P6 vs P3 ∪ C3 — divergono a profondità 2', 2, 1],
      p6b: ['P6', 'P3uC3', 'P6 vs P3 ∪ C3 — estremo vs estremo', 0, 0]
    };
    let key = 'c6', g, h, rv = [0, 0], depth = 3, names = true, hover = null;
    root.innerHTML = `<div class="demo-head"><b>Costruisci e confronta due alberi di unrolling</b><span class="hint">clicca un vertice per sceglierlo come radice · passa sopra un nodo dell'albero: vedi la walk nel grafo</span></div>
      <div class="ctrl btnrow"></div>
      <div class="demo-grid two"><div class="gA"></div><div class="gB"></div></div>
      <div class="ur-verdict"></div>
      <div class="demo-grid two"><div><h5 class="tA"></h5><div class="tree-box trA"></div></div><div><h5 class="tB"></h5><div class="tree-box trB"></div></div></div>
      <div class="ur-walk callout-mini muted">Passa sopra un nodo di un albero.</div>
      <div class="ur-levels"></div>`;
    const ctrl = root.querySelector('.ctrl');
    ctrl.appendChild(U.select(Object.entries(pairs).map(([k, v]) => [k, v[2]]), key, v => { key = v; load(); }));
    const sl = U.h(`<label class="sl">profondità t = <input type="range" min="0" max="4" step="1" value="3"><span>3</span></label>`);
    const inp = sl.querySelector('input');
    inp.addEventListener('input', () => { depth = +inp.value; sl.querySelector('span').textContent = depth; draw(); });
    ctrl.appendChild(sl);
    const nb = U.btn('nomi dei vertici: <b>visibili</b>', () => { names = !names; nb.innerHTML = 'nomi dei vertici: <b>' + (names ? 'visibili' : 'nascosti (come li vede WL)') + '</b>'; draw(); });
    ctrl.appendChild(nb);
    const gv = [0, 1].map(i => D.GraphView(root.querySelector(i ? '.gB' : '.gA'), GR.PRESETS.C6(), {
      w: 320, h: 200, r: 13, title: i ? 'H' : 'G',
      onClick: v => { rv[i] = v; clampDepth(); draw(); }
    }));
    function load() {
      const p = pairs[key]; g = GR.PRESETS[p[0]](); h = GR.PRESETS[p[1]](); rv = [p[3], p[4]];
      gv[0].setGraph(g); gv[1].setGraph(h); clampDepth(); draw();
    }
    function clampDepth() {
      let mx = 0;
      for (let d = 1; d <= 5; d++) if (treeSize(g, rv[0], d) <= 70 && treeSize(h, rv[1], d) <= 70) mx = d;
      inp.max = mx; if (depth > mx) { depth = mx; inp.value = mx; sl.querySelector('span').textContent = mx; }
    }
    function drawTree(box, tree, gi, gr) {
      box.innerHTML = '';
      const leaves = []; (function w(n) { if (!n.children.length) leaves.push(n); n.children.forEach(w); })(tree);
      const r = 11, Wd = Math.max(300, leaves.length * 26 + 60), Hd = 34 + depth * 58 + 10;
      const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${Wd} ${Hd}`); svg.setAttribute('class', 'tview');
      box.appendChild(svg);
      let li = 0;
      (function place(n) {
        if (!n.children.length) n.x = leaves.length > 1 ? 15 + (li++) * (Wd - 60) / (leaves.length - 1) : (Wd - 30) / 2;
        else { n.children.forEach(place); n.x = (n.children[0].x + n.children[n.children.length - 1].x) / 2; }
        n.y = 22 + n.d * 58;
      })(tree);
      const onPath = hover && hover.gi === gi ? hover.node : null;
      const inHover = n => { if (!onPath) return false; let p = onPath; return n.path.length <= p.path.length && n.path.every((x, i) => x === p.path[i]); };
      (function edges(n) {
        n.children.forEach(c => {
          const e = D.svgEl('line', { x1: n.x, y1: n.y, x2: c.x, y2: c.y, class: 'tv-edge' + (inHover(c) ? ' ur-on' : '') }, svg);
          edges(c);
        });
      })(tree);
      const nodes = [];
      (function draw(n) {
        const back = n.d > 0 && n.v === tree.v;
        const grp = D.svgEl('g', { transform: `translate(${n.x},${n.y})`, class: 'tv-node ur-node' + (n.d === 0 ? ' ur-root' : '') + (back ? ' ur-back' : '') + (inHover(n) ? ' ur-on' : '') }, svg);
        D.svgEl('circle', { r }, grp);
        if (names) { const t = D.svgEl('text', { 'text-anchor': 'middle', dy: '0.35em', style: 'font-size:10px;fill:var(--ink)' }, grp); t.textContent = gr.names[n.v]; }
        grp.addEventListener('pointerenter', () => { if (hover && hover.node === n) return; hover = { gi, node: n }; draw2(); });
        nodes.push(n);
        n.children.forEach(draw);
      })(tree);
      for (let d = 0; d <= depth; d++) { const t = D.svgEl('text', { x: Wd - 4, y: 22 + d * 58 + 4, 'text-anchor': 'end', class: 'tv-elab', style: 'fill:var(--muted)' }, svg); t.textContent = 'd=' + d; }
      svg.addEventListener('pointerleave', () => { hover = null; draw2(); });
    }
    let trees = [];
    function draw() {
      trees = [unroll(g, rv[0], depth), unroll(h, rv[1], depth)];
      draw2(); verdict();
    }
    function draw2() {
      [g, h].forEach((gr, i) => {
        const walk = hover && hover.gi === i ? hover.node.path : null;
        const wset = new Set(walk || []);
        const wedges = new Set(); if (walk) for (let k = 0; k + 1 < walk.length; k++) { wedges.add(walk[k] + '-' + walk[k + 1]); wedges.add(walk[k + 1] + '-' + walk[k]); }
        gv[i].set({
          nodeClass: v => (v === rv[i] ? 'pick' : '') + (walk ? (v === walk[walk.length - 1] ? ' hl' : wset.has(v) ? ' nb' : ' dim') : ''),
          edgeClass: (a, b) => (wedges.has(a + '-' + b) ? 'onpath' : ''),
          text: gr.names
        });
      });
      drawTree(root.querySelector('.trA'), trees[0], 0, g);
      drawTree(root.querySelector('.trB'), trees[1], 1, h);
      root.querySelector('.tA').textContent = `T^${depth} del vertice ${g.names[rv[0]]} in G`;
      root.querySelector('.tB').textContent = `T^${depth} del vertice ${h.names[rv[1]]} in H`;
      const wk = root.querySelector('.ur-walk');
      if (hover) {
        const gr = hover.gi ? h : g, p = hover.node.path.map(x => gr.names[x]);
        const back = hover.node.d > 0 && hover.node.v === hover.node.path[0];
        wk.classList.remove('muted');
        wk.innerHTML = `Questo nodo (profondità ${hover.node.d}) <b>è</b> la walk ${U.tex('(' + p.join(',') + ')')} in ${hover.gi ? 'H' : 'G'}. ` +
          (back ? `Finisce sulla radice: è una <b>walk chiusa</b>${hover.node.d === 2 ? ' (qui è solo «andata e ritorno» lungo un arco, possibile in qualunque grafo)' : ''}. L'albero però non lo sa: per lui è un nodo come gli altri.` : `Il nome «${gr.names[hover.node.v]}» scritto nel nodo lo vedi tu; WL vede solo l'etichetta del vertice finale (qui tutte uguali).`);
      } else { wk.classList.add('muted'); wk.innerHTML = 'Passa sopra un nodo di un albero: la walk corrispondente si illumina nel grafo. I nodi cerchiati di giallo sono walk che <b>tornano alla radice</b>.'; }
    }
    function verdict() {
      const same = code(trees[0], g) === code(trees[1], h);
      const res = W.run1WL([g, h], 12);
      const t = Math.min(depth, res.rounds.length - 1);
      const cG = res.rounds[t].colors[0][rv[0]], cH = res.rounds[t].colors[1][rv[1]];
      const sameC = cG === cH;
      // count closed walks per depth
      const cnt = (tree) => { const a = new Array(depth + 1).fill(0); (function w(n) { if (n.v === tree.v) a[n.d]++; n.children.forEach(w); })(tree); return a; };
      const sz = (tree) => { const a = new Array(depth + 1).fill(0); (function w(n) { a[n.d]++; n.children.forEach(w); })(tree); return a; };
      const ca = cnt(trees[0]), cb = cnt(trees[1]), sa = sz(trees[0]), sb = sz(trees[1]);
      root.querySelector('.ur-verdict').innerHTML = `<div class="verdict ${same ? 'warn' : 'bad-good'}">
        ${same ? `<b>Alberi isomorfi</b> (stessa forma, stesse etichette) a profondità ${depth}` : `<b>Alberi diversi</b> a profondità ${depth}`}
        &nbsp;⇔&nbsp; colori 1-WL al round ${depth}: <b>${W.colorName(cG)}</b> e <b>${W.colorName(cH)}</b> → ${sameC ? 'uguali' : 'diversi'}.
        <span class="small">(Il teorema in diretta: le due verifiche sono calcolate in modo indipendente e coincidono sempre.)</span></div>`;
      root.querySelector('.ur-levels').innerHTML = `<table class="tbl compact"><tr><th>profondità d</th>${sa.map((_, d) => `<th>${d}</th>`).join('')}</tr>
        <tr><td>nodi (= walk di lunghezza d) in G / H</td>${sa.map((x, d) => `<td>${x} / ${sb[d]}</td>`).join('')}</tr>
        <tr><td>di cui tornano alla radice (walk chiuse)</td>${ca.map((x, d) => `<td class="${x !== cb[d] ? 'diff' : ''}">${x} / ${cb[d]}</td>`).join('')}</tr></table>
        <div class="small muted">Righe rosse: il numero di walk chiuse è diverso (il grafo «è» diverso), eppure se la forma dell'albero è la stessa WL non può accorgersene: l'albero sa quante walk ci sono, non dove finiscono.</div>`;
    }
    load();
  }

  const prev = window.initDemos;
  window.initDemos = function () {
    if (prev) prev();
    document.querySelectorAll('[data-demo="demo-unroll"]').forEach(el => {
      try { demoUnroll(el); } catch (e) { console.error(e); el.innerHTML = '<div class="verdict bad">Errore nella demo: ' + e.message + '</div>'; }
    });
  };
})();
