/* =========================================================================
   demos2.js — 1-WL lab, atomic types, k-WL explorer, CFI, comparison lab
   ========================================================================= */
(function () {
  'use strict';
  const D = window.Draw, GR = window.Graphs, W = window.WL, U = window.U;
  const VARIANTS = {
    kwl: '{k}-WL (ordinario)', fwl: 'folklore {k}-WL', dwl: 'δ-{k}-WL (denso, con tag)', lwl: 'δ-{k}-LWL (locale)', lwlp: 'δ-{k}-LWL⁺ (locale + conteggi)'
  };
  const vname = (v, k) => VARIANTS[v].split('{k}').join(String(k));

  function palMaps(res) {
    const maps = [];
    res.rounds.forEach((r, t) => maps.push(D.paletteMap(t ? res.rounds[t - 1].colors : null, r.colors, t ? maps[t - 1] : null)));
    return maps;
  }

  /* =====================================================================
     1-WL laboratory
     ===================================================================== */
  function demoWL1(root) {
    const pairKeys = Object.keys(GR.PAIRS).filter(k => k !== 'srg');
    let key = root.dataset.pair || 'p6', g, h, res, maps, t = 0, sel = null, hoverColor = null, editing = false, timer = null;
    root.innerHTML = `<div class="demo-head"><b>Laboratorio 1-WL</b><span class="hint">clicca un vertice per vedere la sua firma e il suo albero di unrolling</span></div>
      <div class="ctrl btnrow"></div>
      <div class="demo-grid two"><div class="gA"></div><div class="gB"></div></div>
      <div class="wl-verdict"></div>
      <div class="demo-grid two wl-panels"><div><h5>Dizionario condiviso (HASH) del round <span class="rt"></span></h5><div class="dict"></div></div>
        <div><h5>Istogrammi dei colori</h5><div class="histo"></div></div></div>
      <h5>Raffinamento delle partizioni (ogni riga è più fine della precedente: ${U.tex('c^{(t+1)}\\sqsubseteq c^{(t)}')})</h5><div class="icicle"></div>
      <div class="vertex-panel"></div>`;
    const ctrl = root.querySelector('.ctrl');
    const pairSel = U.select(pairKeys.map(k => [k, GR.PAIRS[k].name]).concat([['custom', '✎ personalizzato (modificabile)']]), key, v => { key = v; load(); });
    ctrl.appendChild(pairSel);
    ctrl.appendChild(U.btn('⟲', () => { t = 0; show(); }, 'icon'));
    ctrl.appendChild(U.btn('◀', () => { t = Math.max(0, t - 1); show(); }, 'icon'));
    const rlab = U.h('<span class="round-lab">round 0</span>'); ctrl.appendChild(rlab);
    ctrl.appendChild(U.btn('▶', () => { t = Math.min(res.rounds.length - 1, t + 1); show(); }, 'icon'));
    const pb = U.btn('▶▶ auto', () => {
      if (timer) { clearInterval(timer); timer = null; pb.innerHTML = '▶▶ auto'; return; }
      pb.innerHTML = '❚❚'; t = 0; show();
      timer = setInterval(() => { if (t >= res.rounds.length - 1) { clearInterval(timer); timer = null; pb.innerHTML = '▶▶ auto'; return; } t++; show(); }, 1100);
    });
    ctrl.appendChild(pb);
    const editBtn = U.btn('✎ modifica', () => { editing = !editing; editBtn.classList.toggle('on', editing); gvA.set({ editable: editing }); gvB.set({ editable: editing }); gvA.svg.classList.toggle('editable', editing); gvB.svg.classList.toggle('editable', editing); });
    ctrl.appendChild(editBtn);
    const onChange = () => { key = 'custom'; pairSel.value = 'custom'; recompute(); };
    const common = { w: 340, h: 230, r: 14, fontSize: 11, onChange, onClick: v => { }, onHover: null };
    const gvA = D.GraphView(root.querySelector('.gA'), GR.PRESETS.P6(), Object.assign({}, common, { title: 'G', onClick: v => { if (!editing) { sel = { gi: 0, v }; show(); } } }));
    const gvB = D.GraphView(root.querySelector('.gB'), GR.PRESETS.P6(), Object.assign({}, common, { title: 'H', onClick: v => { if (!editing) { sel = { gi: 1, v }; show(); } } }));

    function load() {
      if (key === 'custom') { g = GR.clone(gvA.g); h = GR.clone(gvB.g); }
      else { g = GR.PRESETS[GR.PAIRS[key].a](); h = GR.PRESETS[GR.PAIRS[key].b](); }
      gvA.setGraph(g); gvB.setGraph(h); t = 0; sel = null; recompute();
    }
    function recompute() {
      g = gvA.g; h = gvB.g;
      res = W.run1WL([g, h], 12); maps = palMaps(res);
      t = Math.min(t, res.rounds.length - 1); if (sel && sel.v >= [g, h][sel.gi].n) sel = null;
      show();
    }
    const colOf = (round, c) => D.pal(maps[round].get(c));
    function show() {
      const R = res.rounds[t];
      rlab.textContent = 'round ' + t + ' / ' + (res.rounds.length - 1);
      root.querySelector('.rt').textContent = t;
      const nodeCls = gi => v => {
        const c = R.colors[gi][v];
        let s = '';
        if (hoverColor != null) s += c === hoverColor ? 'hl' : 'dim';
        if (sel && sel.gi === gi && sel.v === v) s += ' pick';
        return s;
      };
      [gvA, gvB].forEach((gv, gi) => gv.set({
        colors: Array.from(R.colors[gi]).map(c => colOf(t, c)),
        text: Array.from(R.colors[gi]).map(W.colorName),
        nodeClass: nodeCls(gi)
      }));
      // verdict
      const v = root.querySelector('.wl-verdict');
      const stable = res.stableAt >= 0 && t >= res.stableAt + 1;
      if (R.differ) v.innerHTML = `<div class="verdict bad-good">Round ${t}: gli istogrammi sono <b>diversi</b> ⇒ ${U.tex('G\\not\\simeq H')} (certificato!). ${res.distinguishedAt < t ? `(già distinti dal round ${res.distinguishedAt})` : ''}</div>`;
      else if (stable || (res.stableAt >= 0 && t === res.rounds.length - 1)) v.innerHTML = `<div class="verdict warn">Partizione stabile e istogrammi uguali ⇒ 1-WL <b>non distingue</b> G e H: ${U.tex('G\\equiv_{1\\text{-WL}}H')}. Non è una prova di isomorfismo! ${res.stableAt >= 0 ? `(stabile dopo il round ${res.stableAt})` : ''}</div>`;
      else v.innerHTML = `<div class="verdict neutral">Round ${t}: istogrammi uguali — per ora nessuna conclusione, vai avanti ▶</div>`;
      // dictionary
      const dict = root.querySelector('.dict');
      if (t === 0) {
        dict.innerHTML = `<table class="tbl dict-t"><tr><th>etichetta iniziale</th><th>colore</th><th>#G</th><th>#H</th></tr>` +
          R.sigs.map(s => `<tr data-c="${s.id}"><td>${s.label === '·' ? '(nessuna: tutti uguali)' : s.label}</td><td><span class="sw" style="background:${colOf(0, s.id)}"></span>${W.colorName(s.id)}</td><td>${R.hist[0].get(s.id) || 0}</td><td>${R.hist[1].get(s.id) || 0}</td></tr>`).join('') + '</table>';
      } else {
        dict.innerHTML = `<table class="tbl dict-t"><tr><th>firma (colore vecchio, ⦃vicini⦄)</th><th>→</th><th>#G</th><th>#H</th></tr>` +
          R.sigs.map(s => `<tr data-c="${s.id}"><td>${U.tex(`(\\textcolor{${colOf(t - 1, s.old)}}{\\mathbf{${W.colorName(s.old)}}},\\mset{${s.nb.map(x => `\\textcolor{${colOf(t - 1, x)}}{\\mathbf{${W.colorName(x)}}}`).join(',') || '\\,'}})`)}</td>
          <td><span class="sw" style="background:${colOf(t, s.id)}"></span><b>${W.colorName(s.id)}</b></td><td>${R.hist[0].get(s.id) || 0}</td><td class="${(R.hist[0].get(s.id) || 0) !== (R.hist[1].get(s.id) || 0) ? 'diff' : ''}">${R.hist[1].get(s.id) || 0}</td></tr>`).join('') + '</table>';
      }
      dict.querySelectorAll('tr[data-c]').forEach(tr => {
        tr.addEventListener('mouseenter', () => { hoverColor = +tr.dataset.c; showNodesOnly(); });
        tr.addEventListener('mouseleave', () => { hoverColor = null; showNodesOnly(); });
      });
      D.drawHistPair(root.querySelector('.histo'), R.hist, { name: W.colorName, color: c => colOf(t, c) });
      icicle();
      vertexPanel();
    }
    function showNodesOnly() {
      const R = res.rounds[t];
      [gvA, gvB].forEach((gv, gi) => gv.set({
        nodeClass: v => { const c = R.colors[gi][v]; let s = hoverColor != null ? (c === hoverColor ? 'hl' : 'dim') : ''; if (sel && sel.gi === gi && sel.v === v) s += ' pick'; return s; }
      }));
    }
    function icicle() {
      const verts = [];
      [g, h].forEach((gr, gi) => { for (let v = 0; v < gr.n; v++) verts.push({ gi, v }); });
      const seq = x => res.rounds.slice(0, t + 1).map(r => r.colors[x.gi][x.v]);
      verts.sort((a, b) => { const sa = seq(a), sb = seq(b); for (let i = 0; i < sa.length; i++) if (sa[i] !== sb[i]) return sa[i] - sb[i]; return a.gi - b.gi || a.v - b.v; });
      let html = '<div class="ici">';
      for (let r = 0; r <= t; r++) {
        html += `<div class="ici-row"><span class="ici-lab">t=${r}</span><div class="ici-cells">`;
        let i = 0;
        while (i < verts.length) {
          const c = res.rounds[r].colors[verts[i].gi][verts[i].v]; let j = i, cg = 0, ch = 0;
          while (j < verts.length && res.rounds[r].colors[verts[j].gi][verts[j].v] === c) { if (verts[j].gi === 0) cg++; else ch++; j++; }
          html += `<div class="ici-seg ${cg !== ch ? 'unbal' : ''}" style="flex:${j - i};background:${colOf(r, c)};color:${D.textOn(colOf(r, c))}" title="${W.colorName(c)}: ${cg} in G, ${ch} in H"><b>${W.colorName(c)}</b><small>${cg}|${ch}</small></div>`;
          i = j;
        }
        html += '</div></div>';
      }
      html += '</div><div class="small muted">Ogni segmento è una classe di colore (numeri: vertici in G | in H). Bordo rosso = la classe ha cardinalità diversa nei due grafi ⇒ istogrammi diversi.</div>';
      root.querySelector('.icicle').innerHTML = html;
    }
    function vertexPanel() {
      const P = root.querySelector('.vertex-panel');
      if (!sel) { P.innerHTML = '<div class="callout-mini muted">Clicca un vertice di G o H: vedrai come si calcola il suo colore e l\'albero di unrolling che il colore codifica.</div>'; return; }
      const gr = sel.gi ? h : g, A = GR.adjList(gr), R = res.rounds;
      const c = r => R[r].colors[sel.gi];
      let html = `<h5>Vertice ${sel.v + 1} di ${sel.gi ? 'H' : 'G'}</h5>`;
      if (t > 0) {
        const old = c(t - 1)[sel.v], nb = A[sel.v].map(u => c(t - 1)[u]).sort((a, b) => a - b);
        html += `<div>${U.tex(`c^{(${t})}(${sel.v + 1})=\\mathrm{HASH}\\big(\\underbrace{\\textcolor{${colOf(t - 1, old)}}{\\mathbf{${W.colorName(old)}}}}_{\\text{vecchio}},\\;\\underbrace{\\mset{${nb.map(x => `\\textcolor{${colOf(t - 1, x)}}{\\mathbf{${W.colorName(x)}}}`).join(',') || '\\,'}}}_{\\text{vicini}}\\big)=\\mathbf{${W.colorName(c(t)[sel.v])}}`)}</div>`;
      }
      const depth = Math.min(t, 4);
      const tree = W.unroll1WL(gr, sel.v, depth, 90);
      html += `<div class="small">Albero di unrolling di profondità ${depth}: il nodo a profondità d porta il colore del round ${t}−d. Due vertici hanno lo stesso colore al round t ⇔ hanno alberi isomorfi.</div><div class="tree-box"></div>`;
      P.innerHTML = html;
      D.TreeView(P.querySelector('.tree-box'), tree, {
        h: 60 + depth * 55, r: 11,
        color: nd => colOf(t - nd.d, R[t - nd.d].colors[sel.gi][nd.v]),
        label: nd => String(nd.v + 1)
      });
    }
    load();
  }

  /* =====================================================================
     Atomic types
     ===================================================================== */
  function demoAtp(root) {
    const graphs = {
      P3: () => GR.mk(3, [[0, 1], [1, 2]], { names: ['a', 'b', 'c'], pos: [[0.1, 0.5], [0.5, 0.5], [0.9, 0.5]], title: 'P3: a–b–c' }),
      paw: () => GR.mk(4, [[0, 1], [1, 2], [1, 3], [2, 3]], { names: ['a', 'b', 'c', 'd'], pos: [[0.1, 0.5], [0.42, 0.5], [0.85, 0.15], [0.85, 0.85]], title: 'paw' })
    };
    let key = 'P3', k = 3, tup = [0, 1, 0], pos = 0, g;
    root.innerHTML = `<div class="demo-head"><b>Tipo atomico di una tupla</b><span class="hint">clicca i vertici per riempire le posizioni (la posizione attiva è evidenziata)</span></div>
      <div class="ctrl btnrow"></div><div class="demo-grid two"><div class="gw"></div><div class="atp-out"></div></div><div class="atp-groups"></div>`;
    const ctrl = root.querySelector('.ctrl');
    ctrl.appendChild(U.select([['P3', 'P3 (a–b–c)'], ['paw', 'paw']], key, v => { key = v; g = graphs[key](); gv.setGraph(g); tup = tup.map(x => Math.min(x, g.n - 1)); upd(); }));
    ctrl.appendChild(U.select([['2', 'k = 2'], ['3', 'k = 3']], String(k), v => { k = +v; tup = tup.slice(0, k); while (tup.length < k) tup.push(0); pos = 0; upd(); }));
    g = graphs[key]();
    const gv = D.GraphView(root.querySelector('.gw'), g, { w: 300, h: 150, r: 15, onClick: v => { tup[pos] = v; pos = (pos + 1) % k; upd(); } });
    function upd() {
      const nm = g.names, A = GR.adjMatrix(g);
      const Q = tup.map(a => tup.map(b => (a === b ? 1 : 0)));
      const B = tup.map(a => tup.map(b => (A[a * g.n + b] ? 1 : 0)));
      const subs = Array.from({ length: g.n }, (_, v) => { const ps = tup.map((x, i) => (x === v ? i + 1 : null)).filter(x => x); return ps.length ? 'pos ' + ps.join(',') : ''; });
      gv.set({ sub: subs, nodeClass: v => (tup.includes(v) ? 'hl' : '') });
      const tupTeX = '\\boldsymbol v=(' + tup.map((x, i) => (i === pos ? `\\underline{${nm[x]}}` : nm[x])).join(',') + ')';
      root.querySelector('.atp-out').innerHTML = `<div>${U.tex(tupTeX)} <span class="small muted">(sottolineata: prossima posizione da riempire)</span></div>
        <div class="mat-flow"><div>${U.tex('\\mathbf Q_G(\\boldsymbol v)=' + U.matTeX(Q))}</div><div>${U.tex('\\mathbf B_G(\\boldsymbol v)=' + U.matTeX(B))}</div></div>
        <div class="small">${U.tex('\\mathbf Q')}: chi è uguale a chi (diagonale sempre 1). ${U.tex('\\mathbf B')}: chi è adiacente a chi (diagonale sempre 0: niente loop). Senza etichette, ${U.tex('\\mathrm{atp}=(\\mathbf Q,\\mathbf B)')}.</div>`;
      // group all tuples by atomic type
      const N = Math.pow(g.n, k), groups = new Map();
      for (let t = 0; t < N; t++) { const c = W.decode(t, g.n, k); const key2 = W.atomicType(g, A, c); if (!groups.has(key2)) groups.set(key2, []); groups.get(key2).push(c); }
      const mine = W.atomicType(g, A, tup);
      const desc = key2 => {
        const s = key2.split(';').pop(); let i = 0, parts = [];
        for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) { const ch = s[i++]; parts.push(`${a + 1}${ch === 'q' ? '=' : ch === 'e' ? '~' : '≁'}${b + 1}`); }
        return parts.join(' ');
      };
      root.querySelector('.atp-groups').innerHTML = `<h5>Tutte le ${N} tuple di ${U.tex('V_G^{' + k + '}')} raggruppate per tipo atomico (${groups.size} tipi = ${groups.size} colori iniziali di ${k}-WL)</h5>
        <div class="atp-grid">${Array.from(groups.entries()).map(([kk, list], gi) => `<div class="atp-g ${kk === mine ? 'mine' : ''}"><div class="atp-h"><span class="sw" style="background:${D.pal(gi)}"></span>${desc(kk)} <small>(${list.length})</small></div>
          <div class="atp-l">${list.map(c => '(' + c.map(x => nm[x]).join(',') + ')').join(' ')}</div></div>`).join('')}</div>
        <div class="small muted">Legenda: «1=3» posizioni uguali, «1~2» adiacenti, «1≁2» distinte e non adiacenti. Per k=2 i tipi sono esattamente D (uguali), E (arco), N (non-arco).</div>`;
    }
    upd();
  }

  /* =====================================================================
     k-WL explorer (pair matrices, neighbourhoods, variants)
     ===================================================================== */
  function demoKWL(root) {
    const pairKeys = ['c6', 'p6', 'k33', 'c8', 'dec', 'cfi2', 'srg'];
    let key = root.dataset.pair || 'c6', variant = root.dataset.variant || 'kwl', k = 2, t = 0, res, maps, g, h, hov = null, pin = null;
    root.innerHTML = `<div class="demo-head"><b>Esploratore di k-WL</b><span class="hint">passa sopra una cella (u,v): vedi i suoi due vicinati · clic = blocca</span></div>
      <div class="ctrl btnrow"></div><div class="kwl-verdict"></div>
      <div class="demo-grid two kwl-main"><div class="side-g"><div class="gA"></div><div class="mA"></div></div><div class="side-g"><div class="gB"></div><div class="mB"></div></div></div>
      <div class="kwl-sig"></div><div class="kwl-stats"></div>`;
    const ctrl = root.querySelector('.ctrl');
    ctrl.appendChild(U.select(pairKeys.map(x => [x, GR.PAIRS[x].name]), key, v => { key = v; load(); }));
    ctrl.appendChild(U.select(Object.keys(VARIANTS).map(v => [v, vname(v, 'k')]), variant, v => { variant = v; run(); }));
    ctrl.appendChild(U.select([['2', 'k = 2 (matrici)'], ['3', 'k = 3 (solo statistiche)']], '2', v => { k = +v; run(); }));
    ctrl.appendChild(U.btn('◀', () => { t = Math.max(0, t - 1); show(); }, 'icon'));
    const rl = U.h('<span class="round-lab">round 0</span>'); ctrl.appendChild(rl);
    ctrl.appendChild(U.btn('▶', () => { t = Math.min(res.rounds.length - 1, t + 1); show(); }, 'icon'));
    const gvA = D.GraphView(root.querySelector('.gA'), GR.PRESETS.C6(), { w: 260, h: 160, r: 11, fontSize: 10, title: 'G' });
    const gvB = D.GraphView(root.querySelector('.gB'), GR.PRESETS.C6(), { w: 260, h: 160, r: 11, fontSize: 10, title: 'H' });
    function load() { g = GR.PRESETS[GR.PAIRS[key].a](); h = GR.PRESETS[GR.PAIRS[key].b](); gvA.setGraph(g); gvB.setGraph(h); run(); }
    function run() {
      try { res = W.runTupleWL([g, h], k, variant, 25, { maxTuples: 70000 }); }
      catch (e) { root.querySelector('.kwl-verdict').innerHTML = `<div class="verdict warn">${e.message}</div>`; return; }
      maps = palMaps(res); t = Math.min(t, res.rounds.length - 1); hov = null; pin = null; show();
    }
    function cellInfo(gi, i, j) {
      // returns classes for highlighting given hovered tuple (i,j) in graph gi
      const gr = gi ? h : g, A = GR.adjMatrix(gr), n = gr.n;
      return (a, b) => {
        const local1 = A[i * n + a], local2 = A[j * n + b];
        let cls = [];
        if (a === i && b === j) cls.push('self');
        if (b === j) { cls.push('n1'); if (variant === 'lwl' || variant === 'lwlp') cls.push(local1 ? 'loc' : 'off'); else if (variant === 'dwl') cls.push(local1 ? 'loc' : 'glob'); }
        if (a === i) { cls.push('n2'); if (variant === 'lwl' || variant === 'lwlp') cls.push(local2 ? 'loc' : 'off'); else if (variant === 'dwl') cls.push(local2 ? 'loc' : 'glob'); }
        return cls.join(' ');
      };
    }
    function show() {
      const R = res.rounds[t];
      rl.textContent = 'round ' + t + ' / ' + (res.rounds.length - 1);
      const vd = root.querySelector('.kwl-verdict');
      const nm = vname(variant, k);
      if (R.differ) vd.innerHTML = `<div class="verdict bad-good">${nm}: istogrammi diversi al round ${t} ⇒ distingue G e H${res.distinguishedAt < t ? ` (già dal round ${res.distinguishedAt})` : ''}.</div>`;
      else if (res.distinguishedAt < 0) vd.innerHTML = `<div class="verdict warn">${nm}: si stabilizza (round ${res.stableAt + 1}) con istogrammi uguali ⇒ <b>non distingue</b> G e H.</div>`;
      else vd.innerHTML = `<div class="verdict neutral">${nm}: round ${t}, istogrammi ancora uguali. Distinguerà al round ${res.distinguishedAt} ▶</div>`;
      const cur = pin || hov;
      [[gvA, '.mA', g, 0], [gvB, '.mB', h, 1]].forEach(([gv, sel, gr, gi]) => {
        const box = root.querySelector(sel);
        if (k !== 2) { box.innerHTML = ''; gv.set({ sub: null, nodeClass: null, colors: null }); return; }
        const n = gr.n, cols = R.colors[gi];
        const hl = cur && cur.gi === gi ? cellInfo(gi, cur.i, cur.j) : null;
        D.drawMatrix(box, n, (a, b) => ({ fill: D.pal(maps[t].get(cols[a * n + b])), cls: hl ? hl(a, b) || 'fade' : '' }), {
          names: gr.names,
          onHover: c => {
            const nh = c ? { gi, i: c[0], j: c[1] } : null;
            if ((nh && hov && nh.gi === hov.gi && nh.i === hov.i && nh.j === hov.j) || (!nh && !hov)) return;
            hov = nh; if (!pin) light();
          },
          onClick: c => { pin = pin && pin.gi === gi && pin.i === c[0] && pin.j === c[1] ? null : { gi, i: c[0], j: c[1] }; show(); }
        });
        const sub = cur && cur.gi === gi ? Array.from({ length: n }, (_, v) => [v === cur.i ? '1' : '', v === cur.j ? '2' : ''].filter(Boolean).join('=') || null) : null;
        gv.set({ sub, nodeClass: v => (cur && cur.gi === gi ? (v === cur.i ? 'hl' : v === cur.j ? 'nb' : '') : ''), colors: null });
      });
      sigPanel(cur);
      stats();
    }
    function light() { show(); }
    function sigPanel(cur) {
      const P = root.querySelector('.kwl-sig');
      if (k !== 2) { P.innerHTML = '<div class="callout-mini muted">Con k = 3 le tuple sono troppe per una matrice: guarda le statistiche per round qui sotto.</div>'; return; }
      if (!cur) { P.innerHTML = `<div class="callout-mini muted">Riga = prima coordinata, colonna = seconda. Rimpiazzare la coordinata 1 = muoversi lungo la <b>colonna</b>; rimpiazzare la 2 = muoversi lungo la <b>riga</b>. La diagonale sono le coppie (v,v).</div>`; return; }
      const gr = cur.gi ? h : g, n = gr.n, A = GR.adjMatrix(gr), nm = gr.names;
      if (t >= res.rounds.length - 1) { P.innerHTML = `<div class="callout-mini">Tupla ${U.tex(`(${nm[cur.i]},${nm[cur.j]})`)}: ultimo round calcolato.</div>`; return; }
      const c = res.rounds[t].colors[cur.gi], mp = maps[t];
      const C = (a, b) => `\\textcolor{${D.pal(mp.get(c[a * n + b]))}}{\\blacksquare}`;
      let body = '';
      const isLoc = (x, w) => A[x * n + w];
      if (variant === 'fwl') {
        body = U.tex(`J=\\mset{${Array.from({ length: n }, (_, w) => `(${C(w, cur.j)},${C(cur.i, w)})`).join(',')}}`) + `<div class="small">una coppia per ogni ${U.tex('w')}: (colore di ${U.tex('(w,' + nm[cur.j] + ')')}, colore di ${U.tex('(' + nm[cur.i] + ',w)')}). È un «triangolo» ${U.tex(nm[cur.i] + '\\to w\\to ' + nm[cur.j])}.</div>`;
      } else {
        const ent = (j) => Array.from({ length: n }, (_, w) => w).filter(w => {
          if (variant === 'lwl' || variant === 'lwlp') return isLoc(j === 1 ? cur.i : cur.j, w);
          return true;
        }).map(w => {
          const col = j === 1 ? C(w, cur.j) : C(cur.i, w);
          if (variant === 'dwl') return `(${col},\\mathrm{${isLoc(j === 1 ? cur.i : cur.j, w) ? 'loc' : 'glob'}})`;
          if (variant === 'lwlp') {
            const target = j === 1 ? c[w * n + cur.j] : c[cur.i * n + w];
            let cnt = 0; for (let x = 0; x < n; x++) if ((j === 1 ? c[x * n + cur.j] : c[cur.i * n + x]) === target) cnt++;
            return `(${col},${cnt})`;
          }
          return col;
        });
        body = U.tex(`M_1=\\mset{${ent(1).join(',') || '\\,'}}`) + '<br>' + U.tex(`M_2=\\mset{${ent(2).join(',') || '\\,'}}`);
      }
      P.innerHTML = `<div class="callout-mini"><b>Firma di ${U.tex(`(${nm[cur.i]},${nm[cur.j]})`)} al round ${t}→${t + 1}</b> (quadratini = colori correnti):<br>
        ${U.tex(`\\text{vecchio}=${C(cur.i, cur.j)}`)}<br>${body}
        <div class="small muted">Celle evidenziate: blu = 1-vicinato (colonna), arancio = 2-vicinato (riga)${variant === 'dwl' ? '; tratteggio = rimpiazzo globale' : variant.startsWith('lwl') ? '; sbiadite = rimpiazzi globali, scartati' : ''}.</div></div>`;
    }
    function stats() {
      const rows = res.rounds.map((r, i) => `<tr class="${i === t ? 'cur' : ''}"><td>${i}</td><td>${r.nColors}</td><td class="${r.differ ? 'ok' : ''}">${r.differ ? 'diversi' : 'uguali'}</td></tr>`).join('');
      root.querySelector('.kwl-stats').innerHTML = `<table class="tbl compact"><tr><th>round</th><th>#colori (congiunti)</th><th>istogrammi</th></tr>${rows}</table>
        <div class="small muted">Tuple totali: ${U.tex(`${g.n}^${k}+${h.n}^${k}=${Math.pow(g.n, k) + Math.pow(h.n, k)}`)}.</div>`;
    }
    load();
  }

  /* =====================================================================
     CFI: puzzle, algorithms, pebble game
     ===================================================================== */
  function demoCFI(root) {
    let k = 2, G2 = GR.cfi(2, false), H2 = GR.cfi(2, true), chosen = [new Map(), new Map()];
    root.innerHTML = `<div class="demo-head"><b>Il gadget CFI dal vivo</b><span class="hint">nuvole centrali = cerchi, nuvole d'arco = quadrati · stesso colore = stessa nuvola</span></div>
      <div class="ctrl btnrow"></div>
      <div class="demo-grid two"><div class="gA"></div><div class="gB"></div></div>
      <div class="cfi-puzzle"></div>
      <h5>Quali algoritmi vedono il twist?</h5><div class="cfi-run"></div>
      <h5>Gioco dei ciottoli con k+1 ciottoli</h5><div class="cfi-pebble"></div>`;
    const ctrl = root.querySelector('.ctrl');
    ctrl.appendChild(U.select([['2', 'k = 2 (base K₃, 12 vertici)'], ['3', 'k = 3 (base K₄, 28 vertici)']], '2', v => { k = +v; build(); }));
    ctrl.appendChild(U.btn('azzera scelte', () => { chosen = [new Map(), new Map()]; draw(); }));
    const mk = (cls, gi) => D.GraphView(root.querySelector(cls), gi ? H2 : G2, {
      w: 340, h: 300, r: 10, fontSize: 8,
      shape: v => ((gi ? H2 : G2).cfi.meta[v].kind === 'mid' ? 'circle' : 'square'),
      onClick: v => {
        const gr = gi ? H2 : G2, m = gr.cfi.meta[v];
        if (m.kind !== 'mid') return;
        if (chosen[gi].get(m.v) === v) chosen[gi].delete(m.v); else chosen[gi].set(m.v, v);
        draw();
      }
    });
    const gvA = mk('.gA', 0), gvB = mk('.gB', 1);
    function build() {
      G2 = GR.cfi(k, false); H2 = GR.cfi(k, true); chosen = [new Map(), new Map()];
      gvA.o.r = k === 2 ? 11 : 8; gvB.o.r = gvA.o.r; gvA.o.fontSize = gvB.o.fontSize = k === 2 ? 8 : 6;
      gvA.setGraph(G2); gvB.setGraph(H2); draw(); runPanel();
    }
    function cloudColor(gr, v) {
      const m = gr.cfi.meta[v];
      if (m.kind === 'mid') return D.pal(m.v);
      return D.pal(k + 1 + m.e);
    }
    function shortName(gr, v) {
      const m = gr.cfi.meta[v];
      if (m.kind === 'mid') return m.S.length ? m.S.map(i => gr.cfi.base[i].join('')).join(',') : '∅';
      return (m.b ? '1' : '0');
    }
    function draw() {
      [[gvA, G2, 0], [gvB, H2, 1]].forEach(([gv, gr, gi]) => {
        const sel = new Set(chosen[gi].values());
        gv.set({
          title: (gi ? 'H' : 'G') + '₀₁₂₃₄'[k] + (gi ? ' (twistato: nuvola 0 dispari)' : ' (tutte pari)'),
          colors: Array.from({ length: gr.n }, (_, v) => cloudColor(gr, v)),
          text: Array.from({ length: gr.n }, (_, v) => shortName(gr, v)),
          nodeClass: v => (sel.has(v) ? 'pick' : '') + (sel.size && !sel.has(v) && gr.cfi.meta[v].kind === 'mid' ? ' dim' : ''),
          edgeClass: (a, b) => { const ma = gr.cfi.meta[a], mb = gr.cfi.meta[b]; return ma.kind === 'edge' && mb.kind === 'edge' ? 'partner' : ''; }
        });
      });
      puzzle(); pebble();
    }
    function checkSel(gr, sel) {
      const Dm = GR.distances(gr); const vs = Array.from(sel.values()); const bad = [];
      for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) if (Dm[vs[i]][vs[j]] !== 2) bad.push([vs[i], vs[j], Dm[vs[i]][vs[j]]]);
      return { vs, bad, Dm };
    }
    function allWitnesses(gr) {
      const clouds = Array.from({ length: k + 1 }, (_, v) => gr.cfi.meta.map((m, i) => (m.kind === 'mid' && m.v === v ? i : -1)).filter(i => i >= 0));
      const Dm = GR.distances(gr); let count = 0, total = 0;
      (function rec(v, pick) {
        if (v > k) { total++; for (let i = 0; i < pick.length; i++) for (let j = i + 1; j < pick.length; j++) if (Dm[pick[i]][pick[j]] !== 2) return; count++; return; }
        for (const x of clouds[v]) rec(v + 1, pick.concat([x]));
      })(0, []);
      return { count, total };
    }
    function puzzle() {
      const P = root.querySelector('.cfi-puzzle');
      const part = (gr, gi) => {
        const { vs, bad } = checkSel(gr, chosen[gi]);
        const nm = v => gr.names[v];
        const full = chosen[gi].size === k + 1;
        let s = `<div class="pz"><b>${gi ? 'H' : 'G'}<sub>${k}</sub></b>: scelti ${chosen[gi].size}/${k + 1} ${vs.map(v => '<code>' + nm(v) + '</code>').join(' ')}`;
        if (bad.length) s += `<div class="bad small">coppie NON a distanza 2: ${bad.map(([a, b, d]) => `${nm(a)}–${nm(b)} (dist ${d})`).join(', ')}</div>`;
        else if (full) s += `<div class="ok small">✓ Testimone trovato: tutti a distanza 2!</div>`;
        if (full) {
          const sum = vs.reduce((acc, v) => acc + gr.cfi.meta[v].S.length, 0);
          s += `<div class="small">${U.tex(`\\sum_v|S_v|=${vs.map(v => gr.cfi.meta[v].S.length).join('+')}=${sum}`)} → ${sum % 2 ? '<b>dispari</b>' : 'pari'}</div>`;
        }
        return s + '</div>';
      };
      P.innerHTML = `<div class="callout-mini"><b>Sfida:</b> scegli un vertice centrale (cerchio) per ogni nuvola ${U.tex('0,\\dots,' + k)}, in modo che siano <b>tutti a distanza 2</b> tra loro (un «cloud-transversal distance-two clique»). In ${U.tex('G_' + k)} è facile (prendi tutti gli ∅). In ${U.tex('H_' + k)}… provaci.</div>
        <div class="demo-grid two">${part(G2, 0)}${part(H2, 1)}</div>
        <div class="btnrow"><button class="btn brute">prova TUTTE le scelte (forza bruta)</button><span class="brute-out small"></span></div>`;
      P.querySelector('.brute').addEventListener('click', () => {
        const a = allWitnesses(G2), b = allWitnesses(H2);
        P.querySelector('.brute-out').innerHTML = `G<sub>${k}</sub>: ${a.count} testimoni su ${a.total} scelte · H<sub>${k}</sub>: <b>${b.count}</b> su ${b.total}. La parità rende impossibile H (vedi dimostrazione).`;
      });
    }
    function runPanel() {
      const P = root.querySelector('.cfi-run');
      const algs = k === 2 ? [['1wl', 1, '1-WL'], ['kwl', 2, '2-WL'], ['fwl', 2, 'folklore 2-WL (≡ 3-WL)'], ['dwl', 2, 'δ-2-WL'], ['lwl', 2, 'δ-2-LWL'], ['lwlp', 2, 'δ-2-LWL⁺'], ['kwl', 3, '3-WL']]
        : [['1wl', 1, '1-WL'], ['kwl', 2, '2-WL'], ['fwl', 2, 'folklore 2-WL (≡ 3-WL)'], ['lwl', 2, 'δ-2-LWL'], ['kwl', 3, '3-WL'], ['lwl', 3, 'δ-3-LWL']];
      P.innerHTML = `<table class="tbl compact run-t"><tr><th>algoritmo</th><th>risultato su ${U.tex('G_' + k + ', H_' + k)}</th><th></th></tr>${algs.map((a, i) => `<tr data-i="${i}"><td>${a[2]}</td><td class="r">—</td><td><button class="btn small go">calcola</button></td></tr>`).join('')}</table>
        <button class="btn all">calcola tutti</button> <span class="small muted">${k === 3 ? 'k = 3: le varianti con terne impiegano circa un secondo.' : ''}</span>`;
      const go = i => new Promise(resolve => {
        const tr = P.querySelector(`tr[data-i="${i}"]`); tr.querySelector('.r').textContent = '…';
        setTimeout(() => {
          const [v, kk] = algs[i]; const t0 = performance.now();
          const r = v === '1wl' ? W.run1WL([G2, H2]) : W.runTupleWL([G2, H2], kk, v, 30, { maxTuples: 70000 });
          const ms = Math.round(performance.now() - t0);
          tr.querySelector('.r').innerHTML = r.distinguishedAt >= 0 ? `<span class="pill ok">distingue (round ${r.distinguishedAt})</span> <small>${ms} ms</small>` : `<span class="pill bad">non distingue</span> <small>${ms} ms</small>`;
          resolve();
        }, 20);
      });
      P.querySelectorAll('.go').forEach((b, i) => b.addEventListener('click', () => go(i)));
      P.querySelector('.all').addEventListener('click', async () => { for (let i = 0; i < algs.length; i++) await go(i); });
    }
    function pebble() {
      const P = root.querySelector('.cfi-pebble');
      const sel = chosen[1];
      const nmG = v => G2.names[v], nmH = v => H2.names[v];
      const empties = Array.from({ length: k + 1 }, (_, v) => G2.cfi.idx.get('m' + v + ':'));
      let html = `<div class="callout-mini"><b>Mossa 1 (Spoiler).</b> Piazza i ${k + 1} ciottoli su ${empties.map(v => '<code>' + nmG(v) + '</code>').join(', ')} in ${U.tex('G_' + k)}.
        I colori delle nuvole obbligano Duplicator a mettere i compagni nelle nuvole corrispondenti di ${U.tex('H_' + k)}.<br>
        <b>Tu sei Duplicator:</b> scegli in ${U.tex('H_' + k)} (grafo di destra) un vertice per ogni nuvola centrale.</div>`;
      if (sel.size === k + 1) {
        const { bad } = checkSel(H2, sel);
        if (!bad.length) html += '<div class="verdict ok">Hai trovato un testimone in H? Impossibile: ricontrolla.</div>';
        else {
          const [a, b] = bad[0];
          const u = H2.cfi.meta[a].v, v = H2.cfi.meta[b].v;
          const ei = G2.cfi.base.findIndex(e => (e[0] === Math.min(u, v) && e[1] === Math.max(u, v)));
          const e0G = G2.cfi.idx.get('e' + ei + ':0');
          const cand = [0, 1].map(bit => H2.cfi.idx.get('e' + ei + ':' + bit));
          const Ah = GR.adjMatrix(H2);
          html += `<div class="callout-mini"><b>Mossa 2 (Spoiler).</b> Per la parità almeno una coppia dei tuoi vertici non è a distanza 2: ad esempio <code>${nmH(a)}</code> e <code>${nmH(b)}</code>. Spoiler lascia i ciottoli su <code>${nmG(empties[u])}</code>, <code>${nmG(empties[v])}</code> e sposta il terzo su <code>${nmG(e0G)}</code> in ${U.tex('G_' + k)}, che è adiacente a entrambi.<br>
          <b>Duplicator</b> deve mettere il compagno nella nuvola d'arco ${G2.cfi.base[ei].join('')}: ${cand.map(c => `<code>${nmH(c)}</code> è adiacente a ${[a, b].filter(x => Ah[x * H2.n + c]).map(x => '<code>' + nmH(x) + '</code>').join(' e ') || 'nessuno dei due'}`).join('; ')}.</div>
          <div class="verdict bad-good">Nessuna scelta preserva entrambe le adiacenze ⇒ Duplicator perde ⇒ ${U.tex('G_' + k + '\\not\\equiv_{(' + k + '+1)\\text{-WL}}H_' + k)}. Con solo ${k} ciottoli Spoiler non riesce a «fissare» tutte le nuvole contemporaneamente.</div>`;
        }
      } else html += `<div class="small muted">Scelti ${sel.size}/${k + 1} in H.</div>`;
      P.innerHTML = html;
    }
    build();
  }

  /* =====================================================================
     Comparison lab
     ===================================================================== */
  function demoLab(root) {
    const algs = [['1wl', 1, '1-WL'], ['kwl', 2, '2-WL'], ['fwl', 2, '2-FWL'], ['dwl', 2, 'δ-2-WL'], ['lwl', 2, 'δ-2-LWL'], ['lwlp', 2, 'δ-2-LWL⁺'], ['kwl', 3, '3-WL'], ['lwl', 3, 'δ-3-LWL'], ['fwl', 3, '3-FWL']];
    const pairs = Object.keys(GR.PAIRS);
    root.innerHTML = `<div class="demo-head"><b>Tabellone: chi distingue cosa</b><span class="hint">numero = primo round in cui gli istogrammi differiscono · ≡ = mai</span></div>
      <div class="lab-wrap"><table class="tbl lab-t"><tr><th>coppia</th>${algs.map(a => `<th>${a[2]}</th>`).join('')}</tr>
      ${pairs.map(p => `<tr data-p="${p}"><td>${GR.PAIRS[p].name}</td>${algs.map((a, i) => `<td data-i="${i}" class="cell">·</td>`).join('')}</tr>`).join('')}</table></div>
      <button class="btn go">calcola tutto</button> <span class="small muted prog"></span>`;
    root.querySelector('.go').addEventListener('click', async () => {
      const jobs = [];
      pairs.forEach(p => algs.forEach((a, i) => jobs.push([p, i])));
      let done = 0;
      for (const [p, i] of jobs) {
        await new Promise(r => setTimeout(r, 5));
        const td = root.querySelector(`tr[data-p="${p}"] td[data-i="${i}"]`);
        const [v, kk] = algs[i]; const g = GR.PRESETS[GR.PAIRS[p].a](), h = GR.PRESETS[GR.PAIRS[p].b]();
        try {
          const r = v === '1wl' ? W.run1WL([g, h]) : W.runTupleWL([g, h], kk, v, 30, { maxTuples: 70000 });
          td.textContent = r.distinguishedAt >= 0 ? r.distinguishedAt : '≡';
          td.className = 'cell ' + (r.distinguishedAt >= 0 ? 'ok' : 'bad');
        } catch (e) { td.textContent = '—'; }
        root.querySelector('.prog').textContent = `${++done}/${jobs.length}`;
      }
    });
  }

  /* =====================================================================
     Hierarchy diagram (hover for explanation)
     ===================================================================== */
  function demoHier(root) {
    const nodes = [
      { id: '1wl', x: 90, y: 300, t: '1-WL', d: 'Colora i vertici. Fallisce su tutti i grafi regolari della stessa taglia (C6 vs 2C3).' },
      { id: '2wl', x: 90, y: 200, t: '2-WL', d: 'Colora coppie con multinsiemi separati per coordinata. (Fatto noto, non nelle slide: ha lo stesso potere di 1-WL.)' },
      { id: '3wl', x: 90, y: 100, t: '3-WL ≡ 2-FWL', d: 'Folklore k-WL ha il potere stabile di (k+1)-WL. Non distingue Rook 4×4 da Shrikhande.' },
      { id: 'kk', x: 90, y: 20, t: '⋮  k-WL ≺ (k+1)-WL', d: 'Gerarchia stretta (Lez. 7): monotonia + coppia CFI con k+1 ciottoli.' },
      { id: 'd2', x: 330, y: 200, t: 'δ-2-WL ≡ δ-2-LWL⁺', d: 'Su grafi connessi: denso con tag ≡ locale con conteggi (Lez. 5–6). Strettamente più forte di 2-WL (CFI k=2).' },
      { id: 'l2', x: 560, y: 200, t: 'δ-2-LWL', d: 'Solo rimpiazzi lungo gli archi. ⪯ δ-2-WL, e già separa G₂,H₂ in 4 round.' },
      { id: 'd3', x: 330, y: 100, t: 'δ-3-WL ≡ δ-3-LWL⁺', d: 'Strettamente più forte di 3-WL (CFI k=3).' },
      { id: 'l3', x: 560, y: 100, t: 'δ-3-LWL', d: 'Locale: costo per round ~ n³·deg invece di n⁴.' }
    ];
    const edges = [
      ['1wl', '2wl', '≡ (fatto noto)', 'dash'], ['2wl', '3wl', '≺'], ['3wl', 'kk', '≺'],
      ['2wl', 'd2', '≺ (CFI)'], ['l2', 'd2', '⪯'], ['3wl', 'd3', '≺ (CFI)'], ['l3', 'd3', '⪯'], ['d2', 'd3', '']
    ];
    const NS = 'http://www.w3.org/2000/svg';
    root.innerHTML = `<div class="demo-head"><b>La gerarchia</b><span class="hint">passa sopra a un nodo</span></div><div class="hier"></div><div class="hier-info callout-mini muted">Freccia A → B: B distingue almeno tutto ciò che distingue A.</div>`;
    const svg = D.svgEl('svg', { viewBox: '0 0 700 340', class: 'hier-svg' }, root.querySelector('.hier'));
    const defs = D.svgEl('defs', {}, svg);
    const mk = D.svgEl('marker', { id: 'arr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    D.svgEl('path', { d: 'M0,0 L10,5 L0,10 z', class: 'arrhead' }, mk);
    const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
    edges.forEach(([a, b, lab, dash]) => {
      const A = byId[a], B = byId[b];
      const x1 = A.x + 60, y1 = A.y + 15, x2 = B.x + 60, y2 = B.y + 15;
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
      const sx = x1 + (dx / L) * 22 * (Math.abs(dy) > Math.abs(dx) ? 1 : 3), sy = y1 + (dy / L) * 20;
      const ex = x2 - (dx / L) * 22 * (Math.abs(dy) > Math.abs(dx) ? 1 : 3), ey = y2 - (dy / L) * 20;
      D.svgEl('line', { x1: sx, y1: sy, x2: ex, y2: ey, class: 'hier-e ' + (dash || ''), 'marker-end': 'url(#arr)' }, svg);
      if (lab) { const t = D.svgEl('text', { x: (sx + ex) / 2 + 6, y: (sy + ey) / 2 - 4, class: 'hier-l' }, svg); t.textContent = lab; }
    });
    nodes.forEach(n => {
      const g = D.svgEl('g', { class: 'hier-n', transform: `translate(${n.x},${n.y})` }, svg);
      D.svgEl('rect', { width: 120 + (n.t.length > 14 ? 30 : 0), height: 30, rx: 8, x: n.t.length > 14 ? -15 : 0 }, g);
      const t = D.svgEl('text', { x: 60, y: 19, 'text-anchor': 'middle' }, g); t.textContent = n.t;
      g.addEventListener('mouseenter', () => { root.querySelector('.hier-info').innerHTML = `<b>${n.t}.</b> ${n.d}`; root.querySelector('.hier-info').classList.remove('muted'); });
    });
  }

  window.DEMOS2 = { demoWL1, demoAtp, demoKWL, demoCFI, demoLab, demoHier };

  window.initDemos = function () {
    const map = {
      'demo-basics': DEMOS1.demoBasics, 'demo-iso': DEMOS1.demoIso, 'demo-perm': DEMOS1.demoPerm, 'demo-quad': DEMOS1.demoQuad,
      'demo-psd': DEMOS1.demoPSD, 'demo-svm': DEMOS1.demoSVM, 'demo-galgo': DEMOS1.demoGraphletAlgo, 'demo-kern': DEMOS1.demoKernels,
      'demo-wl1': demoWL1, 'demo-atp': demoAtp, 'demo-kwl': demoKWL, 'demo-cfi': demoCFI, 'demo-lab': demoLab, 'demo-hier': demoHier
    };
    document.querySelectorAll('[data-demo]').forEach(el => {
      const f = map[el.dataset.demo];
      if (f) { try { f(el); } catch (e) { console.error(el.dataset.demo, e); el.innerHTML = '<div class="verdict bad">Errore nella demo: ' + e.message + '</div>'; } }
    });
  };
})();
