/* qm.js: algebra lineare complessa e meccanica quantistica in dimensione finita.
   Nessuna dipendenza. Un numero complesso è una coppia [re, im];
   un ket è un array di complessi; una matrice è un array di righe. */
(function (root) {
  'use strict';
  const EPS = 1e-12;

  /* ---------- numeri complessi ---------- */
  const c = (re, im = 0) => [re, im];
  const C = z => (typeof z === 'number' ? [z, 0] : z);
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const conj = a => [a[0], -a[1]];
  const scale = (a, s) => [a[0] * s, a[1] * s];
  const abs2 = a => a[0] * a[0] + a[1] * a[1];
  const abs = a => Math.hypot(a[0], a[1]);
  const arg = a => (abs2(a) < EPS * EPS ? 0 : Math.atan2(a[1], a[0]));
  const cis = t => [Math.cos(t), Math.sin(t)];           // e^{it}
  const polar = (r, t) => [r * Math.cos(t), r * Math.sin(t)];

  /* ---------- vettori ---------- */
  const vec = (...xs) => xs.map(C);
  const inner = (u, v) => u.reduce((s, a, i) => add(s, mul(conj(a), v[i])), [0, 0]); // <u|v>
  const norm = v => Math.sqrt(v.reduce((s, a) => s + abs2(a), 0));
  const vscale = (v, z) => v.map(a => mul(a, C(z)));
  const vadd = (u, v) => u.map((a, i) => add(a, v[i]));
  const normalize = v => { const n = norm(v); return n < EPS ? v.slice() : vscale(v, 1 / n); };
  const probs = v => v.map(abs2);

  /* ---------- matrici ---------- */
  const mat = rows => rows.map(r => r.map(C));
  const zeros = (n, m = n) => Array.from({ length: n }, () => Array.from({ length: m }, () => [0, 0]));
  const eye = n => zeros(n).map((r, i) => r.map((z, j) => (i === j ? [1, 0] : z)));
  const diag = xs => zeros(xs.length).map((r, i) => r.map((z, j) => (i === j ? C(xs[i]) : z)));
  const mv = (A, v) => A.map(r => r.reduce((s, a, j) => (a[0] || a[1]) ? add(s, mul(a, v[j])) : s, [0, 0]));
  function mm(A, B, ...rest) {
    const n = A.length, k = B.length, m = B[0].length, R = zeros(n, m);
    for (let i = 0; i < n; i++) for (let l = 0; l < k; l++) {
      const a = A[i][l]; if (!a[0] && !a[1]) continue;
      for (let j = 0; j < m; j++) R[i][j] = add(R[i][j], mul(a, B[l][j]));
    }
    return rest.length ? mm(R, ...rest) : R;
  }
  const dag = A => A[0].map((_, j) => A.map(r => conj(r[j])));
  const transpose = A => A[0].map((_, j) => A.map(r => r[j].slice()));
  const mconj = A => A.map(r => r.map(conj));
  const madd = (...Ms) => Ms[0].map((r, i) => r.map((_, j) => Ms.reduce((s, M) => add(s, M[i][j]), [0, 0])));
  const mscale = (A, z) => A.map(r => r.map(a => mul(a, C(z))));
  const msub = (A, B) => madd(A, mscale(B, -1));
  const trace = A => A.reduce((s, r, i) => add(s, r[i]), [0, 0]);
  const outer = (u, v = u) => u.map(a => v.map(b => mul(a, conj(b))));     // |u><v|
  function kron(A, B, ...rest) {
    let R;
    if (!Array.isArray(A[0][0])) R = A.flatMap(a => B.map(b => mul(a, b)));   // vettori
    else {
      const p = B.length, q = B[0].length; R = zeros(A.length * p, A[0].length * q);
      A.forEach((r, i) => r.forEach((a, j) => B.forEach((s, k) => s.forEach((b, l) => { R[i * p + k][j * q + l] = mul(a, b); }))));
    }
    return rest.length ? kron(R, ...rest) : R;
  }
  const comm = (A, B) => msub(mm(A, B), mm(B, A));
  const maxDiff = (A, B) => Math.max(...A.flatMap((r, i) => r.map((a, j) => abs(sub(a, B[i][j])))));

  /* Autovalori e autovettori di una matrice hermitiana (Jacobi complesso).
     Ritorna {vals, vecs}: vals decrescenti, vecs[k] = autovettore k. */
  function eigH(H) {
    const n = H.length; let A = H.map(r => r.map(z => z.slice())); let V = eye(n);
    for (let sweep = 0; sweep < 100; sweep++) {
      let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += abs2(A[i][j]);
      if (off < 1e-26) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        const apq = A[p][q], r = abs(apq); if (r < 1e-15) continue;
        const ph = arg(apq), th = 0.5 * Math.atan2(2 * r, A[p][p][0] - A[q][q][0]);
        const cs = Math.cos(th), sn = Math.sin(th), e = cis(ph), ec = cis(-ph);
        // colonne: |p'> = c|p> + s e^{-iφ}|q>,  |q'> = -s e^{iφ}|p> + c|q>
        for (let k = 0; k < n; k++) {
          const x = A[k][p], y = A[k][q];
          A[k][p] = add(scale(x, cs), mul(scale(ec, sn), y)); A[k][q] = add(mul(scale(e, -sn), x), scale(y, cs));
          const u = V[k][p], w = V[k][q];
          V[k][p] = add(scale(u, cs), mul(scale(ec, sn), w)); V[k][q] = add(mul(scale(e, -sn), u), scale(w, cs));
        }
        for (let k = 0; k < n; k++) {
          const x = A[p][k], y = A[q][k];
          A[p][k] = add(scale(x, cs), mul(scale(e, sn), y)); A[q][k] = add(mul(scale(ec, -sn), x), scale(y, cs));
        }
      }
    }
    const idx = [...Array(n).keys()].sort((a, b) => A[b][b][0] - A[a][a][0]);
    return { vals: idx.map(i => A[i][i][0]), vecs: idx.map(i => V.map(r => r[i])) };
  }
  const funcH = (H, f) => { const { vals, vecs } = eigH(H); return vals.map((l, k) => mscale(outer(vecs[k]), f(l))).reduce((a, b) => madd(a, b)); };
  const sqrtH = H => funcH(H, l => Math.sqrt(Math.max(0, l)));
  const expiH = (H, t = 1) => funcH(H, l => cis(l * t));                     // e^{iHt}

  /* Autovalori (reali) di una matrice generica diagonalizzabile con autovalori reali >= 0: solo per la concorrenza */

  /* ---------- sistemi composti ---------- */
  const split = (i, dims) => { const r = []; for (let k = dims.length - 1; k >= 0; k--) { r[k] = i % dims[k]; i = Math.floor(i / dims[k]); } return r; };
  const join = (d, dims) => d.reduce((s, x, k) => s * dims[k] + x, 0);
  function partialTrace(rho, dims, keep) {                                      // keep: indici dei sottosistemi tenuti
    const kd = keep.map(k => dims[k]), out = [...Array(dims.length).keys()].filter(k => !keep.includes(k));
    const n = kd.reduce((a, b) => a * b, 1), R = zeros(n), N = rho.length;
    for (let i = 0; i < N; i++) { const a = split(i, dims);
      for (let j = 0; j < N; j++) { const b = split(j, dims);
        if (out.every(k => a[k] === b[k])) { const p = join(keep.map(k => a[k]), kd), q = join(keep.map(k => b[k]), kd); R[p][q] = add(R[p][q], rho[i][j]); } } }
    return R;
  }
  function partialTranspose(rho, dims, sys) {
    const N = rho.length, R = zeros(N);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const a = split(i, dims), b = split(j, dims); [a[sys], b[sys]] = [b[sys], a[sys]];
      R[join(a, dims)][join(b, dims)] = rho[i][j].slice();
    }
    return R;
  }

  /* ---------- stati e porte notevoli ---------- */
  const s2 = Math.SQRT1_2;
  const K0 = vec(1, 0), K1 = vec(0, 1), KP = vec(s2, s2), KM = vec(s2, -s2), KR = [[s2, 0], [0, s2]], KL = [[s2, 0], [0, -s2]];
  const I = eye(2), X = mat([[0, 1], [1, 0]]), Y = [[[0, 0], [0, -1]], [[0, 1], [0, 0]]], Z = mat([[1, 0], [0, -1]]);
  const H = mat([[s2, s2], [s2, -s2]]), S = [[[1, 0], [0, 0]], [[0, 0], [0, 1]]], T = [[[1, 0], [0, 0]], [[0, 0], cis(Math.PI / 4)]];
  const P = f => [[[1, 0], [0, 0]], [[0, 0], cis(f)]];
  const nsig = n => madd(mscale(X, n[0]), mscale(Y, n[1]), mscale(Z, n[2]));    // n·σ
  const Rn = (n, t) => madd(mscale(I, Math.cos(t / 2)), mscale(nsig(n), [0, -Math.sin(t / 2)])); // e^{-iθ n·σ/2}
  const Rx = t => Rn([1, 0, 0], t), Ry = t => Rn([0, 1, 0], t), Rz = t => Rn([0, 0, 1], t);
  const CNOT = mat([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1], [0, 0, 1, 0]]);
  const CZ = mat([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, -1]]);
  const SWAP = mat([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1]]);
  const bell = { phiP: vec(s2, 0, 0, s2), phiM: vec(s2, 0, 0, -s2), psiP: vec(0, s2, s2, 0), psiM: vec(0, s2, -s2, 0) };
  const ketBloch = (th, ph) => [[Math.cos(th / 2), 0], polar(Math.sin(th / 2), ph)];
  const rhoFromBloch = r => mscale(madd(I, nsig(r)), 0.5);
  const isKet = a => !Array.isArray(a[0][0]);
  const toRho = a => (isKet(a) ? outer(a) : a);
  const blochOf = a => { const r = toRho(a); return [2 * r[0][1][0], -2 * r[0][1][1], r[0][0][0] - r[1][1][0]]; };
  /* Applica una porta k-qubit ai qubit `qs` (0 = il più a sinistra nel ket) di uno stato di n qubit */
  function applyGate(U, v, qs, n) {
    const k = qs.length, D = 1 << k, out = v.map(z => z.slice()), bit = q => n - 1 - q;
    const mask = qs.reduce((m, q) => m | (1 << bit(q)), 0);
    for (let i = 0; i < v.length; i++) if (!(i & mask)) {
      const idx = Array.from({ length: D }, (_, a) => qs.reduce((x, q, j) => x | (((a >> (k - 1 - j)) & 1) << bit(q)), i));
      for (let a = 0; a < D; a++) out[idx[a]] = idx.reduce((s, ib, b) => { const u = U[a][b]; return (u[0] || u[1]) ? add(s, mul(u, v[ib])) : s; }, [0, 0]);
    }
    return out;
  }

  /* ---------- misure, entropie, distanze ---------- */
  const expect = (A, st) => (isKet(st) ? inner(st, mv(A, st)) : trace(mm(A, st)))[0];
  const variance = (A, st) => expect(mm(A, A), st) - expect(A, st) ** 2;
  const xlog = p => (p > EPS ? -p * Math.log2(p) : 0);
  const shannon = ps => ps.reduce((s, p) => s + xlog(p), 0);
  const h2 = p => xlog(p) + xlog(1 - p);
  const entropy = rho => shannon(eigH(rho).vals);
  const purity = rho => trace(mm(rho, rho))[0];
  const mutualInfo = J => shannon(J.map(r => r.reduce((a, b) => a + b, 0))) + shannon(J[0].map((_, j) => J.reduce((a, r) => a + r[j], 0))) - shannon(J.flat());
  const fidelity = (a, b) => {                                                    // convenzione F = (Tr √(√a b √a))², F(ψ,ρ)=<ψ|ρ|ψ>
    if (isKet(a)) return expect(toRho(a), toRho(b)); if (isKet(b)) return expect(toRho(b), a);
    const s = sqrtH(a); return eigH(mm(s, b, s)).vals.reduce((x, l) => x + Math.sqrt(Math.max(0, l)), 0) ** 2;
  };
  const concurrence = rho => {                                                    // Wootters, 2 qubit
    const r = toRho(rho), yy = kron(Y, Y), rt = mm(yy, mconj(r), yy), s = sqrtH(r);
    const l = eigH(mm(s, rt, s)).vals.map(x => Math.sqrt(Math.max(0, x))); return Math.max(0, l[0] - l[1] - l[2] - l[3]);
  };
  const eof = rho => { const k = concurrence(rho); return h2((1 + Math.sqrt(Math.max(0, 1 - k * k))) / 2); };

  /* ---------- casualità riproducibile ---------- */
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const sample = (ps, rand = Math.random) => { let r = rand() * ps.reduce((a, b) => a + b, 0); for (let i = 0; i < ps.length; i++) { r -= ps[i]; if (r < 0) return i; } return ps.length - 1; };

  /* ---------- scrittura in TeX ---------- */
  const NICE = [[0, '0'], [1, '1'], [1 / 2, '\\tfrac12'], [1 / 4, '\\tfrac14'], [3 / 4, '\\tfrac34'], [s2, '\\tfrac{1}{\\sqrt2}'], [Math.sqrt(3) / 2, '\\tfrac{\\sqrt3}{2}'], [1 / Math.sqrt(8), '\\tfrac{1}{2\\sqrt2}'], [1 / 3, '\\tfrac13'], [2 / 3, '\\tfrac23'], [1 / 8, '\\tfrac18']];
  const it = s => s.replace('.', '{,}');                                           // virgola decimale italiana
  const num = (x, d = 2) => { const a = Math.abs(x), n = NICE.find(q => Math.abs(q[0] - a) < 5e-7); return (x < -5e-7 && (n || +a.toFixed(d)) ? '-' : '') + (n ? n[1] : Math.abs(a - Math.round(a)) < 5e-7 ? String(Math.round(a)) : it(a.toFixed(d))); };
  function fmtC(z, d = 2) {
    z = C(z); const [a, b] = z, nil = x => Math.abs(x) < 0.5 * 10 ** -d, za = Math.abs(a) < 5e-7 || (nil(a) && !nil(b)), zb = Math.abs(b) < 5e-7 || (nil(b) && !nil(a));
    if (zb) return num(a, d); const ib = Math.abs(Math.abs(b) - 1) < 5e-7 ? (b < 0 ? '-i' : 'i') : num(b, d) + 'i';
    if (za) return ib; return num(a, d) + (b < 0 ? '' : '+') + ib;
  }
  const basis = n => Array.from({ length: 1 << n }, (_, i) => i.toString(2).padStart(n, '0'));
  function fmtKet(v, labels, d = 2) {
    labels = labels || basis(Math.round(Math.log2(v.length))); const t = [];
    v.forEach((z, i) => { if (abs(z) < 5e-4) return; let s = fmtC(z, d); if (s === '1') s = ''; else if (s === '-1') s = '-'; else if (Math.abs(z[0]) > 5e-7 && Math.abs(z[1]) > 5e-7) s = '(' + s + ')';
      t.push((t.length && !s.startsWith('-') ? '+' : '') + s + '|' + labels[i] + '\\rangle'); });
    return t.join('') || '0';
  }
  const fmtMat = (A, d = 2) => { const R = A.map(r => r.map(z => fmtC(z, d)).join('&')); return '\\begin{pmatrix}' + R.join(R.some(t => t.includes('frac')) ? '\\\\[5pt]' : '\\\\') + '\\end{pmatrix}'; };

  const QM = { c, C, add, sub, mul, conj, scale, abs, abs2, arg, cis, polar, vec, inner, norm, vscale, vadd, normalize, probs,
    mat, zeros, eye, diag, mv, mm, dag, transpose, mconj, madd, msub, mscale, trace, outer, kron, comm, maxDiff, eigH, funcH, sqrtH, expiH,
    split, join, partialTrace, partialTranspose, K0, K1, KP, KM, KR, KL, I, X, Y, Z, H, S, T, P, nsig, Rn, Rx, Ry, Rz, CNOT, CZ, SWAP, bell,
    ketBloch, rhoFromBloch, isKet, toRho, blochOf, applyGate, expect, variance, shannon, h2, entropy, purity, mutualInfo, fidelity, concurrence, eof,
    rng, sample, num, fmtC, fmtKet, fmtMat, basis, it };
  root.QM = QM; if (typeof module !== 'undefined') module.exports = QM;
})(typeof window !== 'undefined' ? window : globalThis);
