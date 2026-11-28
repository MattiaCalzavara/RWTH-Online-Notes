/* =========================================================================
   pairwl.js — 2-WL (ordinary) and folklore 2-WL on ordered pairs, keeping
   human-readable signatures. Colours are named like the notes:
   round 0: D (u=v), E (edge), N (non-edge); round t: a_t, b_t, c_t, ...
   One shared dictionary for all graphs, ids by first appearance
   (graph 0 row by row, then graph 1).
   ========================================================================= */
(function (root) {
  'use strict';
  const G = (typeof module !== 'undefined' && module.exports) ? require('./graphs.js') : root.Graphs;
  const SUB = '₀₁₂₃₄₅₆₇₈₉';
  const sub = t => String(t).split('').map(d => SUB[+d]).join('');
  const LET = 'abcdefghijklmnopqrstuvwxyz';
  const letter = i => (i < 26 ? LET[i] : LET[i % 26] + Math.floor(i / 26));

  function runPairs(graphs, variant, maxRounds = 10) {
    const info = graphs.map(g => ({ g, n: g.n, A: G.adjMatrix(g) }));
    const rounds = [];
    let counter = 0;
    const uniform = graphs.every(g => g.label.every(l => l === graphs[0].label[0]));
    // ---- round 0: atomic types
    const d0 = new Map(), names0 = new Map(), sig0 = new Map();
    const col0 = info.map(({ g, n, A }) => {
      const out = new Int32Array(n * n);
      for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) {
        const t = u === v ? 'D' : (A[u * n + v] ? 'E' : 'N');
        const key = uniform ? t : t + '|' + g.label[u] + '|' + g.label[v];
        if (!d0.has(key)) { d0.set(key, counter); names0.set(counter, uniform ? t : t + '(' + g.label[u] + ',' + g.label[v] + ')'); sig0.set(counter, { atp: t }); counter++; }
        out[u * n + v] = d0.get(key);
      }
      return out;
    });
    push(col0, names0, sig0);
    for (let r = 0; r < maxRounds; r++) {
      const prev = rounds[r].colors, dict = new Map(), names = new Map(), sigs = new Map();
      let local = 0;
      const next = info.map(({ n }, gi) => {
        const c = prev[gi], out = new Int32Array(n * n);
        for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) {
          const old = c[u * n + v];
          let key, sig;
          if (variant === 'fwl') {
            const J = []; for (let w = 0; w < n; w++) J.push([c[w * n + v], c[u * n + w]]);
            J.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
            key = old + '#' + J.map(p => p[0] + '.' + p[1]).join(',');
            sig = { old, J };
          } else {
            const M1 = [], M2 = [];
            for (let w = 0; w < n; w++) { M1.push(c[w * n + v]); M2.push(c[u * n + w]); }
            M1.sort((a, b) => a - b); M2.sort((a, b) => a - b);
            key = old + '#' + M1.join(',') + '#' + M2.join(',');
            sig = { old, M1, M2 };
          }
          if (!dict.has(key)) { dict.set(key, counter); names.set(counter, letter(local++) + sub(r + 1)); sigs.set(counter, sig); counter++; }
          out[u * n + v] = dict.get(key);
        }
        return out;
      });
      push(next, names, sigs);
      if (rounds[r + 1].nColors === rounds[r].nColors) break;
    }
    function push(colors, names, sigs) {
      const hist = colors.map(arr => { const h = new Map(); arr.forEach(x => h.set(x, (h.get(x) || 0) + 1)); return h; });
      const differ = hist.length > 1 && (hist[0].size !== hist[1].size || Array.from(hist[0]).some(([k, v]) => hist[1].get(k) !== v));
      const s = new Set(); colors.forEach(a => a.forEach(x => s.add(x)));
      rounds.push({ colors, names, sigs, hist, differ, nColors: s.size });
    }
    const allNames = new Map(); rounds.forEach(r => r.names.forEach((v, k) => allNames.set(k, v)));
    const distinguishedAt = rounds.findIndex(r => r.differ);
    return { rounds, name: id => allNames.get(id), distinguishedAt, variant };
  }

  const api = { runPairs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PairWL = api;
})(typeof window !== 'undefined' ? window : globalThis);
