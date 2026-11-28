/* =========================================================================
   wl.js — Weisfeiler–Leman engines (1-WL and tuple variants)
   Every engine runs JOINTLY on a list of graphs with ONE shared dictionary,
   exactly as in the course ("collect signatures jointly, equal signatures
   get equal colors"). Color ids are assigned in order of first appearance
   (graph 0 first, then graph 1, ...).
   ========================================================================= */
(function (root) {
  'use strict';
  const G = (typeof module !== 'undefined' && module.exports) ? require('./graphs.js') : root.Graphs;

  /* ---------- color naming: A..Z, then A1.. ---------- */
  function colorName(i) {
    const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (i < 26) return L[i];
    return L[i % 26] + Math.floor(i / 26);
  }

  function histOf(arr) {
    const h = new Map();
    for (const c of arr) h.set(c, (h.get(c) || 0) + 1);
    return h;
  }
  function histEqual(a, b) {
    if (a.size !== b.size) return false;
    for (const [k, v] of a) if (b.get(k) !== v) return false;
    return true;
  }

  /* =====================================================================
     1-WL (colour refinement)
     returns { rounds:[{ colors:[Int32Array per graph], sigs:[{id,old,nb}], hist:[Map], differ, nColors, newIds:[start,end) }],
               distinguishedAt, stableAt }
     colors use a GLOBAL counter across rounds (like slides: A | B,C | D,E,F,G)
     ===================================================================== */
  function run1WL(graphs, maxRounds = 30) {
    const adj = graphs.map(G.adjList);
    let counter = 0;
    const rounds = [];
    // round 0: labels
    const dict0 = new Map(); const sigs0 = [];
    const col0 = graphs.map(g => Int32Array.from(g.label.map(l => {
      const key = 'L:' + l;
      if (!dict0.has(key)) { dict0.set(key, counter); sigs0.push({ id: counter, label: l }); counter++; }
      return dict0.get(key);
    })));
    const pushRound = (colors, sigs) => {
      const hist = colors.map(histOf);
      const differ = hist.length > 1 && hist.slice(1).some(h => !histEqual(h, hist[0]));
      const nColors = new Set(colors.flatMap(c => Array.from(c))).size;
      rounds.push({ colors, sigs, hist, differ, nColors });
    };
    pushRound(col0, sigs0);
    let distinguishedAt = rounds[0].differ ? 0 : -1, stableAt = -1;
    for (let t = 0; t < maxRounds; t++) {
      const prev = rounds[t].colors;
      const dict = new Map(); const sigs = [];
      const next = graphs.map((g, gi) => {
        const out = new Int32Array(g.n);
        for (let v = 0; v < g.n; v++) {
          const nb = adj[gi][v].map(u => prev[gi][u]).sort((a, b) => a - b);
          const key = prev[gi][v] + '|' + nb.join(',');
          if (!dict.has(key)) { dict.set(key, counter); sigs.push({ id: counter, old: prev[gi][v], nb }); counter++; }
          out[v] = dict.get(key);
        }
        return out;
      });
      pushRound(next, sigs);
      if (distinguishedAt < 0 && rounds[t + 1].differ) distinguishedAt = t + 1;
      if (rounds[t + 1].nColors === rounds[t].nColors) { stableAt = t; break; }
    }
    return { rounds, distinguishedAt, stableAt, kind: '1wl' };
  }

  /* =====================================================================
     Tuple engines.  variant ∈ { 'kwl', 'fwl', 'dwl', 'lwl', 'lwlp' }
       kwl  : ordinary k-WL          M_j = {{ c(φ_j(v,w)) : w ∈ V }}
       fwl  : folklore k-WL          J   = {{ (c(φ_1(v,w)),…,c(φ_k(v,w))) : w ∈ V }}
       dwl  : δ-k-WL                 M_j = {{ (c(φ_j(v,w)), loc/glob) : w ∈ V }}
       lwl  : δ-k-LWL                M_j = {{ c(φ_j(v,w)) : w ∈ N(v_j) }}
       lwlp : δ-k-LWL+               M_j = {{ (c(φ_j(v,w)), #_j(v, c(φ_j(v,w)))) : w ∈ N(v_j) }}
     Tuples are encoded as integers in base n, coordinate 0 most significant.
     ===================================================================== */
  function atomicType(g, A, coords) {
    const k = coords.length, n = g.n; let s = '';
    for (let i = 0; i < k; i++) s += g.label[coords[i]] + ';';
    for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
      const a = coords[i], b = coords[j];
      s += (a === b ? 'q' : (A[a * n + b] ? 'e' : 'n'));
    }
    return s;
  }
  function decode(t, n, k) {
    const c = new Array(k);
    for (let i = k - 1; i >= 0; i--) { c[i] = t % n; t = Math.floor(t / n); }
    return c;
  }

  function runTupleWL(graphs, k, variant, maxRounds = 30, opts = {}) {
    const info = graphs.map(g => {
      const n = g.n, N = Math.pow(n, k);
      const A = G.adjMatrix(g), adj = G.adjList(g);
      const pw = Array.from({ length: k }, (_, j) => Math.pow(n, k - 1 - j));
      return { g, n, N, A, adj, pw };
    });
    const total = info.reduce((s, x) => s + x.N, 0);
    if (total > (opts.maxTuples || 70000)) throw new Error('Troppe tuple (' + total + '): riduci k o la taglia del grafo.');
    let counter = 0;
    const rounds = [];
    const pushRound = (colors, dictSize) => {
      const hist = colors.map(histOf);
      const differ = hist.length > 1 && hist.slice(1).some(h => !histEqual(h, hist[0]));
      const s = new Set(); colors.forEach(c => c.forEach(x => s.add(x)));
      rounds.push({ colors, hist, differ, nColors: s.size });
    };
    // round 0: atomic types
    const d0 = new Map();
    const atp = [];
    const col0 = info.map(({ g, n, N, A }) => {
      const out = new Int32Array(N);
      for (let t = 0; t < N; t++) {
        const key = atomicType(g, A, decode(t, n, k));
        if (!d0.has(key)) { d0.set(key, counter); atp.push({ id: counter, key }); counter++; }
        out[t] = d0.get(key);
      }
      return out;
    });
    pushRound(col0);
    rounds[0].atp = atp;
    let distinguishedAt = rounds[0].differ ? 0 : -1, stableAt = -1;
    for (let r = 0; r < maxRounds; r++) {
      const prev = rounds[r].colors;
      const dict = new Map();
      const next = info.map(({ n, N, A, adj, pw }, gi) => {
        const c = prev[gi]; const out = new Int32Array(N);
        for (let t = 0; t < N; t++) {
          const v = decode(t, n, k);
          let key = c[t] + '#';
          if (variant === 'fwl') {
            const ent = new Array(n);
            for (let w = 0; w < n; w++) {
              let e = '';
              for (let j = 0; j < k; j++) e += c[t + (w - v[j]) * pw[j]] + '.';
              ent[w] = e;
            }
            ent.sort(); key += ent.join(',');
          } else {
            for (let j = 0; j < k; j++) {
              const base = t - v[j] * pw[j];
              let ent;
              if (variant === 'kwl') {
                ent = new Array(n);
                for (let w = 0; w < n; w++) ent[w] = c[base + w * pw[j]];
                ent.sort((a, b) => a - b);
              } else if (variant === 'dwl') {
                ent = new Array(n);
                for (let w = 0; w < n; w++) ent[w] = c[base + w * pw[j]] + (A[v[j] * n + w] ? 'L' : 'G');
                ent.sort();
              } else if (variant === 'lwl') {
                ent = adj[v[j]].map(w => c[base + w * pw[j]]).sort((a, b) => a - b);
              } else if (variant === 'lwlp') {
                const cnt = new Map();
                for (let w = 0; w < n; w++) { const x = c[base + w * pw[j]]; cnt.set(x, (cnt.get(x) || 0) + 1); }
                ent = adj[v[j]].map(w => { const x = c[base + w * pw[j]]; return x + 'x' + cnt.get(x); }).sort();
              }
              key += j + ':' + ent.join(',') + '/';
            }
          }
          if (!dict.has(key)) { dict.set(key, counter); counter++; }
          out[t] = dict.get(key);
        }
        return out;
      });
      pushRound(next);
      if (distinguishedAt < 0 && rounds[r + 1].differ) distinguishedAt = r + 1;
      if (rounds[r + 1].nColors === rounds[r].nColors) { stableAt = r; break; }
    }
    return { rounds, distinguishedAt, stableAt, k, variant, kind: 'tuple' };
  }

  /* ---------- unrolling (computation) tree for 1-WL ---------- */
  function unroll1WL(g, v, depth, maxNodes = 120) {
    const adj = G.adjList(g);
    let count = 0;
    function rec(x, d) {
      count++;
      const node = { v: x, d, children: [] };
      if (d < depth && count < maxNodes) for (const u of adj[x]) node.children.push(rec(u, d + 1));
      return node;
    }
    return rec(v, 0);
  }

  /* ---------- graphlet (3) counting & shortest-path histogram ---------- */
  function graphlet3(g) {
    const adj = G.adjList(g), A = G.adjMatrix(g), n = g.n;
    let p = 0, q = 0;
    for (let v = 0; v < n; v++) for (const u of adj[v]) for (const w of adj[v]) {
      if (w === u) continue;
      if (A[u * n + w]) q++; else p++;
    }
    return { p, q, P3: p / 2, K3: q / 6 };
  }
  function spHistogram(g) {
    const D = G.distances(g); const h = new Map();
    for (let u = 0; u < g.n; u++) for (let v = 0; v < g.n; v++) {
      const key = g.label[u] + '|' + g.label[v] + '|' + (D[u][v] === Infinity ? '∞' : D[u][v]);
      h.set(key, (h.get(key) || 0) + 1);
    }
    return { D, h };
  }
  function dotMaps(a, b) { let s = 0; for (const [k, v] of a) if (b.has(k)) s += v * b.get(k); return s; }

  /* WL subtree feature vector: map "(t,color)" -> count for graph index gi */
  function wlFeature(res, gi, L) {
    const m = new Map();
    for (let t = 0; t <= L && t < res.rounds.length; t++)
      for (const [c, cnt] of res.rounds[t].hist[gi]) m.set(t + ':' + c, cnt);
    return m;
  }

  const api = { colorName, run1WL, runTupleWL, unroll1WL, graphlet3, spHistogram, dotMaps, wlFeature, decode, atomicType, histOf, histEqual };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WL = api;
})(typeof window !== 'undefined' ? window : globalThis);
