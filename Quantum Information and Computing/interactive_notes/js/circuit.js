/* circuit.js: simulatore di circuiti quantistici (vettore di stato esatto, fino a 8 qubit).
   Un circuito è {n, ops:[{g, q:[bersagli], c:[controlli], v:parametro in gradi, col}]}. q0 è la riga in alto e il bit più a sinistra del ket. */
(function (root) {
  'use strict';
  const QM = root.QM || (typeof require !== 'undefined' ? require('./qm.js') : null), rad = d => d * Math.PI / 180;
  const G = {
    H: { m: () => QM.H, d: 'Hadamard: porta $|0\\rangle$ in $|+\\rangle$ e $|1\\rangle$ in $|-\\rangle$' }, X: { m: () => QM.X, d: 'NOT: scambia $|0\\rangle$ e $|1\\rangle$' }, Y: { m: () => QM.Y, d: 'Mezzo giro attorno a y' }, Z: { m: () => QM.Z, d: 'Cambia segno a $|1\\rangle$' },
    S: { m: () => QM.S, d: 'Quarto di giro attorno a z: $|1\\rangle\\to i|1\\rangle$' }, 'S†': { m: () => QM.dag(QM.S), d: 'Inversa di S' }, T: { m: () => QM.T, d: 'Ottavo di giro attorno a z' }, 'T†': { m: () => QM.dag(QM.T), d: 'Inversa di T' },
    Rx: { m: v => QM.Rx(rad(v)), p: 1, d: 'Rotazione attorno a x' }, Ry: { m: v => QM.Ry(rad(v)), p: 1, d: 'Rotazione attorno a y' }, Rz: { m: v => QM.Rz(rad(v)), p: 1, d: 'Rotazione attorno a z' }, P: { m: v => QM.P(rad(v)), p: 1, d: 'Fase: $|1\\rangle\\to e^{i\\varphi}|1\\rangle$' },
    SWAP: { m: () => QM.SWAP, k: 2, d: 'Scambia due qubit' }, M: { meas: 1, d: 'Misura nella base computazionale' }, U: { custom: 1 }
  };
  const ctl = (U, k) => { const D = U.length, N = D << k, R = QM.eye(N); for (let i = 0; i < D; i++) for (let j = 0; j < D; j++) R[N - D + i][N - D + j] = U[i][j]; return R; };
  /* applica una operazione unitaria. op.f = funzione(indice, n) -> indice per permutazioni classiche; op.ph = funzione(indice,n) -> fase per oracoli diagonali */
  function apply(op, v, n) {
    if (op.g === 'M' || op.g === '|') return v;
    if (op.f) { const w = v.map(() => [0, 0]); v.forEach((z, i) => { w[op.f(i, n)] = z; }); return w; } if (op.ph) return v.map((z, i) => QM.mul(z, QM.cis(op.ph(i, n))));
    const c = op.c || [], neg = op.neg || [], U = op.m || G[op.g].m(op.v ?? 0); let w = v; neg.forEach(q => { w = QM.applyGate(QM.X, w, [q], n); }); w = QM.applyGate(c.length ? ctl(U, c.length) : U, w, [...c, ...op.q], n); neg.forEach(q => { w = QM.applyGate(QM.X, w, [q], n); }); return w;
  }
  const zero = n => { const v = Array.from({ length: 1 << n }, () => [0, 0]); v[0] = [1, 0]; return v; };
  const span = op => { const a = [...(op.q || []), ...(op.c || [])]; return [Math.min(...a), Math.max(...a)]; };
  /* assegna le colonne se mancano: ogni porta nella prima colonna libera */
  function layout(n, ops) { const next = Array(n).fill(0); ops.forEach(op => { if (op.g === '|') { const m = Math.max(...next); next.fill(m); op.col = m - 0.5; return; } const [a, b] = span(op); if (op.col == null) op.col = Math.max(...next.slice(a, b + 1)); for (let i = a; i <= b; i++) next[i] = op.col + 1; }); return Math.max(1, ...next); }
  const run = (c, upto = Infinity, init) => { let v = init ? init.map(z => z.slice()) : zero(c.n); [...c.ops].sort((a, b) => a.col - b.col).forEach(o => { if (o.col < upto) v = apply(o, v, c.n); }); return v; };
  const API = { G, run, apply, layout, ctl, zero };
  if (typeof module !== 'undefined') module.exports = API; if (typeof document === 'undefined') return;

  const P = {
    bell: { n: 2, ops: [{ g: 'H', q: [0] }, { g: 'X', q: [1], c: [0] }] },
    ghz: { n: 3, ops: [{ g: 'H', q: [0] }, { g: 'X', q: [1], c: [0] }, { g: 'X', q: [2], c: [1] }] },
    superdense: { n: 2, ops: [{ g: 'H', q: [0] }, { g: 'X', q: [1], c: [0] }, { g: '|' }, { g: 'Z', q: [0] }, { g: '|' }, { g: 'X', q: [1], c: [0] }, { g: 'H', q: [0] }] },
    toffoli: { n: 3, ops: [{ g: 'X', q: [0] }, { g: 'X', q: [1] }, { g: '|' }, { g: 'X', q: [2], c: [0, 1] }] },
    qft3: { n: 3, ops: [{ g: 'X', q: [2] }, { g: '|' }, { g: 'H', q: [0] }, { g: 'P', v: 90, q: [0], c: [1] }, { g: 'P', v: 45, q: [0], c: [2] }, { g: 'H', q: [1] }, { g: 'P', v: 90, q: [1], c: [2] }, { g: 'H', q: [2] }, { g: 'SWAP', q: [0, 2] }] },
    vuoto: { n: 2, ops: [] }
  };
  API.presets = P;

  /* ---------- editor ----------
     Circuit.editor(host, {n, ops, editable, palette:['H','X',..,'CX'], maxN, show:['amps','bloch','ket','probs'], init:ket|'000', inits:true, step:true, labels:['controllo',..], onChange(stato, circuito)})
     Clic su una porta della tavolozza e poi su una casella; CX, CZ, CP e SWAP chiedono anche il secondo qubit. */
  function editor(host, cfg) {
    const o = { editable: false, palette: ['H', 'X', 'Y', 'Z', 'S', 'T', 'Rx', 'Ry', 'Rz', 'CX', 'CZ', 'CP', 'SWAP', 'CCX'], show: ['ket', 'amps', 'bloch'], maxN: 5, step: true, inits: true, sample: true, ...cfg };
    const cir = { n: o.n, ops: o.ops.map(x => ({ ...x })) }; let ncol = layout(cir.n, cir.ops), pos = Infinity, bits = Array(cir.n).fill(0), pick = null, pend = null, sel = null, counts = null, hover = null;
    if (typeof o.init === 'string') bits = [...o.init].map(Number); const { col, text } = Viz;
    const init = () => { if (Array.isArray(o.init)) return o.init; const v = zero(cir.n); v[0] = [0, 0]; v[parseInt(bits.join(''), 2)] = [1, 0]; return v; }, vis = () => Math.max(ncol + (o.editable ? 1 : 0), o.editable ? 7 : 1);
    const top = o.editable ? UI.row(host) : null, wrap = UI.h('div', '', host); wrap.style.overflowX = 'auto'; let CW = 62, RH = 56, L = 74;
    const cv = Viz.canvas(wrap, { touch: 'pan-x pan-y', label: 'Circuito quantistico', h: () => cir.n * RH + 18, draw(ctx, w) {
      const X = c => L + CW * (c + 0.5), Y = q => 9 + RH * (q + 0.5), end = L + CW * vis() + 14, done = pos === Infinity ? ncol : pos;
      for (let q = 0; q < cir.n; q++) { text(ctx, o.labels?.[q] || (Array.isArray(o.init) ? `q${'₀₁₂₃₄₅₆₇'[q]}` : `|${bits[q]}⟩`), L - 14, Y(q), { font: o.labels?.[q] ? 'sans' : 'math', size: o.labels?.[q] ? 14 : 17, align: 'right' }); ctx.strokeStyle = '#777c8a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(L - 6, Y(q)); ctx.lineTo(end, Y(q)); ctx.stroke(); }
      if (pos !== Infinity) { ctx.fillStyle = 'rgba(240,214,78,.10)'; ctx.fillRect(L - 6, 2, CW * done + 6, cir.n * RH + 14); ctx.strokeStyle = col.AB; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L + CW * done, 2); ctx.lineTo(L + CW * done, cir.n * RH + 16); ctx.stroke(); }
      if (hover && pick) { ctx.strokeStyle = col.AB; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.strokeRect(X(hover[0]) - 20, Y(hover[1]) - 20, 40, 40); ctx.setLineDash([]); }
      if (pend) { ctx.fillStyle = col.AB; ctx.beginPath(); ctx.arc(X(pend.col), Y(pend.a[0]), 6, 0, 7); ctx.fill(); if (pend.a[1] != null) { ctx.beginPath(); ctx.arc(X(pend.col), Y(pend.a[1]), 6, 0, 7); ctx.fill(); } }
      cir.ops.forEach(op => { if (op.g === '|') { ctx.strokeStyle = '#4a4d57'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(X(op.col), 4); ctx.lineTo(X(op.col), cir.n * RH + 14); ctx.stroke(); ctx.setLineDash([]); return; } drawOp(ctx, op, X(op.col), Y, op === sel); }); } });
    function drawOp(ctx, op, x, Y, on) { const [a, b] = span(op), ink = on ? col.AB : col.ink; ctx.strokeStyle = ink; ctx.lineWidth = 1.8; if (b > a && !op.box) { ctx.beginPath(); ctx.moveTo(x, Y(a)); ctx.lineTo(x, Y(b)); ctx.stroke(); }
      (op.c || []).forEach(c => { const ng = (op.neg || []).includes(c); ctx.beginPath(); ctx.arc(x, Y(c), 6, 0, 7); ctx.fillStyle = ng ? col.bench : ink; ctx.fill(); ctx.stroke(); });
      if (op.g === 'SWAP') { op.q.forEach(q => { ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x - 7, Y(q) - 7); ctx.lineTo(x + 7, Y(q) + 7); ctx.moveTo(x + 7, Y(q) - 7); ctx.lineTo(x - 7, Y(q) + 7); ctx.stroke(); }); return; }
      if (op.g === 'X' && op.c?.length) { const y = Y(op.q[0]); ctx.fillStyle = col.bench; ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x + 14, y); ctx.moveTo(x, y - 14); ctx.lineTo(x, y + 14); ctx.stroke(); return; }
      const q0 = Math.min(...op.q), q1 = Math.max(...op.q), y0 = Y(q0) - 19, y1 = Y(q1) + 19, bw = op.w || 42; ctx.fillStyle = on ? '#3b381f' : '#2f3138'; ctx.beginPath(); ctx.roundRect(x - bw / 2, y0, bw, y1 - y0, 3); ctx.fill(); ctx.stroke();
      if (op.g === 'M') { ctx.beginPath(); ctx.arc(x, y0 + 26, 11, Math.PI, 0); ctx.moveTo(x, y0 + 26); ctx.lineTo(x + 9, y0 + 11); ctx.stroke(); return; } const par = G[op.g]?.p && !op.t; text(ctx, op.t || op.g, x, (y0 + y1) / 2 - (par ? 6 : 0), { size: 16, weight: 640, color: ink }); if (par) text(ctx, `${Math.round((op.v || 0) * 10) / 10}°`.replace('.', ','), x, (y0 + y1) / 2 + 10, { size: 11.5, color: col.ink2 }); }
    const at = (x, y) => { const c = Math.floor((x - L) / CW), q = Math.floor((y - 9) / RH); return c >= 0 && c < vis() && q >= 0 && q < cir.n ? [c, q] : null; }, busy = (c, a, b, me) => cir.ops.some(p => p !== me && p.g !== '|' && p.col === c && span(p)[0] <= b && span(p)[1] >= a);
    const need = { CX: 2, CZ: 2, CP: 2, SWAP: 2, CCX: 3 }, NM = { CX: 'CNOT', CCX: 'Toffoli', CP: 'C-fase' };
    const msg = UI.text(host), ctlRow = UI.row(host); let slider, insp = UI.h('div', '', host);
    cv.pointer((k, x, y, e) => { const p = at(x, y); if (k === 'hover') { hover = p; const op = p && cir.ops.find(t => t.g !== '|' && t.col === p[0] && span(t)[0] <= p[1] && span(t)[1] >= p[1]); cv.el.style.cursor = o.editable && (pick || op) ? 'pointer' : x < L && o.inits ? 'pointer' : 'default'; if (op && !pick) Q.tip.show(UI.math(op.d || (op.c?.length ? `${op.g === 'X' ? 'NOT' : op.g} controllata: agisce solo se ${op.c.length > 1 ? 'tutti i controlli valgono' : 'il controllo vale'} 1` : G[op.g]?.d || op.t || op.g)), e.clientX, e.clientY); else Q.tip.hide(); if (pick) cv.redraw(); return; }
      if (k === 'leave') { hover = null; Q.tip.hide(); return cv.redraw(); } if (k !== 'down') return;
      if (x < L && o.inits && !Array.isArray(o.init)) { const q = Math.floor((y - 9) / RH); if (q >= 0 && q < cir.n) { bits[q] ^= 1; changed(); } return; } if (!o.editable || !p) return; const [c, q] = p;
      if (pick) { if (need[pick]) { if (!pend || pend.col !== c) pend = { col: c, a: [q] }; else if (!pend.a.includes(q)) pend.a.push(q); if (pend.a.length < need[pick]) { msg.set(pick === 'CCX' && pend.a.length === 1 ? 'Ora il secondo controllo, nella stessa colonna.' : pick === 'SWAP' ? 'Ora il secondo qubit da scambiare, nella stessa colonna.' : 'Ora il qubit bersaglio, nella stessa colonna.'); return cv.redraw(); } const A = pend.a; pend = null; const op = { CX: { g: 'X', c: [A[0]], q: [A[1]] }, CZ: { g: 'Z', c: [A[0]], q: [A[1]] }, CP: { g: 'P', v: 90, c: [A[0]], q: [A[1]] }, SWAP: { g: 'SWAP', q: [A[0], A[1]].sort() }, CCX: { g: 'X', c: [A[0], A[1]], q: [A[2]] } }[pick]; op.col = c; const [a, b] = span(op); if (busy(c, a, b)) return msg.set('Qui c’è già una porta. Scegli un’altra colonna.'), cv.redraw(); cir.ops.push(op); sel = op; } else { if (busy(c, q, q)) return msg.set('Casella occupata: scegli un’altra colonna.'); const op = { g: pick, q: [q], col: c, ...(G[pick].p ? { v: 90 } : {}) }; cir.ops.push(op); sel = op; } changed(); return inspect(); }
      sel = cir.ops.find(t => t.g !== '|' && t.col === c && span(t)[0] <= q && span(t)[1] >= q) || null; inspect(); cv.redraw(); });
    if (top) { const bs = o.palette.map(g => { const b = UI.button(top, NM[g] || g, () => { pick = pick === g ? null : g; pend = null; bs.forEach((t, i) => t.classList.toggle('go', o.palette[i] === pick)); msg.set(pick ? (need[pick] ? (pick === 'SWAP' ? 'Clicca il primo qubit da scambiare.' : 'Clicca la casella del controllo, poi quella del bersaglio nella stessa colonna.') : 'Clicca una casella del circuito.') : ''); cv.redraw(); }); b.style.padding = '.5rem .65rem'; return b; });
      if (o.maxN > 1) { UI.button(top, '+ qubit', () => { if (cir.n >= o.maxN) return msg.set(`Al massimo ${o.maxN} qubit.`); cir.n++; bits.push(0); rebuild(); }); UI.button(top, '− qubit', () => { if (cir.n < 2) return; cir.n--; bits.pop(); cir.ops = cir.ops.filter(p => p.g === '|' || span(p)[1] < cir.n); sel = null; rebuild(); }); } UI.button(top, 'Svuota', () => { cir.ops = []; sel = null; changed(); inspect(); }); }
    function inspect() { insp.textContent = ''; if (!sel || !o.editable) return; const r = UI.row(insp); if (G[sel.g].p) UI.slider(r, { label: `Angolo di ${sel.g}`, min: -360, max: 360, step: 5, value: sel.v, unit: '°', onInput: v => { sel.v = v; changed(); } }); UI.button(r, 'Togli la porta', () => { cir.ops = cir.ops.filter(p => p !== sel); sel = null; changed(); inspect(); }); }
    const out = UI.h('div', '', host); let A, B = [], K, H, Hb;
    function build() { out.textContent = ''; ctlRow.textContent = ''; A = H = K = null; B = []; if (o.step) slider = UI.slider(ctlRow, { label: 'Fin dove eseguire il circuito', min: 0, max: Math.max(1, ncol), step: 1, value: pos === Infinity ? ncol : pos, fmt: v => (v >= ncol ? 'tutto' : v === 0 ? 'ingresso' : `${v} di ${ncol}`), onInput: v => { pos = v >= ncol ? Infinity : v; counts = null; show(); } });
      if (o.sample) UI.button(ctlRow, 'Misura 100 volte', () => { counts = counts || Array(1 << cir.n).fill(0); const p = QM.probs(state()); for (let i = 0; i < 100; i++) counts[QM.sample(p)]++; show(); });
      if (o.show.includes('ket')) { K = UI.readout(out, 'Stato'); K.el.style.margin = '.4rem 0 .8rem'; K.el.style.overflowX = 'auto'; } if (o.show.includes('amps')) A = Viz.amps(UI.h('div', '', out), { labels: QM.basis(cir.n) }); Hb = UI.h('div', '', out);
      if (o.show.includes('bloch')) { UI.h('p', 'note', out, 'Ogni qubit preso da solo. Una freccia più corta del raggio vuol dire che quel qubit è entangled con gli altri.'); const r = UI.h('div', 'cols', out); r.style.gridTemplateColumns = `repeat(auto-fit,minmax(${cir.n > 3 ? 8 : 10}rem,1fr))`; for (let q = 0; q < cir.n; q++) { const c = UI.h('div', '', r); B.push(Viz.bloch(c, { size: cir.n > 3 ? 170 : 215, label: `Qubit ${q}` })); UI.h('p', 'note', c, o.labels?.[q] ? Q.mathHTML(String(o.labels[q])) : `qubit ${q}`).style.textAlign = 'center'; } } }
    const state = () => run(cir, pos, init());
    function show() { const v = state(); cv.redraw(); if (K) K.set(v.filter(z => QM.abs(z) > 5e-4).length > 8 ? `$\\text{${v.filter(z => QM.abs(z) > 5e-4).length} termini: guarda i dischi qui sotto}$` : `$${QM.fmtKet(v)}$`); A && A.set(v); if (B.length) { const rho = QM.outer(v); B.forEach((b, q) => b.set(QM.partialTrace(rho, Array(cir.n).fill(2), [q]))); }
      if (counts && !H) H = Viz.bars(Hb, { labels: QM.basis(cir.n), h: 160, fmt: (f, i, k) => String(k) }); if (H && !counts) { Hb.textContent = ''; H = null; } if (H) { const P2 = QM.probs(v); H.max = Math.max(0.25, ...P2) * 1.15; H.set(P2, counts); } o.onChange && o.onChange(v, cir, api); }
    function changed() { const old = ncol; ncol = Math.max(1, ...cir.ops.map(p => Math.ceil(p.col) + 1)); counts = null; if (old !== ncol || !slider) { pos = Infinity; build(); size(); } show(); }
    function size() { cv.el.style.minWidth = L + CW * vis() + 24 + 'px'; } function rebuild() { ncol = Math.max(1, ...cir.ops.map(p => Math.ceil(p.col) + 1)); pos = Infinity; counts = null; size(); build(); cv.refit(); show(); inspect(); }
    const api = { circuit: cir, state, set(c, b) { cir.n = c.n; cir.ops = c.ops.map(x => ({ ...x })); if (b) bits = [...b].map(Number); else bits = Array(c.n).fill(0).map((z, i) => bits[i] || 0); sel = null; ncol = layout(cir.n, cir.ops); rebuild(); }, setPos(p) { pos = p >= ncol ? Infinity : p; slider && slider.set(Math.min(p, ncol), true); show(); }, setInit(b) { bits = [...b].map(Number); show(); }, get bits() { return bits.slice(); }, canvas: cv };
    size(); build(); show(); if (o.inits && !Array.isArray(o.init)) UI.h('p', 'note', host, Q.mathHTML('Clicca $|0\\rangle$ a sinistra di una riga per farlo partire da $|1\\rangle$.')); return api;
  }
  API.editor = editor; root.Circuit = API;
  /* <div class="bench" data-w="circuit" data-preset="bell" data-editable data-show="ket,amps"> */
  Q.widget('circuit', (host, d) => { const p = P[d.preset || 'vuoto']; if (!p) throw new Error('circuito sconosciuto: ' + d.preset); editor(host, { ...p, editable: 'editable' in d, ...(d.show ? { show: d.show.split(',') } : {}), ...(d.maxn ? { maxN: +d.maxn } : {}) }); });
})(typeof window !== 'undefined' ? window : globalThis);
