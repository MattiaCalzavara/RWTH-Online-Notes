/* =========================================================================
   graphs.js — graph data structure, presets and layouts
   Graph object: { n, edges:[[u,v],...], label:[...], names:[...], pos:[[x,y],...], title }
   pos is in a unit box [0,1]x[0,1]
   ========================================================================= */
(function (root) {
  'use strict';

  function mk(n, edges, opts = {}) {
    const g = {
      n,
      edges: edges.map(e => [e[0], e[1]]),
      label: opts.label || new Array(n).fill('·'),
      names: opts.names || Array.from({ length: n }, (_, i) => String(i + 1)),
      pos: opts.pos || circlePos(n),
      title: opts.title || '',
      groups: opts.groups || null
    };
    return g;
  }

  function circlePos(n, cx = 0.5, cy = 0.5, r = 0.4, phase = -Math.PI / 2) {
    return Array.from({ length: n }, (_, i) => [
      cx + r * Math.cos(phase + (2 * Math.PI * i) / Math.max(n, 1)),
      cy + r * Math.sin(phase + (2 * Math.PI * i) / Math.max(n, 1))
    ]);
  }

  function adjList(g) {
    const a = Array.from({ length: g.n }, () => []);
    for (const [u, v] of g.edges) { a[u].push(v); a[v].push(u); }
    return a;
  }
  function adjMatrix(g) {
    const m = new Uint8Array(g.n * g.n);
    for (const [u, v] of g.edges) { m[u * g.n + v] = 1; m[v * g.n + u] = 1; }
    return m;
  }
  function hasEdge(g, u, v) {
    return g.edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u));
  }
  function clone(g) {
    return {
      n: g.n, edges: g.edges.map(e => [e[0], e[1]]), label: g.label.slice(),
      names: g.names.slice(), pos: g.pos.map(p => [p[0], p[1]]), title: g.title,
      groups: g.groups ? g.groups.slice() : null
    };
  }

  /* ---------- BFS distances (Infinity if unreachable) ---------- */
  function distances(g) {
    const A = adjList(g), n = g.n;
    const D = Array.from({ length: n }, () => new Array(n).fill(Infinity));
    for (let s = 0; s < n; s++) {
      D[s][s] = 0; const q = [s];
      for (let h = 0; h < q.length; h++) {
        const x = q[h];
        for (const y of A[x]) if (D[s][y] === Infinity) { D[s][y] = D[s][x] + 1; q.push(y); }
      }
    }
    return D;
  }

  /* ---------- simple families ---------- */
  function path(n, opts = {}) {
    const e = []; for (let i = 0; i + 1 < n; i++) e.push([i, i + 1]);
    const pos = Array.from({ length: n }, (_, i) => [0.08 + (0.84 * i) / Math.max(n - 1, 1), 0.5]);
    return mk(n, e, Object.assign({ pos, title: 'P' + n }, opts));
  }
  function cycle(n, opts = {}) {
    const e = []; for (let i = 0; i < n; i++) e.push([i, (i + 1) % n]);
    return mk(n, e, Object.assign({ title: 'C' + n }, opts));
  }
  function complete(n, opts = {}) {
    const e = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) e.push([i, j]);
    return mk(n, e, Object.assign({ title: 'K' + n }, opts));
  }
  function disjointUnion(gs, title) {
    let off = 0; const edges = [], label = [], names = [], pos = [];
    const k = gs.length;
    gs.forEach((g, gi) => {
      g.edges.forEach(([u, v]) => edges.push([u + off, v + off]));
      g.label.forEach(l => label.push(l));
      g.pos.forEach(p => pos.push([(gi + p[0]) / k, 0.5 + (p[1] - 0.5) * (k > 1 ? 0.9 : 1)]));
      off += g.n;
    });
    for (let i = 0; i < off; i++) names.push(String(i + 1));
    return mk(off, edges, { label, names, pos, title: title || gs.map(g => g.title).join(' ∪ ') });
  }

  /* ---------- named presets ---------- */
  const P = {};

  P.P6 = () => path(6);
  P.P3uC3 = () => {
    const p3 = path(3); p3.pos = [[0.2, 0.25], [0.5, 0.25], [0.8, 0.25]];
    const c3 = cycle(3); c3.pos = [[0.5, 0.48], [0.73, 0.82], [0.27, 0.82]];
    const g = mk(6, [[0, 1], [1, 2], [3, 4], [4, 5], [5, 3]], {
      pos: [[0.15, 0.3], [0.5, 0.3], [0.85, 0.3], [0.5, 0.55], [0.72, 0.88], [0.28, 0.88]],
      title: 'P3 ∪ C3'
    });
    return g;
  };
  P.C6 = () => cycle(6);
  P.twoC3 = () => mk(6, [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]], {
    pos: [[0.25, 0.25], [0.42, 0.62], [0.08, 0.62], [0.75, 0.25], [0.92, 0.62], [0.58, 0.62]],
    title: '2C3'
  });
  P.C8 = () => cycle(8);
  P.twoC4 = () => mk(8, [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4]], {
    pos: [[0.1, 0.3], [0.4, 0.3], [0.4, 0.7], [0.1, 0.7], [0.6, 0.3], [0.9, 0.3], [0.9, 0.7], [0.6, 0.7]],
    title: 'C4 ∪ C4'
  });
  P.P3 = () => path(3);
  P.K3 = () => complete(3);
  P.K33 = () => mk(6, [[0, 3], [0, 4], [0, 5], [1, 3], [1, 4], [1, 5], [2, 3], [2, 4], [2, 5]], {
    pos: [[0.2, 0.2], [0.5, 0.2], [0.8, 0.2], [0.2, 0.8], [0.5, 0.8], [0.8, 0.8]], title: 'K3,3'
  });
  P.prism = () => mk(6, [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3], [0, 3], [1, 4], [2, 5]], {
    pos: [[0.5, 0.12], [0.85, 0.75], [0.15, 0.75], [0.5, 0.38], [0.66, 0.64], [0.34, 0.64]], title: 'Prisma'
  });
  P.decalin = () => mk(10, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0]], {
    pos: [[0.5, 0.33], [0.27, 0.2], [0.07, 0.33], [0.07, 0.67], [0.27, 0.8], [0.5, 0.67], [0.73, 0.8], [0.93, 0.67], [0.93, 0.33], [0.73, 0.2]],
    title: 'Decalina'
  });
  P.bicyclopentyl = () => mk(10, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [5, 6], [6, 7], [7, 8], [8, 9], [9, 5], [0, 5]], {
    pos: [[0.38, 0.5], [0.27, 0.2], [0.05, 0.3], [0.05, 0.7], [0.27, 0.8], [0.62, 0.5], [0.73, 0.2], [0.95, 0.3], [0.95, 0.7], [0.73, 0.8]],
    title: 'Biciclopentile'
  });
  P.rook = () => {
    const e = [], pos = [];
    for (let i = 0; i < 16; i++) {
      const r = i >> 2, c = i & 3;
      pos.push([0.12 + c * 0.25 + (r % 2) * 0.03, 0.12 + r * 0.25 + (c % 2) * 0.03]);
      for (let j = i + 1; j < 16; j++) {
        const r2 = j >> 2, c2 = j & 3;
        if (r === r2 || c === c2) e.push([i, j]);
      }
    }
    return mk(16, e, { pos: circlePos(16), title: 'Rook 4×4' });
  };
  P.shrikhande = () => {
    const e = [];
    const D = [[0, 1], [0, 3], [1, 0], [3, 0], [1, 1], [3, 3]];
    for (let i = 0; i < 16; i++) for (let j = i + 1; j < 16; j++) {
      const a = [i >> 2, i & 3], b = [j >> 2, j & 3];
      const d = [((b[0] - a[0]) % 4 + 4) % 4, ((b[1] - a[1]) % 4 + 4) % 4];
      if (D.some(x => x[0] === d[0] && x[1] === d[1])) e.push([i, j]);
    }
    return mk(16, e, { pos: circlePos(16), title: 'Shrikhande' });
  };

  /* ---------- CFI construction (course variant) ----------
     base K_{k+1}; middle cloud M_v = {(v,S): S ⊆ E(v), parity}, edge cloud {e0,e1}
     twisted: cloud 0 keeps odd subsets */
  function cfi(k, twisted) {
    const base = []; // base edges as [u,v]
    for (let u = 0; u <= k; u++) for (let v = u + 1; v <= k; v++) base.push([u, v]);
    const inc = v => base.map((e, i) => (e[0] === v || e[1] === v ? i : -1)).filter(i => i >= 0);
    const names = [], label = [], groups = [], meta = [];
    const idx = new Map();
    // middle clouds
    for (let v = 0; v <= k; v++) {
      const E = inc(v);
      for (let mask = 0; mask < (1 << E.length); mask++) {
        const S = E.filter((_, i) => mask & (1 << i));
        const odd = S.length % 2 === 1;
        const want = twisted && v === 0 ? true : false;
        if (odd !== want) continue;
        idx.set('m' + v + ':' + S.join(','), names.length);
        const sName = S.length ? '{' + S.map(i => base[i].join('')).join(',') + '}' : '∅';
        names.push('(' + v + ',' + sName + ')');
        label.push('mid' + v);
        groups.push({ kind: 'mid', v, S });
        meta.push({ kind: 'mid', v, S });
      }
    }
    // edge clouds
    base.forEach((e, i) => {
      for (const b of [0, 1]) {
        idx.set('e' + i + ':' + b, names.length);
        names.push('(' + e.join('') + ')' + (b ? '¹' : '⁰'));
        label.push('edge' + e.join(''));
        groups.push({ kind: 'edge', e: i, b });
        meta.push({ kind: 'edge', e: i, b, uv: e });
      }
    });
    const edges = [];
    meta.forEach((m, x) => {
      if (m.kind !== 'mid') return;
      for (const ei of inc(m.v)) {
        const b = m.S.includes(ei) ? 1 : 0;
        edges.push([x, idx.get('e' + ei + ':' + b)]);
      }
    });
    base.forEach((e, i) => edges.push([idx.get('e' + i + ':0'), idx.get('e' + i + ':1')]));

    // layout
    const B = Array.from({ length: k + 1 }, (_, v) => [
      0.5 + 0.36 * Math.cos(-Math.PI / 2 + (2 * Math.PI * v) / (k + 1)),
      0.52 + 0.36 * Math.sin(-Math.PI / 2 + (2 * Math.PI * v) / (k + 1))
    ]);
    const pos = meta.map(() => [0.5, 0.5]);
    for (let v = 0; v <= k; v++) {
      const members = meta.map((m, i) => (m.kind === 'mid' && m.v === v ? i : -1)).filter(i => i >= 0);
      const dir = [B[v][0] - 0.5, B[v][1] - 0.52]; const L = Math.hypot(dir[0], dir[1]) || 1;
      const per = [-dir[1] / L, dir[0] / L];
      members.forEach((x, j) => {
        const t = (j - (members.length - 1) / 2) * (k === 2 ? 0.11 : 0.06);
        pos[x] = [B[v][0] + per[0] * t + (dir[0] / L) * 0.06, B[v][1] + per[1] * t + (dir[1] / L) * 0.06];
      });
    }
    base.forEach((e, i) => {
      const mx = (B[e[0]][0] + B[e[1]][0]) / 2, my = (B[e[0]][1] + B[e[1]][1]) / 2;
      const d = [B[e[1]][0] - B[e[0]][0], B[e[1]][1] - B[e[0]][1]]; const L = Math.hypot(d[0], d[1]);
      const toC = [0.5 - mx, 0.52 - my]; const Lc = Math.hypot(toC[0], toC[1]) || 1;
      for (const b of [0, 1]) {
        const x = idx.get('e' + i + ':' + b);
        const s = b ? 0.045 : -0.045;
        pos[x] = [mx + (d[0] / L) * s + (toC[0] / Lc) * 0.02, my + (d[1] / L) * s + (toC[1] / Lc) * 0.02];
      }
    });
    const g = mk(names.length, edges, { label, names, pos, title: (twisted ? 'H' : 'G') + k + ' (CFI)' });
    g.cfi = { k, twisted, base, meta, idx };
    return g;
  }
  P.cfiG2 = () => cfi(2, false);
  P.cfiH2 = () => cfi(2, true);
  P.cfiG3 = () => cfi(3, false);
  P.cfiH3 = () => cfi(3, true);

  const PAIRS = {
    'p6': { a: 'P6', b: 'P3uC3', name: 'P6 vs P3 ∪ C3 (slide L3)' },
    'c6': { a: 'C6', b: 'twoC3', name: 'C6 vs 2C3 (grafi regolari)' },
    'c8': { a: 'C8', b: 'twoC4', name: 'C8 vs C4 ∪ C4' },
    'k33': { a: 'K33', b: 'prism', name: 'K3,3 vs Prisma (3-regolari)' },
    'dec': { a: 'decalin', b: 'bicyclopentyl', name: 'Decalina vs Biciclopentile' },
    'cfi2': { a: 'cfiG2', b: 'cfiH2', name: 'CFI G₂ vs H₂ (k = 2)' },
    'srg': { a: 'rook', b: 'shrikhande', name: 'Rook 4×4 vs Shrikhande (SRG)' }
  };

  const api = { mk, circlePos, adjList, adjMatrix, hasEdge, clone, distances, path, cycle, complete, disjointUnion, cfi, PRESETS: P, PAIRS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Graphs = api;
})(typeof window !== 'undefined' ? window : globalThis);
