/* =========================================================================
   demos1.js — basics, isomorphism, permutations, kernels, SVM, graphlets
   ========================================================================= */
(function () {
  'use strict';
  const D = window.Draw, GR = window.Graphs, W = window.WL;

  /* ---------------- utilities ---------------- */
  const U = {};
  U.h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  U.select = (opts, val, onch, cls = '') => {
    const s = document.createElement('select'); s.className = cls;
    opts.forEach(([v, l]) => { const o = document.createElement('option'); o.value = v; o.textContent = l; if (v === val) o.selected = true; s.appendChild(o); });
    s.addEventListener('change', () => onch(s.value)); return s;
  };
  U.btn = (label, fn, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.innerHTML = label; b.addEventListener('click', fn); return b; };
  U.fmt = (x, d = 3) => (Math.abs(x) < 1e-9 ? '0' : (Number.isInteger(x) ? String(x) : x.toFixed(d)));
  U.tex = (t, display) => katex.renderToString(t, { throwOnError: false, displayMode: !!display, strict: 'ignore', trust: true, macros: { '\\mset': '\\{\\!\\{#1\\}\\!\\}' } });
  U.matTeX = (M, f = x => x, hl) => '\\begin{pmatrix}' + M.map((r, i) => r.map((x, j) => {
    const s = f(x, i, j); return hl && hl(i, j) ? `\\colorbox{#f6d36b}{$${s}$}` : s;
  }).join('&')).join('\\\\') + '\\end{pmatrix}';
  U.perms = function* (n) {
    const a = Array.from({ length: n }, (_, i) => i);
    function* rec(k) { if (k === n) { yield a.slice(); return; } for (let i = k; i < n; i++) { [a[k], a[i]] = [a[i], a[k]]; yield* rec(k + 1); [a[k], a[i]] = [a[i], a[k]]; } }
    yield* rec(0);
  };
  U.isIso = (g, h, p) => {
    if (g.n !== h.n || g.edges.length !== h.edges.length) return false;
    const Ah = GR.adjMatrix(h);
    for (let v = 0; v < g.n; v++) if (g.label[v] !== h.label[p[v]]) return false;
    return g.edges.every(([u, v]) => Ah[p[u] * h.n + p[v]]);
  };
  U.automorphisms = g => { const out = []; for (const p of U.perms(g.n)) if (U.isIso(g, g, p)) out.push(p); return out; };
  U.rng = seed => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  window.U = U;

  /* =====================================================================
     1. Graph basics explorer
     ===================================================================== */
  function demoBasics(root) {
    const names = ['v', 'a', 'b', 'c', 'd', 'e'];
    const g = GR.mk(6, [[0, 1], [0, 2], [0, 3], [1, 2], [3, 4]], {
      names, pos: [[0.45, 0.5], [0.2, 0.18], [0.12, 0.75], [0.72, 0.5], [0.95, 0.2], [0.92, 0.88]]
    });
    root.innerHTML = `<div class="demo-head"><b>Esplora il grafo</b><span class="hint">passa sopra un vertice · clicca due vertici per la distanza</span></div>
      <div class="demo-grid two"><div class="gwrap"></div><div class="info"></div></div>`;
    const info = root.querySelector('.info');
    const A = GR.adjMatrix(g), Dist = GR.distances(g), adj = GR.adjList(g);
    let hover = null, picks = [];
    const gv = D.GraphView(root.querySelector('.gwrap'), g, {
      w: 340, h: 240, r: 15,
      onHover: v => { hover = v; update(); },
      onClick: v => { picks.push(v); if (picks.length > 2) picks = [v]; update(); },
      onBackground: () => { picks = []; update(); }
    });
    function shortestPath(s, t) {
      const prev = new Array(g.n).fill(-1), seen = new Array(g.n).fill(false); const q = [s]; seen[s] = true;
      for (let i = 0; i < q.length; i++) for (const y of adj[q[i]]) if (!seen[y]) { seen[y] = true; prev[y] = q[i]; q.push(y); }
      if (!seen[t]) return null; const p = [t]; while (p[0] !== s) p.unshift(prev[p[0]]); return p;
    }
    function update() {
      const v = hover;
      const path = picks.length === 2 ? shortestPath(picks[0], picks[1]) : null;
      const onPath = new Set(path || []);
      gv.set({
        nodeClass: x => (x === v ? 'hl' : (v != null && A[v * g.n + x] ? 'nb' : '')) + (picks.includes(x) ? ' pick' : '') + (onPath.has(x) ? ' onpath' : ''),
        edgeClass: (a, b) => {
          if (path) for (let i = 0; i + 1 < path.length; i++) if ((path[i] === a && path[i + 1] === b) || (path[i] === b && path[i + 1] === a)) return 'onpath';
          return v != null && (a === v || b === v) ? 'hl' : '';
        }
      });
      const degs = adj.map(a => a.length);
      let html = `<div class="kv"><span>${U.tex('n=|V_G|')}</span><b>${g.n}</b><span>${U.tex('m=|E_G|')}</span><b>${g.edges.length}</b>
        <span>${U.tex('\\delta(G)')}</span><b>${Math.min(...degs)}</b><span>${U.tex('\\Delta(G)')}</span><b>${Math.max(...degs)}</b></div>`;
      if (v != null) {
        const N = adj[v].map(x => names[x]);
        html += `<div class="callout-mini">${U.tex(`N_G(${names[v]})=\\{${N.join(',')}\\}`)}<br>${U.tex(`N_G[${names[v]}]=\\{${[names[v], ...N].join(',')}\\}`)}<br>${U.tex(`\\deg_G(${names[v]})=${N.length}`)}</div>`;
      } else html += `<div class="callout-mini muted">Passa sopra un vertice per vedere il suo vicinato.</div>`;
      if (picks.length === 2) {
        const [s, t] = picks; const d = Dist[s][t];
        html += `<div class="callout-mini">${U.tex(`\\mathrm{dist}_G(${names[s]},${names[t]})=${d === Infinity ? '\\infty' : d}`)}
          ${path ? '<br>cammino minimo: ' + U.tex('(' + path.map(x => names[x]).join(',') + ')') : '<br><span class="muted">componenti diverse: nessun cammino</span>'}</div>`;
      }
      const M = Array.from({ length: g.n }, (_, i) => Array.from({ length: g.n }, (_, j) => A[i * g.n + j]));
      html += `<div class="mat-row"><div>${U.tex('\\mathbf A_G=' + U.matTeX(M, x => x, (i, j) => v != null && (i === v || j === v)))}</div>
        <div class="muted small">ordine righe/colonne: ${names.join(', ')}</div></div>`;
      info.innerHTML = html;
    }
    update();
  }

  /* =====================================================================
     2. Isomorphism & automorphisms
     ===================================================================== */
  function demoIso(root) {
    const G1 = GR.mk(4, [[0, 1], [1, 2], [2, 3]], { names: ['a', 'b', 'c', 'd'], pos: [[0.1, 0.5], [0.37, 0.2], [0.63, 0.8], [0.9, 0.5]] });
    const H1 = GR.mk(4, [[0, 2], [2, 3], [3, 1]], { names: ['1', '2', '3', '4'], pos: [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]] });
    root.innerHTML = `<div class="demo-head"><b>Costruisci un isomorfismo</b><span class="hint">scegli dove mandare ogni vertice di G</span></div>
      <div class="demo-grid three"><div class="g1"></div><div class="mapbox"></div><div class="g2"></div></div><div class="iso-out"></div>
      <hr class="soft"><div class="demo-head"><b>Simmetrie (automorfismi) e orbite</b></div>
      <div class="aut-ctrl"></div><div class="demo-grid two"><div class="g3"></div><div class="aut-out"></div></div>`;
    let p = [0, 1, 2, 3];
    const gv1 = D.GraphView(root.querySelector('.g1'), G1, { w: 220, h: 160, r: 14, title: 'G' });
    const gv2 = D.GraphView(root.querySelector('.g2'), H1, { w: 220, h: 160, r: 14, title: 'H' });
    const mb = root.querySelector('.mapbox');
    function drawMap() {
      mb.innerHTML = '<div class="maplist">' + G1.names.map((nm, i) => `<label>${U.tex('\\pi(' + nm + ')=')} </label>`).join('') + '</div>';
      const labels = mb.querySelectorAll('label');
      labels.forEach((lab, i) => {
        const s = U.select(H1.names.map((x, j) => [String(j), x]), String(p[i]), val => { p[i] = +val; check(); });
        lab.appendChild(s);
      });
      const row = document.createElement('div'); row.className = 'btnrow';
      row.appendChild(U.btn('trova un isomorfismo', () => { for (const q of U.perms(4)) if (U.isIso(G1, H1, q)) { p = q; break; } drawMap(); check(); }));
      mb.appendChild(row);
    }
    function check() {
      const bij = new Set(p).size === 4;
      const Ah = GR.adjMatrix(H1);
      let rows = G1.edges.map(([u, v]) => {
        const ok = Ah[p[u] * 4 + p[v]];
        return `<tr><td>${U.tex(`\\{${G1.names[u]},${G1.names[v]}\\}`)}</td><td>↦</td><td>${U.tex(`\\{${H1.names[p[u]]},${H1.names[p[v]]}\\}`)}</td><td class="${ok ? 'ok' : 'bad'}">${ok ? '✓ arco di H' : '✗ non è un arco'}</td></tr>`;
      }).join('');
      const iso = bij && U.isIso(G1, H1, p);
      const cols = p.map(x => D.pal(x));
      gv1.set({ colors: cols }); gv2.set({ colors: H1.names.map((_, j) => D.pal(j)) });
      root.querySelector('.iso-out').innerHTML = `<table class="tbl compact">${rows}</table>
        <div class="verdict ${iso ? 'ok' : 'bad'}">${!bij ? 'π non è una biiezione: due vertici vanno nello stesso posto.' : iso ? 'π è un isomorfismo: G ≃ H. Colori uguali = vertici corrispondenti.' : 'π è una biiezione ma non conserva gli archi (servono «⇔», in entrambe le direzioni).'}</div>`;
    }
    drawMap(); check();

    // automorphisms
    const graphs = {
      P3: () => GR.path(3), P4: () => GR.path(4), C4: () => GR.cycle(4), C5: () => GR.cycle(5),
      star: () => GR.mk(4, [[0, 1], [0, 2], [0, 3]], { pos: [[0.5, 0.5], [0.5, 0.1], [0.15, 0.85], [0.85, 0.85]], title: 'K1,3' }),
      house: () => GR.mk(5, [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4]], { pos: [[0.25, 0.45], [0.75, 0.45], [0.75, 0.92], [0.25, 0.92], [0.5, 0.08]], title: 'casetta' }),
      paw: () => GR.mk(4, [[0, 1], [1, 2], [1, 3], [2, 3]], { pos: [[0.1, 0.5], [0.42, 0.5], [0.85, 0.15], [0.85, 0.85]], title: 'paw' })
    };
    let cur = 'P4';
    const gv3 = D.GraphView(root.querySelector('.g3'), graphs[cur](), { w: 260, h: 180, r: 14 });
    root.querySelector('.aut-ctrl').appendChild(U.select(Object.keys(graphs).map(k => [k, k === 'star' ? 'stella K1,3' : k]), cur, v => { cur = v; aut(); }));
    function aut() {
      const g = graphs[cur](); gv3.setGraph(g);
      const auts = U.automorphisms(g);
      const orb = Array.from({ length: g.n }, (_, v) => new Set(auts.map(a => a[v])));
      const rep = []; const orbId = new Array(g.n).fill(-1);
      orb.forEach((s, v) => { if (orbId[v] < 0) { const id = rep.length; rep.push(v); s.forEach(x => orbId[x] = id); } });
      gv3.set({ colors: orbId.map(i => D.pal(i)) });
      root.querySelector('.aut-out').innerHTML = `<div class="kv"><span>${U.tex('|\\mathrm{Aut}(G)|')}</span><b>${auts.length}</b><span>orbite</span><b>${rep.length}</b></div>
        <div class="small">Automorfismi (riga = immagine di 1,2,…):</div><div class="perm-list">${auts.map(a => '<code>' + a.map(x => x + 1).join(' ') + '</code>').join('')}</div>
        <div class="small muted">Stesso colore = stessa orbita. Nessuna funzione equivariante (GNN, WL, …) può dare output diversi a due vertici della stessa orbita.</div>`;
    }
    aut();
  }

  /* =====================================================================
     3. Permutation: A_H = P A P^T, X_H = P X, invariance / equivariance
     ===================================================================== */
  function demoPerm(root) {
    const g = GR.mk(4, [[0, 1], [1, 2], [1, 3], [2, 3]], { pos: [[0.1, 0.5], [0.42, 0.5], [0.85, 0.15], [0.85, 0.85]] });
    const feats = ['a', 'b', 'c', 'd'];
    let p = [2, 0, 3, 1];
    root.innerHTML = `<div class="demo-head"><b>Rinomina i vertici e guarda cosa cambia</b><span class="hint">π manda il vertice v nel vertice π(v)</span></div>
      <div class="btnrow ctrl"></div>
      <div class="demo-grid two"><div class="gA"></div><div class="gB"></div></div>
      <div class="perm-math"></div>`;
    const ctrl = root.querySelector('.ctrl');
    ctrl.appendChild(U.btn('π casuale', () => { const r = U.rng(Date.now() % 100000); do { p = [0, 1, 2, 3].sort(() => r() - 0.5); } while (p.every((x, i) => x === i)); upd(); }));
    ctrl.appendChild(U.btn('identità', () => { p = [0, 1, 2, 3]; upd(); }));
    ctrl.appendChild(U.btn('scambia 1↔2', () => { p = [1, 0, 2, 3]; upd(); }));
    const gvA = D.GraphView(root.querySelector('.gA'), g, { w: 260, h: 170, r: 15, title: 'G' });
    const gvB = D.GraphView(root.querySelector('.gB'), g, { w: 260, h: 170, r: 15, title: 'π·G' });
    function upd() {
      const n = 4, A = GR.adjMatrix(g);
      const AG = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => A[i * n + j]));
      const P = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (p[j] === i ? 1 : 0)));
      const AH = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => 0));
      for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) AH[p[u]][p[v]] = AG[u][v];
      const XH = new Array(n); for (let v = 0; v < n; v++) XH[p[v]] = feats[v];
      const dG = AG.map(r => r.reduce((a, b) => a + b, 0)); const dH = new Array(n); for (let v = 0; v < n; v++) dH[p[v]] = dG[v];
      gvA.set({ text: ['1', '2', '3', '4'], sub: feats, colors: [0, 1, 2, 3].map(D.pal) });
      gvB.set({ text: p.map(x => String(x + 1)), sub: feats, colors: [0, 1, 2, 3].map(D.pal) });
      const col = v => D.PAL[v];
      const colRow = (arr, inv) => arr.map((x, i) => `\\textcolor{${col(inv ? inv[i] : i)}}{${x}}`);
      const inv = new Array(n); p.forEach((x, i) => inv[x] = i);
      root.querySelector('.perm-math').innerHTML = `
        <div class="small">π in notazione a due righe: ${U.tex('\\pi=\\begin{pmatrix}1&2&3&4\\\\' + p.map(x => x + 1).join('&') + '\\end{pmatrix}')}
        &nbsp; (il vertice disegnato nello stesso punto ora si chiama π(v): la <i>geometria</i> non cambia, cambiano solo i nomi)</div>
        <div class="mat-flow">
          <div>${U.tex('\\mathbf A_G=' + U.matTeX(AG))}</div>
          <div>${U.tex('\\mathbf P_\\pi=' + U.matTeX(P))}</div>
          <div>${U.tex('\\mathbf A_{\\pi\\cdot G}=\\mathbf P_\\pi\\mathbf A_G\\mathbf P_\\pi^\\top=' + U.matTeX(AH))}</div>
        </div>
        <div class="mat-flow">
          <div>${U.tex('\\mathbf X_G=\\begin{pmatrix}' + colRow(feats).join('\\\\') + '\\end{pmatrix}')}</div>
          <div>${U.tex('\\mathbf X_{\\pi\\cdot G}=\\mathbf P_\\pi\\mathbf X_G=\\begin{pmatrix}' + colRow(XH, inv).join('\\\\') + '\\end{pmatrix}')}</div>
          <div>${U.tex('\\mathbf d(G)=\\begin{pmatrix}' + colRow(dG).join('\\\\') + '\\end{pmatrix}\\;\\;\\mathbf d(\\pi\\cdot G)=\\begin{pmatrix}' + colRow(dH, inv).join('\\\\') + '\\end{pmatrix}')}</div>
        </div>
        <div class="verdict ok">Equivarianza: ${U.tex('\\mathbf d(\\pi\\cdot G)=\\mathbf P_\\pi\\mathbf d(G)')} (le righe viaggiano col loro vertice, segui i colori).
        Invarianza: ${U.tex('\\mathbf 1^\\top\\mathbf d(G)=' + dG.reduce((a, b) => a + b) + '=\\mathbf 1^\\top\\mathbf d(\\pi\\cdot G)')} e ${U.tex('\\mathbf 1^\\top\\mathbf X=a+b+c+d')} in entrambi i casi.</div>`;
    }
    upd();
  }

  /* =====================================================================
     4. Quadratic feature map check
     ===================================================================== */
  function demoQuad(root) {
    let x = [1, 2], z = [3, -1];
    root.innerHTML = `<div class="demo-head"><b>Il kernel trick con i numeri</b><span class="hint">muovi gli slider</span></div>
      <div class="sliders"></div><div class="quad-out"></div>`;
    const sl = root.querySelector('.sliders');
    [['x₁', x, 0], ['x₂', x, 1], ['z₁', z, 0], ['z₂', z, 1]].forEach(([lab, arr, i]) => {
      const w = U.h(`<label class="sl">${lab} <input type="range" min="-3" max="3" step="0.5" value="${arr[i]}"><span>${arr[i]}</span></label>`);
      w.querySelector('input').addEventListener('input', e => { arr[i] = +e.target.value; w.querySelector('span').textContent = arr[i]; upd(); });
      sl.appendChild(w);
    });
    function upd() {
      const phi = v => [v[0] * v[0], Math.SQRT2 * v[0] * v[1], v[1] * v[1]];
      const px = phi(x), pz = phi(z);
      const ip = px[0] * pz[0] + px[1] * pz[1] + px[2] * pz[2];
      const xz = x[0] * z[0] + x[1] * z[1];
      const f = a => a.map(v => U.fmt(v, 2)).join(',\\;');
      root.querySelector('.quad-out').innerHTML = `
        <div>${U.tex(`\\boldsymbol\\phi(\\mathbf x)=(${f(px)})^\\top,\\quad \\boldsymbol\\phi(\\mathbf z)=(${f(pz)})^\\top`)}</div>
        <div class="two-ways"><div><div class="small muted">Strada lunga: vai in ${U.tex('\\mathbb R^3')} e fai il prodotto scalare</div>${U.tex(`\\langle\\boldsymbol\\phi(\\mathbf x),\\boldsymbol\\phi(\\mathbf z)\\rangle=${U.fmt(ip, 2)}`)}</div>
        <div><div class="small muted">Strada corta: resta in ${U.tex('\\mathbb R^2')}</div>${U.tex(`(\\mathbf x^\\top\\mathbf z)^2=(${U.fmt(xz, 2)})^2=${U.fmt(xz * xz, 2)}`)}</div></div>
        <div class="verdict ok">Stesso numero, senza mai costruire ${U.tex('\\boldsymbol\\phi')}. Per un kernel polinomiale di grado 10 su ${U.tex('\\mathbb R^{100}')} la strada lunga avrebbe miliardi di coordinate; quella corta costa 100 moltiplicazioni.</div>`;
    }
    upd();
  }

  /* =====================================================================
     5. PSD check of Gram matrices
     ===================================================================== */
  function eigSym(M) { // Jacobi
    const n = M.length; const A = M.map(r => r.slice()); const V = A.map((r, i) => r.map((_, j) => (i === j ? 1 : 0)));
    for (let it = 0; it < 100; it++) {
      let p = 0, q = 1, mx = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (Math.abs(A[i][j]) > mx) { mx = Math.abs(A[i][j]); p = i; q = j; }
      if (mx < 1e-12) break;
      const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]); const c = Math.cos(th), s = Math.sin(th);
      for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b; }
    }
    return { vals: A.map((r, i) => r[i]), vecs: V };
  }
  function demoPSD(root) {
    const K = {
      lin: ['lineare  k(x,z)=xz', (a, b) => a * b],
      quad: ['quadratico  k(x,z)=(xz)²', (a, b) => (a * b) ** 2],
      rbf: ['gaussiano  k(x,z)=exp(−(x−z)²)', (a, b) => Math.exp(-((a - b) ** 2))],
      dist: ['«distanza»  k(x,z)=|x−z|', (a, b) => Math.abs(a - b)],
      neg: ['k(x,z)=x+z (simmetrico!)', (a, b) => a + b]
    };
    let kind = 'dist', pts = [0, 1, 2];
    root.innerHTML = `<div class="demo-head"><b>È davvero un kernel?</b><span class="hint">la simmetria non basta: serve aᵀKa ≥ 0 per OGNI a</span></div>
      <div class="ctrl btnrow"></div><div class="sliders"></div><div class="psd-out"></div>`;
    root.querySelector('.ctrl').appendChild(U.select(Object.entries(K).map(([k, v]) => [k, v[0]]), kind, v => { kind = v; upd(); }));
    const sl = root.querySelector('.sliders');
    pts.forEach((_, i) => {
      const w = U.h(`<label class="sl">x${i + 1} <input type="range" min="-2" max="3" step="0.5" value="${pts[i]}"><span>${pts[i]}</span></label>`);
      w.querySelector('input').addEventListener('input', e => { pts[i] = +e.target.value; w.querySelector('span').textContent = pts[i]; upd(); });
      sl.appendChild(w);
    });
    function upd() {
      const k = K[kind][1];
      const M = pts.map(a => pts.map(b => k(a, b)));
      const { vals, vecs } = eigSym(M);
      const mi = vals.indexOf(Math.min(...vals));
      const a = vecs.map(r => r[mi]);
      const quad = a.reduce((s, ai, i) => s + a.reduce((t, aj, j) => t + ai * aj * M[i][j], 0), 0);
      const ok = vals[mi] > -1e-9;
      root.querySelector('.psd-out').innerHTML = `<div class="mat-flow"><div>${U.tex('\\mathbf K=' + U.matTeX(M, x => U.fmt(x, 2)))}</div>
        <div>autovalori: ${U.tex(vals.map(v => U.fmt(v, 3)).join(',\\;'))}</div></div>
        <div class="verdict ${ok ? 'ok' : 'bad'}">${ok ? 'Tutti gli autovalori ≥ 0 su questi punti: nessun controesempio (per un vero kernel vale per tutti i campioni).' :
          `Autovalore negativo! Con ${U.tex('\\mathbf a=(' + a.map(x => U.fmt(x, 2)).join(',') + ')^\\top')} si ottiene ${U.tex('\\mathbf a^\\top\\mathbf K\\mathbf a=' + U.fmt(quad, 3) + '<0')}. Non esiste nessuna ${U.tex('\\boldsymbol\\phi')} con ${U.tex('k=\\langle\\boldsymbol\\phi,\\boldsymbol\\phi\\rangle')}: altrimenti varrebbe ${U.tex('\\mathbf a^\\top\\mathbf K\\mathbf a=\\|\\sum_i a_i\\boldsymbol\\phi(x_i)\\|^2\\ge 0')}.`}</div>`;
    }
    upd();
  }

  /* =====================================================================
     6. Soft-margin SVM (linear, SMO)
     ===================================================================== */
  function trainSVM(X, y, C) {
    const n = X.length; const a = new Array(n).fill(0); let b = 0;
    const K = (i, j) => X[i][0] * X[j][0] + X[i][1] * X[j][1];
    const f = i => { let s = b; for (let k = 0; k < n; k++) if (a[k]) s += a[k] * y[k] * K(k, i); return s; };
    const rnd = U.rng(42); let passes = 0, it = 0; const tol = 1e-3;
    while (passes < 15 && it < 4000) {
      it++; let changed = 0;
      for (let i = 0; i < n; i++) {
        const Ei = f(i) - y[i];
        if ((y[i] * Ei < -tol && a[i] < C) || (y[i] * Ei > tol && a[i] > 0)) {
          let j = Math.floor(rnd() * (n - 1)); if (j >= i) j++;
          const Ej = f(j) - y[j]; const ai = a[i], aj = a[j];
          let L, Hh;
          if (y[i] !== y[j]) { L = Math.max(0, aj - ai); Hh = Math.min(C, C + aj - ai); } else { L = Math.max(0, ai + aj - C); Hh = Math.min(C, ai + aj); }
          if (L >= Hh) continue;
          const eta = 2 * K(i, j) - K(i, i) - K(j, j); if (eta >= 0) continue;
          let nj = aj - (y[j] * (Ei - Ej)) / eta; nj = Math.min(Hh, Math.max(L, nj));
          if (Math.abs(nj - aj) < 1e-6) continue;
          const ni = ai + y[i] * y[j] * (aj - nj);
          const b1 = b - Ei - y[i] * (ni - ai) * K(i, i) - y[j] * (nj - aj) * K(i, j);
          const b2 = b - Ej - y[i] * (ni - ai) * K(i, j) - y[j] * (nj - aj) * K(j, j);
          a[i] = ni; a[j] = nj;
          b = (ni > 0 && ni < C) ? b1 : (nj > 0 && nj < C) ? b2 : (b1 + b2) / 2;
          changed++;
        }
      }
      passes = changed ? 0 : passes + 1;
    }
    const w = [0, 0]; for (let i = 0; i < n; i++) { w[0] += a[i] * y[i] * X[i][0]; w[1] += a[i] * y[i] * X[i][1]; }
    return { a, b, w };
  }
  function demoSVM(root) {
    const base = () => {
      const r = U.rng(7), P = [];
      for (let i = 0; i < 14; i++) P.push([0.45 + 0.35 * (r() - 0.5) * 1.6, 0.4 + 0.4 * (r() - 0.5) * 1.4, 1]);
      for (let i = 0; i < 14; i++) P.push([-0.45 + 0.35 * (r() - 0.5) * 1.6, -0.35 + 0.4 * (r() - 0.5) * 1.4, -1]);
      P.push([-0.15, 0.25, -1]); P.push([0.1, -0.2, 1]);
      return P;
    };
    let pts = base(), logC = 0, cls = 1;
    root.innerHTML = `<div class="demo-head"><b>SVM soft-margin dal vivo</b><span class="hint">clicca per aggiungere punti · scegli la classe col bottone</span></div>
      <div class="ctrl btnrow"></div><div class="demo-grid two"><canvas width="420" height="320" class="svm-cv"></canvas><div class="svm-out"></div></div>`;
    const ctrl = root.querySelector('.ctrl');
    const sl = U.h(`<label class="sl">C = <input type="range" min="-2" max="2" step="0.1" value="0"><span>1.00</span></label>`);
    sl.querySelector('input').addEventListener('input', e => { logC = +e.target.value; sl.querySelector('span').textContent = Math.pow(10, logC).toFixed(2); upd(); });
    ctrl.appendChild(sl);
    const cb = U.btn('classe dei click: <b>+1</b>', () => { cls = -cls; cb.innerHTML = 'classe dei click: <b>' + (cls > 0 ? '+1' : '−1') + '</b>'; });
    ctrl.appendChild(cb);
    ctrl.appendChild(U.btn('reset', () => { pts = base(); upd(); }));
    ctrl.appendChild(U.btn('svuota', () => { pts = []; upd(); }));
    const cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
    const toPx = p => [(p[0] + 1) / 2 * cv.width, (1 - (p[1] + 1) / 2) * cv.height];
    cv.addEventListener('click', e => {
      const r = cv.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 2 - 1, y = 1 - ((e.clientY - r.top) / r.height) * 2;
      pts.push([x, y, e.shiftKey ? -cls : cls]); upd();
    });
    document.addEventListener('themechange', () => upd());
    function upd() {
      const css = getComputedStyle(document.documentElement);
      const ink = css.getPropertyValue('--ink').trim() || '#222', mut = css.getPropertyValue('--muted').trim() || '#888';
      const cPos = '#e15759', cNeg = '#4e79a7';
      ctx.clearRect(0, 0, cv.width, cv.height);
      const C = Math.pow(10, logC);
      const out = root.querySelector('.svm-out');
      const hasBoth = pts.some(p => p[2] > 0) && pts.some(p => p[2] < 0);
      let res = null;
      if (hasBoth) {
        res = trainSVM(pts.map(p => [p[0], p[1]]), pts.map(p => p[2]), C);
        const [w0, w1] = res.w, b = res.b;
        // shading
        const img = ctx.createImageData(cv.width, cv.height);
        for (let py = 0; py < cv.height; py += 2) for (let px = 0; px < cv.width; px += 2) {
          const x = px / cv.width * 2 - 1, y = 1 - py / cv.height * 2; const s = w0 * x + w1 * y + b;
          const col = s >= 0 ? [225, 87, 89] : [78, 121, 167]; const al = Math.min(60, 18 + 12 * Math.abs(s));
          for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const k = ((py + dy) * cv.width + px + dx) * 4; img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = al; }
        }
        ctx.putImageData(img, 0, 0);
        const line = (lev, dash) => {
          ctx.beginPath(); ctx.setLineDash(dash);
          if (Math.abs(w1) > 1e-9) { const y = x => (lev - b - w0 * x) / w1; const a = toPx([-1, y(-1)]), c = toPx([1, y(1)]); ctx.moveTo(...a); ctx.lineTo(...c); }
          else { const x = (lev - b) / w0; const a = toPx([x, -1]), c = toPx([x, 1]); ctx.moveTo(...a); ctx.lineTo(...c); }
          ctx.stroke(); ctx.setLineDash([]);
        };
        ctx.strokeStyle = ink; ctx.lineWidth = 2; line(0, []); ctx.lineWidth = 1.2; ctx.strokeStyle = mut; line(1, [6, 5]); line(-1, [6, 5]);
      }
      pts.forEach((p, i) => {
        const [x, y] = toPx(p);
        ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 7); ctx.fillStyle = p[2] > 0 ? cPos : cNeg; ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
        if (res && res.a[i] > 1e-6) { ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.stroke(); }
      });
      if (!res) { out.innerHTML = '<div class="muted">Servono punti di entrambe le classi.</div>'; return; }
      const nw = Math.hypot(...res.w);
      const sv = res.a.filter(x => x > 1e-6).length, bound = res.a.filter(x => x > C - 1e-6).length;
      const slack = pts.map(p => Math.max(0, 1 - p[2] * (res.w[0] * p[0] + res.w[1] * p[1] + res.b)));
      const errs = pts.filter(p => p[2] * (res.w[0] * p[0] + res.w[1] * p[1] + res.b) < 0).length;
      out.innerHTML = `<div class="kv">
        <span>${U.tex('C')}</span><b>${C.toFixed(2)}</b>
        <span>${U.tex('\\|\\mathbf w\\|')}</span><b>${nw.toFixed(2)}</b>
        <span>margine ${U.tex('1/\\|\\mathbf w\\|')}</span><b>${(1 / nw).toFixed(3)}</b>
        <span>support vector (${U.tex('\\alpha_i>0')})</span><b>${sv}</b>
        <span>di cui al limite (${U.tex('\\alpha_i=C')})</span><b>${bound}</b>
        <span>${U.tex('\\sum_i\\xi_i')}</span><b>${slack.reduce((a, b) => a + b, 0).toFixed(2)}</b>
        <span>errori di training</span><b>${errs}</b></div>
        <p class="small">Linea piena: ${U.tex('s=0')}. Tratteggiate: ${U.tex('s=\\pm1')} (il margine). Cerchiati: i support vector — <b>solo loro</b> definiscono ${U.tex('\\mathbf w=\\sum_i\\alpha_iy_i\\boldsymbol\\phi(x_i)')}. Prova: C piccolo → margine largo e tanti SV; C grande → margine stretto, pochi errori.</p>`;
    }
    upd();
  }

  /* =====================================================================
     7. Graphlet counting algorithm, step by step
     ===================================================================== */
  function demoGraphletAlgo(root) {
    const graphs = {
      paw: () => GR.mk(4, [[0, 1], [1, 2], [1, 3], [2, 3]], { names: ['a', 'b', 'c', 'd'], pos: [[0.1, 0.5], [0.42, 0.5], [0.85, 0.15], [0.85, 0.85]], title: 'esempio delle slide' }),
      K4: () => GR.complete(4),
      C5: () => GR.cycle(5),
      star: () => GR.mk(5, [[0, 1], [0, 2], [0, 3], [0, 4]], { pos: [[0.5, 0.5], [0.5, 0.08], [0.9, 0.5], [0.5, 0.92], [0.1, 0.5]], title: 'K1,4' }),
      house: () => GR.mk(5, [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4]], { pos: [[0.25, 0.45], [0.75, 0.45], [0.75, 0.92], [0.25, 0.92], [0.5, 0.08]], title: 'casetta' })
    };
    let key = 'paw', g, steps, k = -1, timer = null;
    root.innerHTML = `<div class="demo-head"><b>L'algoritmo di conteggio, passo per passo</b><span class="hint">centro v, poi coppia ORDINATA (u,w) di vicini distinti</span></div>
      <div class="ctrl btnrow"></div><div class="demo-grid two"><div class="gw"></div><div class="ga-out"></div></div><div class="ga-log"></div>`;
    const ctrl = root.querySelector('.ctrl');
    ctrl.appendChild(U.select(Object.keys(graphs).map(x => [x, x === 'star' ? 'stella K1,4' : x]), key, v => { key = v; reset(); }));
    ctrl.appendChild(U.btn('◀', () => { k = Math.max(-1, k - 1); show(); }));
    ctrl.appendChild(U.btn('passo ▶', () => { k = Math.min(steps.length - 1, k + 1); show(); }));
    const play = U.btn('▶▶ esegui', () => {
      if (timer) { clearInterval(timer); timer = null; play.innerHTML = '▶▶ esegui'; return; }
      play.innerHTML = '❚❚ pausa';
      timer = setInterval(() => { if (k >= steps.length - 1) { clearInterval(timer); timer = null; play.innerHTML = '▶▶ esegui'; return; } k++; show(); }, 450);
    });
    ctrl.appendChild(play);
    ctrl.appendChild(U.btn('fine', () => { k = steps.length - 1; show(); }));
    const gv = D.GraphView(root.querySelector('.gw'), graphs[key](), { w: 300, h: 210, r: 15 });
    function reset() {
      g = graphs[key](); gv.setGraph(g); k = -1;
      const adj = GR.adjList(g), A = GR.adjMatrix(g); steps = [];
      let p = 0, q = 0;
      for (let v = 0; v < g.n; v++) for (const u of adj[v]) for (const w of adj[v]) { if (u === w) continue; const closed = !!A[u * g.n + w]; if (closed) q++; else p++; steps.push({ v, u, w, closed, p, q }); }
      show();
    }
    function show() {
      const s = steps[k];
      const nm = g.names;
      gv.set({
        nodeClass: x => s ? (x === s.v ? 'hl' : (x === s.u || x === s.w ? 'nb' : '')) : '',
        edgeClass: (a, b) => {
          if (!s) return '';
          if ((a === s.v && (b === s.u || b === s.w)) || (b === s.v && (a === s.u || a === s.w))) return 'hl';
          if ((a === s.u && b === s.w) || (a === s.w && b === s.u)) return 'test-ok';
          return '';
        },
        extra: s && !s.closed ? (svg, P) => { const a = P(g.pos[s.u]), b = P(g.pos[s.w]); D.svgEl('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'gv-edge test-no' }, svg); } : null
      });
      const p = s ? s.p : 0, q = s ? s.q : 0; const done = k === steps.length - 1;
      const cnt = W.graphlet3(g);
      root.querySelector('.ga-out').innerHTML = `<div class="code">p ← 0; q ← 0
for each v ∈ V:
  for each u ∈ N(v):
    for each w ∈ N(v) \\ {u}:
      if {u,w} ∈ E: <b>q ← q + 1</b>
      else:         <b>p ← p + 1</b>
return (p/2, q/6)</div>
        <div class="kv"><span>passo</span><b>${k + 1} / ${steps.length}</b><span>${U.tex('p')}</span><b>${p}</b><span>${U.tex('q')}</span><b>${q}</b></div>
        ${s ? `<div class="callout-mini">centro ${U.tex(nm[s.v])}, coppia ordinata ${U.tex('(' + nm[s.u] + ',' + nm[s.w] + ')')}: ${U.tex('\\{' + nm[s.u] + ',' + nm[s.w] + '\\}')} ${s.closed ? 'è un arco → triangolo (q++)' : 'non è un arco → P₃ indotto (p++)'}</div>` : '<div class="callout-mini muted">Premi «passo».</div>'}
        ${done ? `<div class="verdict ok">${U.tex(`c_{P_3}=p/2=${cnt.p}/2=${cnt.P3},\\quad c_{K_3}=q/6=${cnt.q}/6=${cnt.K3}`)}</div>` : ''}`;
      root.querySelector('.ga-log').innerHTML = '<div class="steps">' + steps.map((st, i) => `<span class="${i === k ? 'cur' : i < k ? 'past' : ''} ${st.closed ? 'q' : 'p'}">${nm[st.v]}:(${nm[st.u]},${nm[st.w]})</span>`).join('') + '</div>';
    }
    reset();
  }

  /* =====================================================================
     8. Graph kernels playground
     ===================================================================== */
  function demoKernels(root) {
    const pairs = {
      c8: ['C8', 'twoC4', 'C8 vs C4 ∪ C4'],
      pk: ['P3', 'K3', 'P3 vs K3 (slide)'],
      c6: ['C6', 'twoC3', 'C6 vs 2C3'],
      p6: ['P6', 'P3uC3', 'P6 vs P3 ∪ C3'],
      dec: ['decalin', 'bicyclopentyl', 'Decalina vs Biciclopentile']
    };
    let key = 'c8', g, h, L = 2;
    root.innerHTML = `<div class="demo-head"><b>Tre kernel a confronto</b><span class="hint">modifica i grafi: clic sul vuoto = nuovo vertice · clic su due vertici = arco · doppio clic = elimina · trascina per spostare</span></div>
      <div class="ctrl btnrow"></div><div class="demo-grid two"><div class="gA"></div><div class="gB"></div></div><div class="k-out"></div>`;
    const ctrl = root.querySelector('.ctrl');
    ctrl.appendChild(U.select(Object.entries(pairs).map(([k, v]) => [k, v[2]]), key, v => { key = v; load(); }));
    const sl = U.h(`<label class="sl">profondità WL L = <input type="range" min="0" max="4" step="1" value="2"><span>2</span></label>`);
    sl.querySelector('input').addEventListener('input', e => { L = +e.target.value; sl.querySelector('span').textContent = L; calc(); });
    ctrl.appendChild(sl);
    const gvA = D.GraphView(root.querySelector('.gA'), GR.PRESETS.C8(), { w: 300, h: 200, r: 12, editable: true, title: 'G', onChange: () => calc() });
    const gvB = D.GraphView(root.querySelector('.gB'), GR.PRESETS.C8(), { w: 300, h: 200, r: 12, editable: true, title: 'H', onChange: () => calc() });
    function load() { g = GR.PRESETS[pairs[key][0]](); h = GR.PRESETS[pairs[key][1]](); gvA.setGraph(g); gvB.setGraph(h); calc(); }
    function calc() {
      g = gvA.g; h = gvB.g;
      const a = W.graphlet3(g), b = W.graphlet3(h);
      const kgl = a.P3 * b.P3 + a.K3 * b.K3;
      const na = Math.hypot(a.P3, a.K3), nb = Math.hypot(b.P3, b.K3);
      const kgln = na && nb ? kgl / (na * nb) : 0;
      const sa = W.spHistogram(g), sb = W.spHistogram(h);
      const ksp = W.dotMaps(sa.h, sb.h);
      const keys = Array.from(new Set([...sa.h.keys(), ...sb.h.keys()])).sort((x, y) => {
        const dx = x.split('|')[2], dy = y.split('|')[2]; const nx = dx === '∞' ? 1e9 : +dx, ny = dy === '∞' ? 1e9 : +dy;
        return nx - ny || x.localeCompare(y);
      });
      const uni = g.label.concat(h.label).every(l => l === g.label[0]);
      const keyLab = k => { const [x, y, d] = k.split('|'); return uni ? (d === '∞' ? '∞' : d) : `(${x},${y},${d})`; };
      const res = W.run1WL([g, h], 10);
      const fa = W.wlFeature(res, 0, L), fb = W.wlFeature(res, 1, L);
      const kwl = W.dotMaps(fa, fb);
      const same = (x, y) => x.size === y.size && Array.from(x).every(([k, v]) => y.get(k) === v);
      const glSame = a.P3 === b.P3 && a.K3 === b.K3, spSame = same(sa.h, sb.h), wlSame = same(fa, fb);
      const tag = s => s ? '<span class="pill bad">collisione: φ(G)=φ(H)</span>' : '<span class="pill ok">distingue</span>';
      root.querySelector('.k-out').innerHTML = `
      <div class="kcards">
        <div class="kcard"><h5>Graphlet (k=3) ${tag(glSame)}</h5>
          ${U.tex(`\\boldsymbol\\phi_{\\mathrm{GL},3}(G)=\\binom{${a.P3}}{${a.K3}},\\;\\boldsymbol\\phi_{\\mathrm{GL},3}(H)=\\binom{${b.P3}}{${b.K3}}`)}
          <div>${U.tex(`k_{\\mathrm{GL},3}(G,H)=${a.P3}\\cdot${b.P3}+${a.K3}\\cdot${b.K3}=${kgl}`)}</div>
          <div class="small">normalizzato (coseno): ${U.tex('\\hat k=' + U.fmt(kgln, 3))}</div></div>
        <div class="kcard"><h5>Shortest-path ${tag(spSame)}</h5>
          <table class="tbl compact"><tr><th>${uni ? 'distanza r' : '(α,β,r)'}</th>${keys.map(k => `<th>${keyLab(k)}</th>`).join('')}</tr>
          <tr><td>G</td>${keys.map(k => `<td>${sa.h.get(k) || 0}</td>`).join('')}</tr>
          <tr><td>H</td>${keys.map(k => `<td>${sb.h.get(k) || 0}</td>`).join('')}</tr></table>
          <div>${U.tex('k_{\\mathrm{SP}}(G,H)=' + keys.filter(k => sa.h.get(k) && sb.h.get(k)).map(k => sa.h.get(k) + '\\cdot' + sb.h.get(k)).join('+') + '=' + ksp)}</div>
          <div class="small muted">coppie ORDINATE, diagonale inclusa: le colonne sommano a ${U.tex('n^2')}</div></div>
        <div class="kcard"><h5>WL subtree (L=${L}) ${tag(wlSame)}</h5>
          <div>${U.tex('k_{\\mathrm{WL},' + L + '}(G,H)=' + kwl)}</div>
          <div class="small">coordinate = (round, colore); 1-WL eseguito <i>congiuntamente</i> su G e H. ${res.distinguishedAt >= 0 ? `1-WL separa i grafi al round ${res.distinguishedAt}${res.distinguishedAt > L ? ' (aumenta L!)' : ''}.` : '1-WL non li separa mai: il kernel non può farlo per nessun L.'}</div></div>
      </div>
      <p class="small">Ricorda: se ${U.tex('\\boldsymbol\\phi(G)=\\boldsymbol\\phi(H)')} allora ${U.tex('k(G,F)=k(H,F)')} per ogni ${U.tex('F')}, e <b>nessun</b> SVM (con nessun ${U.tex('C')} e nessuna quantità di dati) potrà dare a G e H predizioni diverse.</p>`;
    }
    load();
  }

  window.DEMOS1 = { demoBasics, demoIso, demoPerm, demoQuad, demoPSD, demoSVM, demoGraphletAlgo, demoKernels };
})();
