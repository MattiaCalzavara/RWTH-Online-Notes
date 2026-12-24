/* optics.js: banco ottico a griglia con un fotone singolo simulato esattamente.
   Stato: somma di componenti (cella, direzione, etichetta d'ambiente) ⊗ polarizzazione [H,V]; un passo = una cella.
   Due componenti interferiscono solo se arrivano nello stesso posto, nello stesso istante, nella stessa direzione e con la stessa etichetta.
   Convenzioni: BS 50/50 simmetrico (trasmessa 1/√2, riflessa i/√2); PBS trasmette H e riflette V; specchi: fase comune ignorata;
   HWP(θ) = [[cos2θ, sin2θ],[sin2θ, −cos2θ]]; QWP(θ) = R(θ) diag(1,i) R(−θ); θ misurato dall'asse orizzontale H. */
(function (root) {
  'use strict';
  const QM = root.QM || (typeof require !== 'undefined' ? require('./qm.js') : null), D = [[1, 0], [0, -1], [-1, 0], [0, 1]]; // → ↑ ← ↓
  const REFL = [[1, 0, 3, 2], [3, 2, 1, 0]];                                                                          // '/' e '\'
  const s2 = Math.SQRT1_2, rad = d => d * Math.PI / 180;
  const POL = { H: [[1, 0], [0, 0]], V: [[0, 0], [1, 0]], D: [[s2, 0], [s2, 0]], A: [[s2, 0], [-s2, 0]], R: [[s2, 0], [0, s2]], L: [[s2, 0], [0, -s2]] };
  const hwp = d => { const c = Math.cos(2 * rad(d)), s = Math.sin(2 * rad(d)); return QM.mat([[c, s], [s, -c]]); };
  const rot = d => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return QM.mat([[c, -s], [s, c]]); };
  const qwp = d => QM.mm(rot(d), [[[1, 0], [0, 0]], [[0, 0], [0, 1]]], rot(-d));
  const pol = d => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return QM.mat([[c * c, c * s], [c * s, s * s]]); };
  const pw = a => QM.abs2(a[0]) + QM.abs2(a[1]);
  const TYPES = {
    source: { name: 'Sorgente di fotoni singoli', par: 'pol', rot: 4 }, mirror: { name: 'Specchio', rot: 2 }, bs: { name: 'Beam splitter 50/50', rot: 2 }, pbs: { name: 'Beam splitter polarizzatore (PBS)', rot: 2 },
    hwp: { name: 'Lamina a mezz’onda (λ/2)', par: 'angle', max: 90 }, qwp: { name: 'Lamina a quarto d’onda (λ/4)', par: 'angle', max: 180 }, pol: { name: 'Polarizzatore', par: 'angle', max: 180 }, phase: { name: 'Sfasatore', par: 'phase', max: 360 },
    det: { name: 'Rivelatore', rot: 4 }, block: { name: 'Ostacolo assorbente' }, mark: { name: 'Spia del percorso (non assorbe)' }
  };
  /* els: [{t:'bs', x, y, r, v}] ; ritorna frames, eventi di assorbimento, segmenti percorsi */
  function simulate(els, cols, rows, maxT = 80) {
    const at = new Map(els.map((e, i) => [e.x + ',' + e.y, { ...e, i }])), frames = [], events = [], segs = new Map(); let lost = 0; const src = els.find(e => e.t === 'source'); if (!src) return { frames: [[]], events, segs, lost, p: els.map(() => 0) };
    let st = [{ x: src.x, y: src.y, d: src.r || 0, g: '', a: POL[src.v || 'H'].map(z => z.slice()) }];
    for (let t = 0; t < maxT && st.length; t++) {
      frames.push(st); const nx = new Map();
      const put = (x, y, d, g, a) => { const k = `${x},${y},${d},${g}`, o = nx.get(k); if (o) o.a = [QM.add(o.a[0], a[0]), QM.add(o.a[1], a[1])]; else nx.set(k, { x, y, d, g, a }); };
      for (const c of st) {
        const x = c.x + D[c.d][0], y = c.y + D[c.d][1], sk = `${c.x},${c.y},${c.d}`; segs.set(sk, (segs.get(sk) || 0) + pw(c.a)); if (x < 0 || y < 0 || x >= cols || y >= rows) { lost += pw(c.a); continue; }
        const e = at.get(x + ',' + y), a = c.a; if (!e) { put(x, y, c.d, c.g, a); continue; }
        const lin = M => put(x, y, c.d, c.g, QM.mv(M, a)), abso = b => { const p = pw(b); if (p > 1e-14) events.push({ i: e.i, t: t + 1, p, g: c.g }); };
        switch (e.t) {
          case 'mirror': put(x, y, REFL[e.r & 1][c.d], c.g, a); break;
          case 'bs': put(x, y, c.d, c.g, a.map(z => QM.scale(z, s2))); put(x, y, REFL[e.r & 1][c.d], c.g, a.map(z => QM.mul(z, [0, s2]))); break;
          case 'pbs': put(x, y, c.d, c.g, [a[0], [0, 0]]); put(x, y, REFL[e.r & 1][c.d], c.g, [[0, 0], a[1]]); break;
          case 'hwp': lin(hwp(e.v || 0)); break; case 'qwp': lin(qwp(e.v || 0)); break;
          case 'pol': { const M = pol(e.v || 0), b = QM.mv(M, a); put(x, y, c.d, c.g, b); abso([QM.sub(a[0], b[0]), QM.sub(a[1], b[1])]); break; }
          case 'phase': put(x, y, c.d, c.g, a.map(z => QM.mul(z, QM.cis(rad(e.v || 0))))); break;
          case 'mark': put(x, y, c.d, c.g.includes(`<${e.i}>`) ? c.g : c.g + `<${e.i}>`, a); break;
          case 'source': put(x, y, c.d, c.g, a); break;
          default: abso(a);
        }
      }
      st = [...nx.values()].filter(c => pw(c.a) > 1e-9);
    }
    lost += st.reduce((s, c) => s + pw(c.a), 0); const p = els.map(() => 0); events.forEach(e => { p[e.i] += e.p; }); return { frames, events, segs, lost, p };
  }
  const E = (t, x, y, r = 0, v) => ({ t, x, y, r, ...(v !== undefined ? { v } : {}) });
  /* montaggi pronti */
  const presets = {
    vuoto: { cols: 11, rows: 7, els: [E('source', 0, 3, 0, 'H'), E('det', 10, 3, 2)] },
    bs: { cols: 9, rows: 5, els: [E('source', 0, 3, 0, 'H'), E('bs', 4, 3, 0), E('det', 8, 3, 2), E('det', 4, 0, 3)] },
    mz: { cols: 10, rows: 7, els: [E('source', 0, 1, 0, 'H'), E('bs', 2, 1, 1), E('mirror', 7, 1, 1), E('mirror', 2, 5, 1), E('bs', 7, 5, 1), E('phase', 5, 1, 0, 0), E('det', 9, 5, 2), E('det', 7, 6, 1)] },
    mzaperto: { cols: 10, rows: 7, els: [E('source', 0, 1, 0, 'H'), E('bs', 2, 1, 1), E('mirror', 7, 1, 1), E('mirror', 2, 5, 1), E('phase', 5, 1, 0, 0), E('det', 9, 5, 2), E('det', 7, 6, 1)] },
    mzspia: { cols: 10, rows: 7, els: [E('source', 0, 1, 0, 'H'), E('bs', 2, 1, 1), E('mirror', 7, 1, 1), E('mirror', 2, 5, 1), E('bs', 7, 5, 1), E('phase', 5, 1, 0, 0), E('mark', 2, 3), E('det', 9, 5, 2), E('det', 7, 6, 1)] },
    bomba: { cols: 10, rows: 7, els: [E('source', 0, 1, 0, 'H'), E('bs', 2, 1, 1), E('mirror', 7, 1, 1), E('mirror', 2, 5, 1), E('bs', 7, 5, 1), E('block', 4, 5), E('det', 9, 5, 2), E('det', 7, 6, 1)] },
    polarizzatori: { cols: 11, rows: 3, els: [E('source', 0, 1, 0, 'H'), E('pol', 3, 1, 0, 45), E('pol', 6, 1, 0, 90), E('det', 10, 1, 2)] },
    pbs: { cols: 9, rows: 5, els: [E('source', 0, 3, 0, 'D'), E('hwp', 3, 3, 0, 0), E('pbs', 5, 3, 0), E('det', 8, 3, 2), E('det', 5, 0, 3)] },
    analizzatore: { cols: 11, rows: 5, els: [E('source', 0, 3, 0, 'R'), E('qwp', 3, 3, 0, 45), E('hwp', 5, 3, 0, 0), E('pbs', 7, 3, 0), E('det', 10, 3, 2), E('det', 7, 0, 3)] },
    mzpol: { cols: 10, rows: 10, els: [E('source', 0, 1, 0, 'D'), E('pbs', 2, 1, 1), E('mirror', 7, 1, 1), E('mirror', 2, 5, 1), E('pbs', 7, 5, 1), E('phase', 5, 1, 0, 0), E('hwp', 7, 6, 0, 22.5), E('pbs', 7, 8, 0), E('det', 7, 9, 1), E('det', 5, 8, 0)] }
  };
  const API = { simulate, presets, POL, TYPES, hwp, qwp, pol, E };
  if (typeof module !== 'undefined') module.exports = API;
  if (typeof document === 'undefined') return;

  /* ---------- disegno ---------- */
  const TAU = Math.PI * 2;
  function drawEl(ctx, e, x, y, s, o = {}) {
    const { col, text } = Viz; ctx.save(); ctx.translate(x, y); const k = s / 60; ctx.scale(k, k); ctx.lineCap = ctx.lineJoin = 'round';
    const post = () => { ctx.fillStyle = '#0c0d0f'; ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill(); ctx.strokeStyle = '#4a4d57'; ctx.lineWidth = 1.5; ctx.stroke(); }, glass = () => { ctx.fillStyle = 'rgba(150,195,235,.20)'; ctx.strokeStyle = '#b9d5ee'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.roundRect(-19, -19, 38, 38, 2); ctx.fill(); ctx.stroke(); }, dg = () => { ctx.beginPath(); if ((e.r || 0) & 1) { ctx.moveTo(-19, -19); ctx.lineTo(19, 19); } else { ctx.moveTo(-19, 19); ctx.lineTo(19, -19); } };
    const lab = (t, yy = 40, c = col.ink) => o.bare || text(ctx, t, 0, yy, { size: 13.5, color: c, halo: true, weight: 640 });
    switch (e.t) {
      case 'source': ctx.rotate(-(e.r || 0) * Math.PI / 2); ctx.fillStyle = '#0c0d0f'; ctx.strokeStyle = '#5a5e6b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(-28, -13, 46, 26, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#b678ff'; ctx.fillRect(12, -13, 7, 26); ctx.fillStyle = '#eceef1'; ctx.beginPath(); ctx.arc(21, 0, 3.4, 0, TAU); ctx.fill(); ctx.rotate((e.r || 0) * Math.PI / 2); text(ctx, `|${e.v || 'H'}⟩`, -6, 0, { size: 14, font: 'math' }); break;
      case 'mirror': { const f = (e.r & 1) ? 1 : -1; ctx.strokeStyle = '#e8edf4'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-20, -20 * f); ctx.lineTo(20, 20 * f); ctx.stroke(); ctx.strokeStyle = '#767b89'; ctx.lineWidth = 1.6; const q = o.back || 1; for (let i = -16; i <= 16; i += 8) { ctx.beginPath(); ctx.moveTo(i + 2.4 * f * q, i * f - 2.4 * q); ctx.lineTo(i + 9 * f * q + 1, i * f - 9 * q); ctx.stroke(); } break; }
      case 'bs': glass(); ctx.strokeStyle = '#eef5fb'; ctx.lineWidth = 2.4; dg(); ctx.stroke(); break;
      case 'pbs': glass(); ctx.strokeStyle = col.AB; ctx.lineWidth = 3; dg(); ctx.stroke(); text(ctx, 'P', (e.r & 1) ? 10 : -10, -9, { size: 13, weight: 700 }); break;
      case 'hwp': case 'qwp': case 'pol': { post(); const a = rad(e.v || 0), q = e.t === 'pol'; ctx.fillStyle = q ? '#2a2c33' : 'rgba(150,195,235,.22)'; ctx.beginPath(); ctx.arc(0, 0, 19, 0, TAU); ctx.fill(); ctx.save(); ctx.rotate(-a); if (q) { ctx.beginPath(); ctx.arc(0, 0, 19, 0, TAU); ctx.clip(); ctx.strokeStyle = '#8f95a3'; ctx.lineWidth = 1.3; for (let i = -18; i <= 18; i += 5) { ctx.beginPath(); ctx.moveTo(-20, i); ctx.lineTo(20, i); ctx.stroke(); } } ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(24, 0); ctx.stroke(); ctx.restore(); lab(`${{ hwp: 'λ/2', qwp: 'λ/4', pol: 'pol' }[e.t]} ${String(Math.round((e.v || 0) * 10) / 10).replace('.', ',')}°`); break; }
      case 'phase': ctx.fillStyle = 'rgba(150,195,235,.24)'; ctx.strokeStyle = '#b9d5ee'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(-13, -22, 26, 44, 3); ctx.fill(); ctx.stroke(); text(ctx, 'φ', 0, 0, { size: 18, font: 'math' }); lab(`${Math.round(e.v || 0)}°`); break;
      case 'det': { ctx.rotate(-(e.r || 0) * Math.PI / 2); const hot = o.flash || 0; ctx.fillStyle = hot ? `rgba(240,214,78,${0.25 + 0.75 * hot})` : '#0c0d0f'; ctx.strokeStyle = o.color || '#dfe3ea'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(8, -17); ctx.lineTo(0, -17); ctx.arc(0, 0, 17, -Math.PI / 2, Math.PI / 2, true); ctx.lineTo(8, 17); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.rotate((e.r || 0) * Math.PI / 2); const dv = D[e.r || 0]; text(ctx, o.name || 'D', -dv[0] * 5, -dv[1] * 5, { size: 14, weight: 720, color: hot > 0.4 ? '#1c1d21' : col.ink }); break; }
      case 'block': ctx.fillStyle = '#0c0d0f'; ctx.strokeStyle = o.flash ? col.E : '#8a4a42'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.roundRect(-18, -18, 36, 36, 3); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-9, -9); ctx.lineTo(9, 9); ctx.moveTo(9, -9); ctx.lineTo(-9, 9); ctx.stroke(); break;
      case 'mark': ctx.strokeStyle = col.E; ctx.fillStyle = '#141519'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.quadraticCurveTo(0, -21, 22, 0); ctx.quadraticCurveTo(0, 21, -22, 0); ctx.fill(); ctx.stroke(); ctx.fillStyle = col.E; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill(); break;
    }
    ctx.restore();
  }
  /* pacchetto d'onda: sinusoide con inviluppo; opacità = |ampiezza|, posizione delle creste = fase, piccola ellisse = polarizzazione */
  function packet(ctx, x, y, d, a, s, showPol) {
    const m = Math.sqrt(pw(a)), z = QM.abs2(a[0]) >= QM.abs2(a[1]) - 1e-9 ? a[0] : a[1], f = QM.arg(z), L = s * 0.46; if (m < 0.01) return; ctx.save(); ctx.translate(x, y); ctx.rotate(-d * Math.PI / 2); ctx.globalAlpha = Math.min(1, 0.18 + 0.82 * m);
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, L); g.addColorStop(0, `rgba(255,236,190,${0.34 * m})`); g.addColorStop(1, 'rgba(255,236,190,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, L, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#fff0cc'; ctx.lineWidth = Math.max(1.4, s * 0.035); ctx.beginPath(); for (let i = 0; i <= 44; i++) { const u = -L + 2 * L * i / 44, w = Math.exp(-((u / (L * 0.46)) ** 2)), q = -w * s * 0.2 * Math.cos(u / s * TAU * 3.4 - f); i ? ctx.lineTo(u, q) : ctx.moveTo(u, q); } ctx.stroke(); ctx.rotate(d * Math.PI / 2);
    if (showPol) { const r = s * 0.12 / m, px = d % 2 ? s * 0.34 : 0, py = d % 2 ? 0 : -s * 0.34; ctx.strokeStyle = Viz.col.A; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i <= 32; i++) { const w = QM.cis(-i / 32 * TAU), h = QM.mul(a[0], w)[0] * r, v = QM.mul(a[1], w)[0] * r; i ? ctx.lineTo(px + h, py - v) : ctx.moveTo(px + h, py - v); } ctx.stroke(); } ctx.restore();
  }

  /* ---------- banco interattivo ----------
     Optics.board(host, {cols, rows, els, editable, palette, params:[{i, label}], names:{indice:'D₁'}, colors:{indice:colore}, state:true|false, onChange(sim), hist:true, compact})
     params: cursori sempre visibili per i parametri di alcuni elementi. Ritorna {els, sim, set(els), setParam(i, v), run(n), reset(), select(i)} */
  function board(host, cfg) {
    const o = { cols: 10, rows: 7, editable: false, hist: true, state: false, ...cfg }; let els = o.els.map(e => ({ ...e })), sim, counts, shots = 0, sel = -1, t = 0, run = null, flash = null, drag = null, hoverC = null, showPol = o.showPol ?? els.some(e => ['hwp', 'qwp', 'pol', 'pbs'].includes(e.t));
    const { col, text } = Viz, isAbs = e => e.t === 'det' || e.t === 'block', names = () => { let n = 0; const r = {}; els.forEach((e, i) => { if (e.t === 'det') r[i] = o.names?.[i] || 'D' + '₁₂₃₄₅₆₇₈₉'[n++]; }); return r; };
    let s = 60, ox = 0; const geo = w => { s = Math.min(w / o.cols, 78); ox = (w - s * o.cols) / 2; };
    const cv = Viz.canvas(host, { label: 'Banco ottico con ' + els.map(e => TYPES[e.t].name).join(', '), h: w => Math.round(Math.min(w / o.cols, 78) * o.rows) + 4, draw(ctx, w) {
      geo(w); const cx = i => ox + s * (i + 0.5), cy = j => s * (j + 0.5); ctx.fillStyle = '#17181c'; ctx.beginPath(); ctx.roundRect(ox, 0, s * o.cols, s * o.rows, 5); ctx.fill(); ctx.fillStyle = '#0b0c0e'; for (let i = 0; i < o.cols * 2; i++) for (let j = 0; j < o.rows * 2; j++) { ctx.beginPath(); ctx.arc(ox + s * (i + 0.5) / 2, s * (j + 0.5) / 2, Math.max(1.2, s * 0.035), 0, TAU); ctx.fill(); }
      if (o.editable && (drag || hoverC)) { const c = drag ? drag.c : hoverC; if (c) { ctx.strokeStyle = '#6c7080'; ctx.lineWidth = 1.2; ctx.strokeRect(ox + s * c[0] + 1, s * c[1] + 1, s - 2, s - 2); } }
      sim.segs.forEach((p, k) => { const [x, y, d] = k.split(',').map(Number); ctx.strokeStyle = `rgba(255,214,150,${0.10 + 0.5 * p})`; ctx.lineWidth = 1 + 3 * Math.sqrt(p); ctx.beginPath(); ctx.moveTo(cx(x), cy(y)); ctx.lineTo(cx(x) + D[d][0] * s, cy(y) + D[d][1] * s); ctx.stroke(); });
      const nm = names(); els.forEach((e, i) => { if (drag && drag.i === i && drag.moved) return; let back; if (e.t === 'mirror') { const lit = [...sim.segs.keys()].find(k => { const [x, y, d] = k.split(',').map(Number); return x + D[d][0] === e.x && y + D[d][1] === e.y; }); if (lit) { const d = +lit.split(',')[2]; back = ((e.r & 1) ? [1, 1, -1, -1] : [-1, 1, 1, -1])[d]; } }
        drawEl(ctx, e, cx(e.x), cy(e.y), s, { name: nm[i], color: o.colors?.[i], flash: flash && flash.i === i ? flash.k : 0, back }); if (i === sel) { ctx.strokeStyle = col.AB; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.strokeRect(ox + s * e.x + 2, s * e.y + 2, s - 4, s - 4); ctx.setLineDash([]); } });
      if (run) { const f = Math.floor(t), u = t - f, fr = sim.frames[f] || []; const left = 1 - sim.events.filter(e => e.t <= f).reduce((q, e) => q + e.p, 0), nn = 1 / Math.sqrt(Math.max(1e-6, left)); fr.forEach(c => packet(ctx, cx(c.x) + D[c.d][0] * s * u, cy(c.y) + D[c.d][1] * s * u, c.d, c.a.map(z => QM.scale(z, nn)), s, showPol)); }
      if (drag && drag.moved) { ctx.globalAlpha = 0.85; drawEl(ctx, drag.el, drag.x, drag.y, s, {}); ctx.globalAlpha = 1; }
    } });
    const bar = UI.row(host), bRun = UI.button(bar, 'Lancia un fotone', () => launch(), true); if (o.step !== false) UI.button(bar, 'Un passo', () => stepOnce()); UI.button(bar, 'Lanciane 100', () => many(100)); UI.button(bar, 'Azzera i conteggi', () => { reset(); }); UI.toggle(bar, { label: 'Mostra la polarizzazione', value: showPol, onChange: v => { showPol = v; cv.redraw(); } });
    const pRow = UI.row(host), sliders = {}; (o.params || []).forEach(p => { const e = els[p.i], T = TYPES[e.t]; if (T.par === 'pol') sliders[p.i] = UI.seg(pRow, { label: p.label || 'Polarizzazione iniziale', options: Object.keys(POL).map(k => ({ v: k, t: `$|${k}\\rangle$` })), value: e.v || 'H', onChange: v => { els[p.i].v = v; changed(); } }); else sliders[p.i] = UI.slider(pRow, { label: p.label || T.name, min: p.min ?? 0, max: p.max ?? T.max, step: p.step ?? (T.par === 'phase' ? 1 : 0.5), value: e.v || 0, unit: '°', digits: T.par === 'phase' ? 0 : 1, onInput: v => { els[p.i].v = v; changed(); } }); });
    const insp = o.editable ? UI.h('div', '', host) : null, msg = UI.text(host), hb = o.hist ? UI.h('div', '', host) : null, stBox = o.state ? UI.h('div', '', host) : null; let hist, hkey = '';
    function resim() { sim = simulate(els, o.cols, o.rows); }
    function reset() { counts = els.map(() => 0); counts.lost = 0; shots = 0; run = null; flash = null; msg.set(''); loop.stop(); refresh(); }
    function changed() { resim(); reset(); o.onChange && o.onChange(sim, els, API2); }
    function refresh() { cv.redraw(); if (hb) { const nm = names(), ids = els.map((e, i) => i).filter(i => isAbs(els[i]) || (els[i].t === 'pol' && sim.p[i] > 1e-9)), L = ids.map(i => nm[i] || (els[i].t === 'pol' ? 'polarizzatore' : 'ostacolo')), P = ids.map(i => sim.p[i]), N = ids.map(i => counts[i]); if (sim.lost > 1e-6) { L.push('fuori'); P.push(sim.lost); N.push(counts.lost); } const key = L.join('|'); if (key !== hkey) { hkey = key; hb.textContent = ''; hist = L.length ? Viz.bars(hb, { labels: L, math: false, h: 150, colors: ids.map(i => o.colors?.[i] || col.ink), fmt: (f, i, n) => (n == null ? (f * 100).toFixed(1).replace('.', ',') + '%' : `${n}`), label: 'Conteggi dei rivelatori' }) : null; if (L.length) UI.h('p', 'note', hb, 'Prima di lanciare fotoni le barre mostrano le probabilità calcolate, poi le frequenze osservate. Il tratteggio è sempre il calcolo.'); } hist && hist.set(P, shots ? N : null); }
      if (stBox) { const f = sim.frames[Math.floor(t)] || [], ar = ['→', '↑', '←', '↓']; stBox.innerHTML = '<p class="note">Stato a questo passo (colonna, riga, direzione; polarizzazione)</p>' + (run ? f.flatMap(c => c.a.map((z, k) => QM.abs(z) < 1e-3 ? '' : `<div>${Q.mathHTML(`$${QM.fmtC(z, 2)}$`)} &nbsp;(${c.x + 1}, ${c.y + 1}) ${ar[c.d]} ${'HV'[k]}</div>`)).join('') : '<div>Lancia un fotone per vederlo.</div>'); } }
    const draw1 = () => { const E2 = [...sim.events]; let r = Math.random(); for (const e of E2.sort((a, b) => a.t - b.t)) { r -= e.p; if (r < 0) return e; } return { i: -1, t: sim.frames.length }; };
    const tally = e => { shots++; if (e.i < 0) counts.lost++; else counts[e.i]++; };
    const loop = UI.loop(cv.el, dt => { if (flash) { flash.k -= dt * 1.6; if (flash.k <= 0) { flash = null; if (!run) loop.stop(); } } if (run && !run.hold) { t = Math.min(run.e.t, t + dt * (UI.reduced ? 20 : 3.4)); if (run.target != null && t >= run.target) { t = run.target; run.hold = true; if (!flash) loop.stop(); } if (t >= run.e.t) finish(); } if (stBox) refresh(); else cv.redraw(); });
    function finish() { const e = run.e; run = null; tally(e); if (e.i >= 0) { flash = { i: e.i, k: 1 }; const T = els[e.i].t; msg.set(T === 'det' ? `Clic in ${names()[e.i]}: il fotone è stato trovato lì, tutto intero.` : T === 'block' ? 'Il fotone è stato assorbito dall’ostacolo.' : 'Il fotone è stato assorbito dal polarizzatore.'); } else { msg.set('Il fotone è uscito dal banco senza essere rivelato.'); loop.stop(); } refresh(); }
    function launch() { if (!els.some(e => e.t === 'source')) return msg.set('Manca una sorgente: aggiungine una al banco.'); run = { e: draw1() }; t = 0; flash = null; msg.set('Il fotone è in volo. Più un pacchetto è opaco, più è grande la sua ampiezza.'); loop.start(); }
    function stepOnce() { if (!run) { run = { e: draw1() }; t = 0; msg.set('Fotone appena emesso. Premi ancora per farlo avanzare di una cella.'); run.hold = true; refresh(); return; } run.hold = false; run.target = Math.floor(t + 1e-6) + 1; loop.start(); }
    function many(n) { if (run) { run = null; } for (let i = 0; i < n; i++) tally(draw1()); msg.set(`${shots} fotoni lanciati finora.`); refresh(); }
    function inspect() { if (!insp) return; insp.textContent = ''; const r = UI.row(insp); (o.palette || Object.keys(TYPES)).forEach(ty => { const b = UI.button(r, '', () => { const c = free(); if (!c) return msg.set('Il banco è pieno.'); if (ty === 'source' && els.some(e => e.t === 'source')) return msg.set('C’è già una sorgente: un fotone alla volta.'); els.push({ t: ty, x: c[0], y: c[1], r: ty === 'det' ? 2 : 0, v: { hwp: 22.5, qwp: 45, pol: 45, phase: 0, source: 'H' }[ty] }); sel = els.length - 1; inspect(); changed(); msg.set(`${TYPES[ty].name} aggiunto. Trascinalo dove serve.`); }); b.title = b.ariaLabel = 'Aggiungi: ' + TYPES[ty].name; b.style.padding = '.2rem'; const c = document.createElement('canvas'); c.width = c.height = 96; c.style.cssText = 'width:44px;height:44px;pointer-events:none'; b.append(c); const x = c.getContext('2d'); drawEl(x, { t: ty, r: 0, v: { hwp: 22.5, qwp: 45, pol: 45, source: 'H', phase: 0 }[ty] }, 48, 48, 88, { bare: true }); });
      if (sel >= 0 && els[sel]) { const e = els[sel], T = TYPES[e.t], q = UI.row(insp); UI.h('strong', '', q, T.name); if (T.par === 'angle' || T.par === 'phase') UI.slider(q, { label: T.par === 'phase' ? 'Fase' : 'Angolo dell’asse', min: 0, max: T.max, step: T.par === 'phase' ? 1 : 0.5, value: e.v || 0, unit: '°', onInput: v => { e.v = v; changed(); } }); if (T.par === 'pol') UI.seg(q, { options: Object.keys(POL).map(k => ({ v: k, t: `$|${k}\\rangle$` })), value: e.v || 'H', onChange: v => { e.v = v; changed(); } }); if (T.rot) UI.button(q, 'Ruota', () => rotate(sel)); UI.button(q, 'Togli', () => { els.splice(sel, 1); sel = -1; inspect(); changed(); }); } }
    const free = () => { for (let j = 0; j < o.rows; j++) for (let i = 0; i < o.cols; i++) { const y = (j + Math.floor(o.rows / 2)) % o.rows; if (!els.some(e => e.x === i && e.y === y)) return [i, y]; } return null; };
    const rotate = i => { const T = TYPES[els[i].t]; if (T.rot) { els[i].r = ((els[i].r || 0) + 1) % T.rot; changed(); } };
    const cell = (x, y) => { const i = Math.floor((x - ox) / s), j = Math.floor(y / s); return i >= 0 && j >= 0 && i < o.cols && j < o.rows ? [i, j] : null; };
    cv.pointer((k, x, y, ev) => { const c = cell(x, y), i = c ? els.findIndex(e => e.x === c[0] && e.y === c[1]) : -1;
      if (k === 'hover') { hoverC = c; cv.el.style.cursor = i >= 0 && o.editable ? 'grab' : 'default'; if (i >= 0) { const T = TYPES[els[i].t]; Q.tip.show(`<b>${T.name}</b>${isAbs(els[i]) ? '<br>Probabilità: ' + (sim.p[i] * 100).toFixed(1).replace('.', ',') + '%' : ''}`, ev.clientX, ev.clientY); } else Q.tip.hide(); if (o.editable) cv.redraw(); return; }
      if (k === 'leave') { hoverC = null; Q.tip.hide(); cv.redraw(); return; } if (!o.editable) return;
      if (k === 'down') { Q.tip.hide(); if (i < 0) { if (sel >= 0) { sel = -1; inspect(); cv.redraw(); } return false; } const was = sel === i; sel = i; inspect(); drag = { i, el: els[i], c, x, y, x0: x, y0: y, was }; cv.redraw(); return true; }
      if (k === 'move' && drag) { drag.x = x; drag.y = y; drag.c = c; if (Math.hypot(x - drag.x0, y - drag.y0) > 6) drag.moved = true; cv.redraw(); }
      if (k === 'up' && drag) { const d = drag; drag = null; if (d.moved) { if (d.c && !els.some((e, j) => j !== d.i && e.x === d.c[0] && e.y === d.c[1])) { d.el.x = d.c[0]; d.el.y = d.c[1]; changed(); } else cv.redraw(); } else if (d.was) rotate(d.i); else cv.redraw(); } });
    if (o.editable) { cv.el.tabIndex = 0; cv.el.addEventListener('keydown', e => { if (e.key === 'Tab') return; const mv = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (sel < 0) { if (mv) { sel = 0; inspect(); cv.redraw(); e.preventDefault(); } return; } const q = els[sel]; if (mv) { const x = q.x + mv[0], y = q.y + mv[1]; if (x >= 0 && y >= 0 && x < o.cols && y < o.rows && !els.some(k => k.x === x && k.y === y)) { q.x = x; q.y = y; changed(); } e.preventDefault(); } else if (e.key === 'r' || e.key === 'R') rotate(sel); else if (e.key === 'Delete' || e.key === 'Backspace') { els.splice(sel, 1); sel = -1; inspect(); changed(); e.preventDefault(); } else if (e.key === 'n' || e.key === 'N') { sel = (sel + 1) % els.length; inspect(); cv.redraw(); } }); }
    const API2 = { get els() { return els; }, get sim() { return sim; }, set(list, dims) { els = list.map(e => ({ ...e })); sel = -1; if (dims) { o.cols = dims.cols; o.rows = dims.rows; cv.w = 0; cv.el.style.height = Math.round(Math.min(cv.el.clientWidth / o.cols, 78) * o.rows) + 4 + 'px'; dispatchEvent(new Event('resize')); } inspect(); changed(); cv.refit && cv.refit(); }, setParam(i, v) { els[i].v = v; sliders[i] && sliders[i].set(v, true); changed(); }, run: many, launch, reset, canvas: cv };
    resim(); reset(); inspect(); o.onChange && o.onChange(sim, els, API2); return API2;
  }
  API.board = board; API.drawEl = drawEl; API.packet = packet; root.Optics = API;
  /* <div class="bench" data-w="optics" data-preset="mz" data-editable data-params="5:Fase φ,0"> */
  Q.widget('optics', (host, d) => { const p = presets[d.preset || 'vuoto']; if (!p) throw new Error('montaggio sconosciuto: ' + d.preset); board(host, { ...p, editable: 'editable' in d, state: 'state' in d, params: (d.params || '').split(',').filter(Boolean).map(x => { const [i, label] = x.split(':'); return { i: +i, label }; }) }); });
})(typeof window !== 'undefined' ? window : globalThis);
