/* Pannelli del capitolo 10: sistemi aperti, canali, misure generalizzate */
(function () {
  'use strict';
  const { col, text, arrow, phasor } = Viz, TAU = Math.PI * 2, S2 = Math.SQRT1_2, rad = d => d * Math.PI / 180;
  const nn = (x, d = 2) => UI.it(Math.abs(x) < 0.5 * 10 ** -d ? 0 : x, d), pct = (p, d = 1) => nn(p * 100, d) + '%', tri = (r, d = 2) => `(${r.map(x => nn(x, d)).join('; ')})`;
  const M = QM.mat, dia = (a, b) => M([[a, 0], [0, b]]), len = v => Math.hypot(...v);

  /* ---------- canali in forma di Kraus ---------- */
  const act = (Ks, rho) => QM.madd(...Ks.map(K => QM.mm(K, rho, QM.dag(K))));                  // Σ E ρ E†
  const total = Ks => QM.madd(...Ks.map(K => QM.mm(QM.dag(K), K)));                             // Σ E†E
  const depol = p => [[QM.I, 1 - p], [QM.X, p / 3], [QM.Y, p / 3], [QM.Z, p / 3]].map(([A, w]) => QM.mscale(A, Math.sqrt(w)));
  const deph = p => [QM.mscale(QM.I, Math.sqrt(1 - p)), QM.mscale(QM.Z, Math.sqrt(p))];
  const damp = g => [dia(1, Math.sqrt(1 - g)), M([[0, Math.sqrt(g)], [0, 0]])];
  const HW = [M([[0.5, 0.5], [0, 0]]), M([[0, 0], [0, S2]]), M([[0.5, -0.5], [S2, 0]])];        // homework 1, esercizio 2
  const onBloch = (Ks, r) => QM.blochOf(act(Ks, QM.rhoFromBloch(r)));
  /* mappa affine sulla palla: r -> T r + t, ricavata applicando il canale al centro e ai tre assi */
  const affine = Ks => { const t = onBloch(Ks, [0, 0, 0]), c = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(e => onBloch(Ks, e).map((x, i) => x - t[i])); return { t, T: [0, 1, 2].map(i => c.map(v => v[i])) }; };
  const mul3 = (T, v) => T.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);

  /* disegna sopra una sfera di Bloch già pronta */
  const over = (b, fn) => { const c = b.canvas, d = c.draw; c.draw = (ctx, w, h) => { d(ctx, w, h); fn(ctx, w, h); }; };
  /* immagine della palla sotto r -> T r + t: contorno esatto (ellisse) più paralleli e meridiani */
  function mesh(ctx, b, { T, t }, color) {
    const o = b.project([0, 0, 0]), c = b.project(t), ax = [0, 1, 2].map(j => { const q = b.project(T.map(r => r[j])); return [q[0] - o[0], q[1] - o[1]]; });
    ctx.beginPath(); let n = 0; for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU, u = ax.map(p => p[0] * Math.cos(a) + p[1] * Math.sin(a)), L = len(u); if (L < 1e-6) continue; const x = c[0] + ax.reduce((s, p, j) => s + p[0] * u[j], 0) / L, y = c[1] + ax.reduce((s, p, j) => s + p[1] * u[j], 0) / L; n++ ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.fillStyle = color; ctx.globalAlpha = 0.17; ctx.fill(); ctx.globalAlpha = 0.95; ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.stroke();
    const cf = (i, j) => { const [a, d] = [0, 1, 2].filter(k => k !== i), [e, f] = [0, 1, 2].filter(k => k !== j); return ((i + j) % 2 ? -1 : 1) * (T[a][e] * T[d][f] - T[a][f] * T[d][e]); }, C = [0, 1, 2].map(i => [0, 1, 2].map(j => cf(i, j))), det = T[0][0] * C[0][0] + T[0][1] * C[0][1] + T[0][2] * C[0][2];
    const front = v => Math.abs(det) < 1e-5 || b.project(mul3(C, v))[2] * det >= 0;               // normale esterna = cof(T) n · segno(det)
    const line = f => { let was = null, pen = null; for (let i = 0; i <= 60; i++) { const v = f(i / 60 * TAU), q = b.project(mul3(T, v).map((x, k) => x + t[k])), fr = front(v); if (pen) { ctx.globalAlpha = fr && was ? 0.75 : 0.22; ctx.beginPath(); ctx.moveTo(pen[0], pen[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); } pen = q; was = fr; } };
    ctx.lineWidth = 1; [-0.5, 0, 0.5].forEach(z => { const s = Math.sqrt(1 - z * z); line(a => [s * Math.cos(a), s * Math.sin(a), z]); }); for (let k = 0; k < 4; k++) { const f = k * Math.PI / 4; line(a => [Math.cos(a) * Math.cos(f), Math.cos(a) * Math.sin(f), Math.sin(a)]); }
    ctx.globalAlpha = 1;
  }
  const ball = (ctx, b, v, c, r = 5) => { const q = b.project(v); ctx.fillStyle = c; ctx.strokeStyle = col.bench; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, TAU); ctx.fill(); ctx.stroke(); return q; };
  const spear = (ctx, b, v, c, w = 3.4) => { if (len(v) < 0.03) return ball(ctx, b, v, c, 6); const o = b.project([0, 0, 0]), q = b.project(v); arrow(ctx, o[0], o[1], q[0], q[1], { color: c, width: w, head: 12 }); return q; };
  /* due lancette dell'ambiente: a0 e a1 = angoli (gradi) dei due stati nel piano di |0⟩ e |1⟩ */
  function hands(ctx, X, Y, R, a0, a1, axes) {
    ctx.strokeStyle = col.rule; ctx.fillStyle = '#141519'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(X, Y, R, 0, TAU); ctx.fill(); ctx.stroke();
    if (axes) { ctx.beginPath(); ctx.moveTo(X - R, Y); ctx.lineTo(X + R, Y); ctx.moveTo(X, Y + R); ctx.lineTo(X, Y - R); ctx.stroke(); text(ctx, '|0⟩', X + R + 15, Y, { font: 'math', size: 14, color: col.ink2 }); text(ctx, '|1⟩', X, Y - R - 12, { font: 'math', size: 14, color: col.ink2 }); }
    const p = (a, k) => [X + R * k * Math.cos(rad(a)), Y - R * k * Math.sin(rad(a))]; if (Math.abs(a1 - a0) > 2) { ctx.strokeStyle = col.ink2; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(X, Y, R * 0.36, -rad(Math.max(a0, a1)), -rad(Math.min(a0, a1))); ctx.stroke(); }
    const e1 = p(a1, 0.92), e0 = p(a0, 0.92), same = Math.abs(a1 - a0) < 1; arrow(ctx, X, Y, e0[0], e0[1], { color: col.k0, width: same ? 6 : 3.2, head: 10 }); arrow(ctx, X, Y, e1[0], e1[1], { color: col.k1, width: 2.6, head: 10 });
  }

  /* ---------- 1. l'ambiente impara la strada ---------- */
  Q.widget('c10-spia', host => {
    let ph = 0, al = 40, data = []; const B1 = [[S2, 0], [0, S2]];                                 // dopo il primo BS: 1/√2 in alto (trasmesso), i/√2 in basso (riflesso)
    const prob = (f, a) => { const top = QM.vscale([[1, 0], [0, 0]], QM.mul(B1[0], QM.cis(rad(f)))), low = QM.vscale([[Math.cos(rad(a)), 0], [Math.sin(rad(a)), 0]], B1[1]);  // ampiezza della strada ⊗ lancetta
      const d1 = QM.vscale(QM.vadd(QM.vscale(top, [0, 1]), low), S2), d2 = QM.vscale(QM.vadd(top, QM.vscale(low, [0, 1])), S2); return [d1, d2].map(v => QM.norm(v) ** 2); };
    const [L, R] = UI.cols(host, 2);
    const cv = Viz.canvas(L, { label: 'Mach–Zehnder con una lancetta accanto al braccio basso', h: w => Math.min(w / 10, 52) * 6.7, draw(ctx, w) {
      const s = Math.min(w / 10, 52), x0 = (w - 10 * s) / 2, X = i => x0 + s * (i + 0.5), Y = j => s * (j - 0.35), P = prob(ph, al), ln = (a, b, c, d, c1, o = 0.75, wd = 3) => { ctx.strokeStyle = c1; ctx.globalAlpha = o; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(X(a), Y(b)); ctx.lineTo(X(c), Y(d)); ctx.stroke(); ctx.globalAlpha = 1; };
      ln(0.4, 1, 2, 1, '#ffd696'); ln(2, 1, 7, 1, col.k0); ln(7, 1, 7, 5, col.k0); ln(2, 1, 2, 5, col.k1); ln(2, 5, 7, 5, col.k1); ln(7, 5, 9, 5, '#ffd696', 0.12 + 0.8 * P[0], 1.5 + 4 * P[0]); ln(7, 5, 7, 6, '#ffd696', 0.12 + 0.8 * P[1], 1.5 + 4 * P[1]);
      ctx.strokeStyle = col.ink2; ctx.lineWidth = 1.2; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(X(4.5), Y(5)); ctx.lineTo(X(4.5), Y(4.15)); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = col.ink; ctx.beginPath(); ctx.arc(X(4.5), Y(5), s * 0.13, 0, TAU); ctx.fill();
      const E = Optics.E, dr = (e, n) => Optics.drawEl(ctx, e, X(e.x), Y(e.y), s, { name: n }); dr(E('source', 0, 1, 0, 'H')); dr(E('bs', 2, 1, 1)); dr({ ...E('mirror', 7, 1, 1) }); Optics.drawEl(ctx, E('mirror', 2, 5, 1), X(2), Y(5), s, { back: -1 }); dr(E('bs', 7, 5, 1)); Optics.drawEl(ctx, E('phase', 4.5, 1, 0, ph), X(4.5), Y(1), s, { bare: true }); dr(E('det', 9, 5, 2), 'D₁'); dr(E('det', 7, 6.2, 1), 'D₂');
      hands(ctx, X(4.5), Y(2.95), s * 1.2, 90, 90 - al); text(ctx, '|0⟩', X(3.2), Y(1.42), { font: 'math', size: 15, color: col.k0, halo: true }); text(ctx, '|1⟩', X(3.2), Y(4.58), { font: 'math', size: 15, color: col.k1, halo: true });
    } });
    UI.legend(L, [[col.k0, 'lancetta se passa in alto'], [col.k1, 'lancetta se passa in basso']]);
    const pl = Viz.plot(R, { x: [0, 360], y: [0, 1], xt: [0, 90, 180, 270, 360].map(v => ({ v, t: v + '°' })), yt: [0, 0.5, 1], xlabel: 'sfasamento φ', ylabel: 'probabilità che scatti D₁', h: 262, fx: x => nn(x, 0) + '°', series: [] });
    const r = UI.row(host); UI.slider(r, { label: 'Quanto si sposta la lancetta ($\\alpha$)', min: 0, max: 90, step: 1, value: al, unit: '°', color: col.k1, onInput: v => { al = v; data = []; up(); } }); UI.slider(r, { label: 'Sfasamento tra i bracci ($\\varphi$)', min: 0, max: 360, step: 1, value: ph, unit: '°', onInput: v => { ph = v; up(); } });
    const shoot = f => { const p = prob(f, al)[0], N = 100; let k = 0; for (let i = 0; i < N; i++) k += QM.sample([p, 1 - p]) === 0; const q = k / N; data = data.filter(d => d[0] !== f).concat([[f, q, Math.sqrt(q * (1 - q) / N)]]).sort((a, b) => a[0] - b[0]); };
    const r2 = UI.row(host); UI.button(r2, '100 fotoni a questa fase', () => { shoot(ph); up(); }, true); UI.button(r2, 'Scandisci tutte le fasi', () => { for (let f = 0; f <= 360; f += 20) shoot(f); up(); }); const o1 = UI.readout(r2, 'Contrasto delle frange'), o2 = UI.readout(r2, 'Leggendo la lancetta, la strada si indovina'), m = UI.text(host);
    const up = () => { cv.redraw(); const V = Math.cos(rad(al)), D = Math.sin(rad(al)); pl.update({ series: [{ f: x => prob(x, al)[0], color: col.AB, label: 'previsione' }, ...(data.length ? [{ pts: data, dots: true, color: col.ink, label: '100 fotoni per punto' }] : [])], marks: [{ x: ph, y: prob(ph, al)[0], color: col.AB }] }); o1.set(nn(V)); o2.set(`${pct((1 + D) / 2, 0)} delle volte`);
      m.set(al === 0 ? 'Le due lancette coincidono: l’ambiente non sa nulla, le frange sono piene.' : al === 90 ? 'Lancette perpendicolari: l’ambiente conosce la strada con certezza e le frange sono sparite, che qualcuno guardi la lancetta o no.' : `Lancette a ${al}°: un po’ di informazione è uscita, un po’ di contrasto è perso.`); }; up();
  });

  /* ---------- 2. dall'unitaria agli operatori di Kraus ---------- */
  Q.widget('c10-fabbrica', host => {
    let kind = 'reg', al = 90, r = [1, 0, 0], W = null; const KC = [col.k0, col.k1, col.violet];
    /* U nell'ordine ambiente ⊗ sistema: indice = 2k + a */
    const build = () => { const c = Math.cos(rad(al)), s = Math.sin(rad(al)), h = 0.5; let U;
      if (kind === 'reg') U = M([[1, 0, 0, 0], [0, c, 0, -s], [0, 0, 1, 0], [0, s, 0, c]]);
      else if (kind === 'swap') U = M([[1, 0, 0, 0], [0, c, -s, 0], [0, s, c, 0], [0, 0, 0, 1]]);
      else if (kind === 'none') U = QM.kron(M([[c, -s], [s, c]]), QM.H);
      else { const e = (...x) => x, C = [e(h, 0, 0, 0, h, S2), e(h, 0, 0, S2, -h, 0), e(0, 0, 1, 0, 0, 0), e(0, 1, 0, 0, 0, 0), e(h, 0, 0, 0, h, -S2), e(h, 0, 0, -S2, -h, 0)]; U = QM.transpose(M(C)); }  // colonne: immagini di |a⟩|k⟩
      if (W && W.length === U.length - 2) { const n = U.length, B = QM.eye(n); W.forEach((q, i) => q.forEach((z, j) => { B[i + 2][j + 2] = z; })); U = QM.mm(U, B); } return U; };
    const kraus = U => Array.from({ length: U.length / 2 }, (_, k) => [0, 1].map(a => [0, 1].map(b => U[2 * k + a][b])));
    const top = UI.row(host); UI.seg(top, { label: 'Interazione $\\hat U$', options: [{ v: 'reg', t: 'L’ambiente registra' }, { v: 'swap', t: 'Scambio parziale' }, { v: 'none', t: 'Nessun contatto' }, { v: 'hw', t: 'Homework 1' }], value: kind, onChange: v => { kind = v; W = null; sl.el.style.visibility = v === 'hw' ? 'hidden' : ''; up(); } });
    const sl = UI.slider(top, { label: 'Angolo $\\alpha$ dell’interazione', min: 0, max: 90, step: 1, value: al, unit: '°', color: col.AB, onInput: v => { al = v; up(); } });
    const [L, R] = UI.cols(host, 2);
    const cv = Viz.canvas(L, { label: 'Matrice unitaria divisa in blocchi: la colonna di blocchi con ambiente iniziale 0 contiene gli operatori di Kraus', h: w => Math.min(w, 390), draw(ctx, w, h) {
      const U = build(), n = U.length, mx = 58, my = 40, s = Math.min((w - mx - 4) / n, (h - my - 4) / n), x = j => mx + s * j, y = i => my + s * i;
      text(ctx, 'E parte da', 4, 12, { size: 13, color: col.ink2, align: 'left' }); text(ctx, 'E finisce', 4, my + 6, { size: 13, color: col.ink2, align: 'left' }); text(ctx, 'in', 4, my + 22, { size: 13, color: col.ink2, align: 'left' });
      for (let k = 0; k < n / 2; k++) { text(ctx, `|${k}⟩`, x(2 * k + 1), my - 16, { font: 'math', size: 16, color: k ? col.ink2 : col.AB }); text(ctx, `|${k}⟩`, mx - 17, y(2 * k + 1), { font: 'math', size: 16, color: KC[k] }); }
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { ctx.globalAlpha = j < 2 ? 1 : 0.3; ctx.fillStyle = '#292a30'; ctx.fillRect(x(j) + 1, y(i) + 1, s - 2, s - 2); phasor(ctx, x(j + 0.5), y(i + 0.5), s * 0.42, U[i][j], { ring: false }); }
      ctx.globalAlpha = 1; for (let k = 0; k < n / 2; k++) { ctx.strokeStyle = KC[k]; ctx.lineWidth = 2.6; ctx.strokeRect(x(0) + 1.5, y(2 * k) + 1.5, 2 * s - 3, 2 * s - 3); }
    } });
    UI.button(UI.row(L), 'Cambia a caso le colonne spente', () => { const n = kind === 'hw' ? 4 : 2, q = QM.zeros(n); for (let i = 0; i < n; i++) for (let j = i; j < n; j++) { const z = [Math.random() * 3 - 1.5, i === j ? 0 : Math.random() * 3 - 1.5]; q[i][j] = z; q[j][i] = QM.conj(z); } W = QM.expiH(q); up(); m.set('Le colonne spente sono cambiate, gli operatori di Kraus e lo stato in uscita no: descrivono che cosa farebbe $\\hat U$ se l’ambiente partisse da un altro stato.'); });
    const b = Viz.bloch(R, { state: r, drag: true, pure: false, size: 330, color: col.ink, label: 'Stato di A prima (bianco) e dopo (giallo)', onChange: v => { r = v; up(); } }); over(b, ctx => { const K = kraus(build()); mesh(ctx, b, affine(K), col.A); spear(ctx, b, onBloch(K, r), col.AB); });
    UI.legend(R, [[col.ink, 'stato di A prima (trascinalo)'], [col.AB, 'dopo'], [col.A, 'dove finisce tutta la palla']]);
    const kr = UI.row(host), ks = [0, 1, 2].map(k => UI.readout(kr, `$\\hat E_${k}$`)), r2 = UI.row(host), a1 = UI.readout(r2, 'Evolvo tutto e dimentico E'), a2 = UI.readout(r2, 'Sommo $\\hat E_k\\hat\\rho\\hat E_k^\\dagger$'), a3 = UI.readout(r2, '$\\sum_k\\hat E_k^\\dagger\\hat E_k$'), m = UI.text(host);
    const up = () => { const U = build(), K = kraus(U), n = U.length, rho = QM.rhoFromBloch(r), e0 = QM.zeros(n / 2); e0[0][0] = [1, 0]; cv.redraw(); b.redraw(); ks.forEach((o, k) => { o.el.style.display = K[k] ? '' : 'none'; if (K[k]) o.set(`$${QM.fmtMat(K[k])}$`); });
      const full = QM.partialTrace(QM.mm(U, QM.kron(e0, rho), QM.dag(U)), [n / 2, 2], [1]); a1.set(`$\\vec r\\,'=$ ${tri(QM.blochOf(full))}`); a2.set(`$\\vec r\\,'=$ ${tri(QM.blochOf(act(K, rho)))}`); a3.set(`$${QM.fmtMat(total(K))}$`);
      m.set({ reg: al === 90 ? 'L’ambiente ha preso nota: i due operatori sono i proiettori su $|0\\rangle$ e $|1\\rangle$, e la palla si schiaccia sull’asse z.' : al === 0 ? 'Nessuna registrazione: un solo operatore, l’identità.' : 'Registrazione incerta: le coerenze si accorciano di $\\cos\\alpha$.', swap: al === 0 ? 'Nessuno scambio: un solo operatore, l’identità.' : 'Se A è in $|1\\rangle$, l’eccitazione può passare all’ambiente. Tutta la palla scivola verso $|0\\rangle$.', none: al === 0 || al === 90 ? 'Qui un solo operatore è diverso da zero, ed è unitario: la palla ruota e non si accorcia. Prova un angolo intermedio.' : 'Due operatori, ma multipli della stessa unitaria: la palla ruota e non si accorcia. L’ambiente si è mosso per conto suo.', hw: 'L’ambiente ha tre livelli, quindi gli operatori sono tre. Tutta la palla finisce schiacciata su un disco.' }[kind]); }; up();
  });

  /* ---------- 3. il bilancio delle probabilità ---------- */
  Q.widget('c10-bilancio', host => {
    let f = 'cad', A = 0.8, B = 0.4; const KC = [col.k0, col.k1, col.violet], IN = [['|0⟩', QM.K0], ['|1⟩', QM.K1], ['|+⟩', QM.KP], ['|−⟩', QM.KM]];
    const F = { cad: { K: () => [dia(1, Math.sqrt(A)), M([[0, Math.sqrt(B)], [0, 0]])], ok: () => [A, 1 - A] }, seg: { K: () => [QM.mscale(QM.I, Math.sqrt(A)), QM.mscale(QM.Z, Math.sqrt(B))], ok: () => [A, 1 - A] }, hw: { K: () => [QM.mscale(QM.outer(QM.K0, QM.KP), Math.sqrt(A)), QM.mscale(QM.outer(QM.K1, QM.K1), Math.sqrt(B)), HW[2]], ok: () => [0.5, 0.5] } };
    const r = UI.row(host); UI.seg(r, { label: 'Famiglia di operatori', options: [{ v: 'cad', t: 'Caduta verso $|0\\rangle$' }, { v: 'seg', t: 'Cambio di segno' }, { v: 'hw', t: 'Homework 1' }], value: f, onChange: v => { f = v; up(); } });
    const s1 = UI.slider(r, { label: 'Peso $a$', min: 0, max: 1, step: 0.01, value: A, color: col.k0, onInput: v => { A = v; up(); } }), s2 = UI.slider(r, { label: 'Peso $b$', min: 0, max: 1, step: 0.01, value: B, color: col.k1, onInput: v => { B = v; up(); } });
    const cv = Viz.canvas(host, { label: 'Probabilità di ogni ramo, impilate, per quattro stati in ingresso', h: 214, draw(ctx, w) {
      const Ks = F[f].K(), x0 = 46, W = (w - x0 - 62) / 1.8, X = p => x0 + W * p; IN.forEach(([n, v], i) => { const y = 34 + i * 44; let q = 0; text(ctx, n, x0 - 10, y + 13, { font: 'math', size: 17, align: 'right' }); ctx.fillStyle = '#26272c'; ctx.fillRect(x0, y, W, 26);
        Ks.forEach((K, k) => { const p = QM.norm(QM.mv(K, v)) ** 2; if (p > 1e-9) { ctx.fillStyle = KC[k]; ctx.fillRect(X(q), y, Math.max(1, W * p - 1.5), 26); if (W * p > 34) text(ctx, nn(p), X(q + p / 2), y + 13.5, { size: 13, color: '#111216', weight: 650 }); } q += p; }); const good = Math.abs(q - 1) < 1e-6; text(ctx, nn(q), Math.max(X(q), X(1)) + 10, y + 13.5, { size: 15, align: 'left', weight: 700, color: good ? col.ok : col.E }); });
      ctx.strokeStyle = col.ink; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(X(1), 22); ctx.lineTo(X(1), 204); ctx.stroke(); ctx.setLineDash([]); text(ctx, 'probabilità totale 1', X(1), 11, { size: 13, color: col.ink2 });
    } });
    const lg = UI.legend(host, []), r3 = UI.row(host), kk = [0, 1, 2].map(k => UI.readout(r3, `$\\hat E_${k}$`)), r2 = UI.row(host), o1 = UI.readout(r2, '$\\sum_k\\hat E_k^\\dagger\\hat E_k$'), o2 = UI.readout(r2, 'Ordine scambiato: $\\sum_k\\hat E_k\\hat E_k^\\dagger$'); UI.button(r2, 'Fai tornare il conto', () => { const [a, b] = F[f].ok(); s1.set(a, true); s2.set(b, true); A = a; B = b; up(); }); const m = UI.text(host);
    const up = () => { const Ks = F[f].K(), G = total(Ks), { vals } = QM.eigH(G), hi = vals[0], lo = vals[1], good = Math.abs(hi - 1) < 1e-6 && Math.abs(lo - 1) < 1e-6; cv.redraw(); lg.innerHTML = Ks.map((_, k) => `<span><i style="background:${KC[k]}"></i>${UI.math(`probabilità del ramo ${k}, $\\lVert\\hat E_${k}|\\psi\\rangle\\rVert^2$`)}</span>`).join('');
      kk.forEach((o, k) => { o.el.style.display = Ks[k] ? '' : 'none'; if (Ks[k]) o.set(`$${QM.fmtMat(Ks[k])}$`); }); o1.set(`$${QM.fmtMat(G)}$`); o2.set(`$${QM.fmtMat(total(Ks.map(QM.dag)))}$`);
      m.set(good ? 'Il conto torna per tutti gli stati, non solo per questi quattro: la somma è l’identità. È un canale lecito.' : `Non è un canale: ${hi - lo < 5e-3 ? `la probabilità totale fa ${nn(hi)} per ogni stato in ingresso` : `secondo lo stato in ingresso, la probabilità totale va da ${nn(lo)} a ${nn(hi)}`}. Deve fare sempre 1.`); }; up();
  });

  /* ---------- 4. canale o impostore: positività e completa positività ---------- */
  Q.widget('c10-impostore', host => {
    let l = [1, -1, 1]; const fine = v => nn(v, v < -1e-6 && v > -0.0099 ? 4 : 2), P = [['Identità', [1, 1, 1]], ['Trasposizione', [1, -1, 1]], ['Antipodi', [-1, -1, -1]], ['Frittella', [1, 1, 0]], ['Palla ridotta', [0.6, 0.6, 0.6]]];
    const pr = UI.row(host), S = [QM.X, QM.Y, QM.Z], bell = [QM.bell.phiP, QM.bell.psiP, QM.bell.psiM, QM.bell.phiM];
    const map = A => QM.mscale(QM.madd(QM.mscale(QM.I, QM.trace(A)), ...S.map((s, j) => QM.mscale(s, QM.scale(QM.trace(QM.mm(s, A)), l[j])))), 0.5);  // estensione lineare a ogni matrice 2×2
    /* la mappa agisce sul primo qubit di |Φ+⟩: Σ map(|i⟩⟨j|) ⊗ |i⟩⟨j| / 2 */
    const joint = () => { const k = [QM.K0, QM.K1]; return QM.mscale(QM.madd(...[0, 1].flatMap(i => [0, 1].map(j => QM.kron(map(QM.outer(k[i], k[j])), QM.outer(k[i], k[j]))))), 0.5); };
    UI.seg(pr, { label: 'Mappe da esaminare', options: P.map(([t], v) => ({ v, t })), value: 1, onChange: v => { l = P[v][1].slice(); sl.forEach((s, j) => s.set(l[j], true)); up(); } });
    const [L, R] = UI.cols(host, 2); UI.h('p', 'note', L, 'Prova 1: il qubit è solo'); const b = Viz.bloch(L, { state: [0.48, 0.64, 0.6], size: 310, drag: true, pure: false, color: col.ink, label: 'La palla di Bloch e la sua immagine', onChange: () => up() });
    const aff = () => ({ t: [0, 0, 0], T: [[l[0], 0, 0], [0, l[1], 0], [0, 0, l[2]]] }); over(b, ctx => { mesh(ctx, b, aff(), col.A); spear(ctx, b, b.v.map((x, j) => x * l[j]), col.AB); });
    UI.h('p', 'note', R, UI.math('Prova 2: il qubit è metà di $|\\Phi^+\\rangle$. Autovalori della coppia dopo la mappa'));
    const cv = Viz.canvas(R, { label: 'Quattro autovalori dello stato della coppia', h: 300, draw(ctx, w, h) {
      const J = joint(), q = bell.map(v => QM.expect(J, v)), T = 22, B = h - 34, Y = v => B - (v + 0.6) / 1.7 * (B - T), s = Math.min(110, w / 4), x0 = (w - 4 * s) / 2; ctx.fillStyle = '#8f95a3'; ctx.fillRect(x0, Y(0), 4 * s, 1.5); text(ctx, '0', x0 + 3, Y(0) - 9, { size: 13, color: col.ink2, align: 'left' });
      q.forEach((v, i) => { const x = x0 + s * (i + 0.5), bw = s * 0.46, neg = v < -1e-6; ctx.fillStyle = neg ? col.E : col.A; ctx.beginPath(); ctx.roundRect(x - bw / 2, Math.min(Y(v), Y(0)), bw, Math.max(1.5, Math.abs(Y(v) - Y(0))), 3); ctx.fill(); text(ctx, fine(v), x, neg ? Y(v) + 12 : Y(v) - 11, { size: 15, weight: 680, color: neg ? col.E : col.ink }); text(ctx, ['1', 'σx', 'σy', 'σz'][i], x, h - 13, { size: 16, font: 'math' }); });
    } });
    const r = UI.row(host), sl = ['x', 'y', 'z'].map((a, j) => UI.slider(r, { label: `Fattore su ${a} ($\\lambda_${a}$)`, min: -1, max: 1, step: 0.01, value: l[j], onInput: v => { l[j] = v; up(); } })), m = UI.text(host);
    const up = () => { b.redraw(); cv.redraw(); const q = QM.eigH(joint()).vals, mn = q[3]; m.set(mn < -1e-6 ? `Prova 1 superata: la palla resta dentro la palla. Prova 2 fallita: un autovalore vale ${fine(mn)}, cioè una “probabilità” negativa. Nessun laboratorio può realizzare questa mappa.` : `Prove superate tutte e due: è un canale. I quattro numeri sono le probabilità con cui agiscono $\\id$, $\\hat\\sigma_x$, $\\hat\\sigma_y$, $\\hat\\sigma_z$.`); }; up();
  });

  /* ---------- 5. depolarizzante: un errore alla volta ---------- */
  Q.widget('c10-errori', host => {
    let p = 0.3, N = [0, 0, 0, 0], last = -1; const SG = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], NM = ['1', 'σx', 'σy', 'σz'], w4 = () => [1 - p, p / 3, p / 3, p / 3]; const [L, R] = UI.cols(host, 2);
    const b = Viz.bloch(L, { state: [0.6, 0, 0.8], drag: true, size: 350, color: col.ink, label: 'Stato in ingresso, stati dopo ogni errore e media', onChange: () => clr() }), im = k => b.v.map((x, j) => x * SG[k][j]), n = () => N.reduce((a, c) => a + c, 0), mean = () => [0, 1, 2].map(j => N.reduce((s, c, k) => s + c * im(k)[j], 0) / Math.max(1, n()));
    over(b, ctx => { const pred = onBloch(depol(p), b.v); [1, 2, 3].forEach(k => { const q = ball(ctx, b, im(k), k === last ? col.E : '#8f95a3', 4 + 9 * Math.sqrt(n() ? N[k] / n() : 0)); text(ctx, NM[k], q[0] + 17, q[1] + 11, { font: 'math', size: 14, halo: true, color: k === last ? col.E : col.ink2 }); }); if (last > 0) { const q = b.project(im(last)), o = b.project([0, 0, 0]); arrow(ctx, o[0], o[1], q[0], q[1], { color: col.E, width: 1.8, dash: [5, 4] }); }
      if (n()) spear(ctx, b, mean(), col.AB); const q = b.project(pred); ctx.strokeStyle = col.ok; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(q[0], q[1], 9, 0, TAU); ctx.stroke(); });
    UI.legend(L, [[col.ink, 'ingresso'], [col.E, 'ultimo qubit, se colpito'], [col.AB, 'media dei qubit'], [col.ok, 'previsione (cerchio)']]);
    UI.slider(R, { label: 'Probabilità di errore ($p$)', min: 0, max: 1, step: 0.01, value: p, color: col.AB, onInput: v => { p = v; clr(); } });
    const h = Viz.bars(R, { labels: NM, colors: [col.ink, '#c9ccd4', '#c9ccd4', '#c9ccd4'], h: 168, fmt: (f, i, k) => (k == null ? pct(f, 0) : String(k)), label: 'Quante volte è capitato ogni errore' });
    const r = UI.row(R), one = () => { last = QM.sample(w4()); N[last]++; }; UI.button(r, 'Manda un qubit', () => { one(); up(); }, true); UI.button(r, 'Mandane 500', () => { for (let i = 0; i < 500; i++) one(); last = -1; up(); }); UI.button(r, 'Azzera', () => clr());
    const r2 = UI.row(host), o1 = UI.readout(r2, 'Media osservata'), o2 = UI.readout(r2, 'Previsione $q\\,\\vec r$'), o3 = UI.readout(r2, 'Fattore $q=1-\\frac43p$'), m = UI.text(host), clr = () => { N = [0, 0, 0, 0]; last = -1; up(); };
    const up = () => { b.redraw(); h.set(w4(), n() ? N : null); o1.set(n() ? tri(mean()) : 'nessun qubit'); o2.set(tri(onBloch(depol(p), b.v))); o3.set(nn(1 - 4 * p / 3, 3)); m.set(last === 0 ? 'Questo qubit è passato intatto.' : last > 0 ? `Questo qubit ha fatto mezzo giro attorno all’asse ${'xyz'[last - 1]}. Resta uno stato puro, solo che tu non sai quale errore è capitato.` : n() && N[0] === n() ? `${n()} qubit, nessun errore: arrivano tutti nello stesso punto e la media resta sulla superficie.` : n() ? `${n()} qubit. Ognuno è ancora sulla superficie, ma la loro media è dentro la palla.` : 'I tre punti grigi sono i tre arrivi possibili dopo un errore.'); }; up();
  });

  /* ---------- 6. depolarizzante ripetuto ---------- */
  Q.widget('c10-ripeti', host => {
    let p = 0.1, n = 5; const q = () => 1 - 4 * p / 3, NX = 30, ln = k => { let r = [0, 0, 1]; for (let i = 0; i < k; i++) r = onBloch(depol(p), r); return r[2]; }, [L, R] = UI.cols(host, 2, 'c12');
    const cv = Viz.canvas(L, { label: 'Sezione della palla di Bloch che si restringe a ogni passaggio', h: w => Math.min(w, 300), draw(ctx, w, h) { const X = w / 2, Y = h / 2, S = Math.min(w, h) / 2 - 24; for (let k = 0; k <= n; k++) { const z = Math.abs(ln(k)); ctx.globalAlpha = k === n ? 1 : 0.16 + 0.35 * k / Math.max(1, n); ctx.strokeStyle = k === n ? col.A : k ? col.A : '#8f95a3'; ctx.lineWidth = k === n ? 2.4 : 1.2; ctx.beginPath(); ctx.arc(X, Y, Math.max(0.5, S * z), 0, TAU); ctx.stroke(); if (k === n) { ctx.globalAlpha = 0.15; ctx.fillStyle = col.A; ctx.fill(); } } ctx.globalAlpha = 1;
      const z = ln(n); if (Math.abs(z) > 0.03) arrow(ctx, X, Y, X, Y - S * z, { color: col.AB, width: 3.4, head: 12 }); else { ctx.fillStyle = col.AB; ctx.beginPath(); ctx.arc(X, Y, 6, 0, TAU); ctx.fill(); } text(ctx, '|0⟩', X, Y - S - 12, { font: 'math', size: 15 }); text(ctx, '|1⟩', X, Y + S + 13, { font: 'math', size: 15, color: col.ink2 }); } });
    const pl = Viz.plot(R, { x: [0, NX], y: [-1, 1], yt: [-1, -0.5, 0, 0.5, 1], xt: [0, 5, 10, 15, 20, 25, 30], xlabel: 'numero di passaggi n', ylabel: 'lunghezza del vettore, con il segno', h: 270, hover: false, legend: false, series: [], label: 'Lunghezza del vettore di Bloch dopo n passaggi' });
    const r = UI.row(host); const sp = UI.slider(r, { label: 'Errore a ogni passaggio ($p$)', min: 0, max: 1, step: 0.01, value: p, color: col.A, onInput: v => { p = v; up(); } }); UI.slider(r, { label: 'Passaggi ($n$)', min: 0, max: NX, step: 1, value: n, color: col.AB, onInput: v => { n = v; up(); } }); UI.button(r, '$p=\\frac34$', () => sp.set(0.75)); UI.button(r, '$p=1$', () => sp.set(1));
    const r2 = UI.row(host), o1 = UI.readout(r2, 'Fattore totale $q^n$'), o2 = UI.readout(r2, 'Probabilità di trovare ancora $|0\\rangle$'), o3 = UI.readout(r2, 'Come un solo canale con $p_n$'), m = UI.text(host);
    const up = () => { cv.redraw(); const z = ln(n); pl.update({ series: [{ pts: Array.from({ length: NX + 1 }, (_, k) => [k, ln(k)]), dots: true, r: 3.6, color: col.A }], marks: [{ x: n, y: z, color: col.AB }] }); o1.set(nn(z, 3)); o2.set(nn((1 + z) / 2, 3)); o3.set(nn(0.75 * (1 - z), 3));
      m.set(p === 0 ? 'Nessun rumore: il vettore non si accorcia mai.' : Math.abs(q()) < 1e-9 ? 'A $p=\\frac34$ basta un passaggio: tutto finisce al centro.' : q() < 0 ? 'Oltre $p=\\frac34$ il fattore è negativo: a ogni passaggio il vettore si ribalta, oltre ad accorciarsi.' : `Il vettore si dimezza ogni ${nn(Math.log(0.5) / Math.log(q()), 1)} passaggi. È un decadimento esponenziale.`); }; up();
  });

  /* ---------- 7. tre rumori a confronto sulla palla ---------- */
  Q.widget('c10-palla', host => {
    let c = 'dep', p = 0.3, n = 1; const CH = { rot: ['Rotazione', () => [QM.Rz(p * TAU)], 'Angolo del giro', v => nn(v * 360, 0) + '°'], dep: ['Depolarizzante', () => depol(p), 'Probabilità di errore $p$'], seg: ['Sfasamento', () => deph(p), 'Probabilità di cambio di segno $p$'], cad: ['Smorzamento', () => damp(p), 'Probabilità di caduta $\\gamma$'] }, [L, R] = UI.cols(host, 2);
    const b = Viz.bloch(L, { state: QM.ketBloch(rad(70), rad(72)), drag: true, size: 390, color: col.ink, label: 'La palla di Bloch deformata da un canale', onChange: () => up() });
    const AF = () => { const A = affine(CH[c][1]()); let T = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t = [0, 0, 0]; for (let i = 0; i < n; i++) { t = mul3(A.T, t).map((x, k) => x + A.t[k]); T = A.T.map(r => [0, 1, 2].map(j => r[0] * T[0][j] + r[1] * T[1][j] + r[2] * T[2][j])); } return { T, t }; }, path = () => { const P = [b.v.slice()], K = CH[c][1](); for (let i = 0; i < n; i++) P.push(onBloch(K, P[i])); return P; };
    over(b, ctx => { mesh(ctx, b, AF(), col.A); const P = path(); ctx.strokeStyle = col.AB; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]); ctx.beginPath(); P.forEach((v, i) => { const q = b.project(v); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke(); ctx.setLineDash([]); if (n > 1) P.slice(1, -1).forEach(v => ball(ctx, b, v, col.AB, 3.5)); spear(ctx, b, P[n], col.AB); });
    UI.legend(L, [[col.ink, 'stato in ingresso (trascinalo)'], [col.AB, 'stato in uscita'], [col.A, 'immagine di tutta la palla']]);
    UI.seg(R, { label: 'Che cosa succede al qubit', options: Object.entries(CH).map(([v, q]) => ({ v, t: q[0] })), value: c, onChange: v => { c = v; s.el.querySelector('label').innerHTML = UI.math(CH[v][2]); s.set(p, true); up(); } });
    const s = UI.slider(R, { label: CH.dep[2], min: 0, max: 1, step: 0.01, value: p, color: col.A, fmt: v => (CH[c][3] || (x => nn(x)))(v), onInput: v => { p = v; up(); } }); UI.slider(R, { label: 'Quante volte di seguito', min: 1, max: 20, step: 1, value: 1, color: col.AB, onInput: v => { n = v; up(); } });
    const r = UI.row(R), o1 = UI.readout(r, 'Ingresso'), o2 = UI.readout(r, 'Uscita'), r2 = UI.row(R), o3 = UI.readout(r2, 'Purezza in uscita'), o4 = UI.readout(r2, 'Semiassi dell’immagine'), m = UI.text(R);
    const segno = () => { const f = (1 - 2 * p) ** n; return p === 0 ? 'Nessun cambio di segno: la palla resta com’è.' : p === 1 ? `Con $p=1$ è la porta $\\hat\\sigma_z$ applicata ogni volta: mezzo giro attorno a z, nessuna coerenza persa.${n > 1 && n % 2 === 0 ? ' Dopo un numero pari di volte lo stato è quello di partenza.' : ''}` : Math.abs(f) < 0.005 ? 'Le coerenze sono sparite: della palla resta l’asse z.' : `L’asse z non si muove, tutto il resto ci si avvicina${f < 0 ? ' e fa mezzo giro attorno a z' : ''}: le probabilità di $|0\\rangle$ e $|1\\rangle$ restano, le coerenze si accorciano.`; };
    const up = () => { b.redraw(); const P = path(), v = P[n], A = AF(); o1.set(tri(b.v)); o2.set(tri(v)); o3.set(nn((1 + len(v) ** 2) / 2, 3)); const g = M(A.T.map(a => A.T.map(d => a[0] * d[0] + a[1] * d[1] + a[2] * d[2]))), ax = c === 'rot' ? [1, 1, 1] : [0, 1, 2].map(i => Math.sqrt(Math.max(0, g[i][i][0]))); o4.set(tri(ax));
      m.set({ rot: 'Un’unitaria gira la palla e non ne cambia la forma. Si può sempre annullare.', dep: p === 0 ? 'Nessun errore: la palla resta com’è.' : 'La palla si restringe uguale in ogni direzione, verso il centro.', seg: segno(), cad: p === 0 ? 'Nessuna caduta: la palla resta com’è.' : 'La palla si schiaccia verso $|0\\rangle$. Ripetendo, lo stato finale è $|0\\rangle$, che è puro: qui la purezza scende e poi risale.' }[c]); }; up();
  });

  /* ---------- 8. misura con accoppiamento regolabile ---------- */
  Q.widget('c10-debole', host => {
    let chi = 30, th = 90, rho, seq = [], tr = [], read = true; const Ms = () => { const c = rad(45 - chi / 2), s = rad(45 + chi / 2); return [dia(Math.cos(c), Math.cos(s)), dia(Math.sin(c), Math.sin(s))]; }, [L, R] = UI.cols(host, 2);
    const b = Viz.bloch(L, { state: [1, 0, 0], size: 340, label: 'Stato del qubit dopo ogni misura' }); UI.text(L, 'note').set('In giallo lo stato di A, con la scia delle misure precedenti.');
    const P = () => Ms().map(K => QM.trace(QM.mm(K, rho, QM.dag(K)))[0]);
    const cv = Viz.canvas(R, { label: 'I due stati possibili dell’ancilla e le probabilità dei due esiti', h: 208, draw(ctx, w) { const Rr = 74, X = 96, Y = 112; hands(ctx, X, Y, Rr, 45 - chi / 2, 45 + chi / 2, true); const p = P(), x0 = X + Rr + 62, W = Math.max(60, w - x0 - 60); text(ctx, 'esito della lancetta', x0, 44, { size: 13.5, color: col.ink2, align: 'left' }); p.forEach((q, k) => { const y = 66 + k * 52; ctx.fillStyle = '#26272c'; ctx.fillRect(x0 + 22, y, W, 28); ctx.fillStyle = k ? col.k1 : col.k0; ctx.fillRect(x0 + 22, y, Math.max(1, W * q), 28); text(ctx, String(k), x0 + 6, y + 14, { size: 17, font: 'math' }); text(ctx, nn(q), x0 + 22 + W + 6, y + 14, { size: 14, align: 'left' }); }); } });
    UI.legend(R, [[col.k0, 'ancilla se A è $|0\\rangle$'], [col.k1, 'ancilla se A è $|1\\rangle$']]);
    UI.slider(R, { label: 'Accoppiamento ($\\chi$)', min: 0, max: 90, step: 1, value: chi, unit: '°', color: col.AB, onInput: v => { chi = v; reset(); } }); UI.slider(R, { label: 'Stato iniziale ($\\theta$)', min: 0, max: 180, step: 1, value: th, unit: '°', onInput: v => { th = v; reset(); } });
    const r = UI.row(host), step = () => { const K = Ms(), p = P(); if (read) { const k = QM.sample(p); rho = QM.mscale(QM.mm(K[k], rho, QM.dag(K[k])), 1 / p[k]); seq.push(k); } else { rho = act(K, rho); seq.push('?'); } tr.push(QM.blochOf(rho)); };
    UI.button(r, 'Misura una volta', () => { step(); up(); }, true); UI.button(r, 'Altre 20 volte', () => { for (let i = 0; i < 20; i++) step(); up(); }); UI.button(r, 'Riparti', () => reset()); UI.toggle(r, { label: 'Leggo la lancetta', value: true, onChange: v => { read = v; reset(); } });
    UI.button(r, '500 storie complete', () => { if (chi < 5) return m.set('Con un accoppiamento così debole la lancetta non impara quasi nulla: servirebbero troppe misure. Aumenta $\\chi$.'); const e = Math.sin(rad(chi)); let up0 = 0, steps = 0; for (let i = 0; i < 500; i++) { let z = Math.cos(rad(th)), k = 0; while (Math.abs(z) < 0.999 && k < 20000) { const o = QM.sample([(1 + e * z) / 2, (1 - e * z) / 2]) ? -1 : 1; z = (z + o * e) / (1 + o * e * z); k++; } steps += k; up0 += z > 0; }
      m.set(`500 qubit misurati ognuno fino in fondo (in media ${nn(steps / 500, 0)} misure): ${up0} sono arrivati a $|0\\rangle$, cioè ${pct(up0 / 500)}. La regola di Born dava ${pct((1 + Math.cos(rad(th))) / 2)}.`); });
    const r2 = UI.row(host), o1 = UI.readout(r2, '$\\hat M_0$'), o2 = UI.readout(r2, '$\\hat M_1$'), o3 = UI.readout(r2, 'Stato di A'), o4 = UI.readout(r2, 'Purezza'), m = UI.text(host), reset = () => { rho = QM.outer(QM.ketBloch(rad(th), 0)); seq = []; tr = [QM.blochOf(rho)]; up(); };
    const up = () => { const v = QM.blochOf(rho), polo = th === 0 || th === 180; b.trail = tr.slice(-60); b.set(v); cv.redraw(); const K = Ms(); o1.set(`$${QM.fmtMat(K[0])}$`); o2.set(`$${QM.fmtMat(K[1])}$`); o3.set(tri(v)); o4.set(nn(QM.purity(rho), 3));
      m.set(!seq.length ? (chi === 0 ? 'Accoppiamento nullo: le due lancette coincidono e l’esito non dice niente su A.' : chi === 90 ? 'Accoppiamento massimo: lancette perpendicolari, è la misura proiettiva del capitolo 2.' : 'Le due lancette si sovrappongono in parte: un singolo esito è solo un indizio.') : read ? `${seq.length > 24 ? 'Ultimi 24 esiti' : 'Esiti'}: ${seq.slice(-24).join(' ')}. ${chi === 0 ? 'Lo stato non si muove: la lancetta non ha imparato niente.' : polo ? 'Lo stato era già a un polo e non si muove, qualunque sia l’esito.' : chi === 90 ? 'Un solo esito e lo stato è già a un polo: è la misura proiettiva.' : 'Lo stato resta puro e si sposta poco alla volta verso un polo.'}` : `${seq.length === 1 ? 'Una misura avvenuta' : seq.length + ' misure avvenute'} senza leggere: ${chi === 0 || polo ? 'lo stato non cambia.' : 'la freccia si ritira verso l’asse z e la purezza cala.'}`); }; reset();
  });

  /* ---------- 9. homework: lo strumento con tre posizioni ---------- */
  Q.widget('c10-lancetta', host => {
    let th = 90, src = 't', look = true, N = [0, 0, 0], pos = null, ang = 150; const KC = [col.k0, col.k1, col.violet], ket = () => (src === 't' ? [[Math.cos(rad(th / 2)), 0], [0, Math.sin(rad(th / 2))]] : src === 'm' ? QM.KM : QM.KP), PR = () => HW.map(K => QM.norm(QM.mv(K, ket())) ** 2), cond = k => QM.blochOf(QM.normalize(QM.mv(HW[k], ket())));
    const [L, R] = UI.cols(host, 2), b = Viz.bloch(L, { state: ket(), size: 340, color: col.ink, label: 'Stato di A prima e dopo la lettura della lancetta' }); over(b, ctx => { mesh(ctx, b, affine(HW), col.A); const p = PR(); if (look) { [0, 1, 2].forEach(k => { if (p[k] < 1e-6) return; const on = pos === k; if (on) spear(ctx, b, cond(k), KC[k]); const q = ball(ctx, b, cond(k), KC[k], on ? 8 : 6); text(ctx, String(k), q[0] + 14, q[1] + (k === 1 ? -12 : 10), { size: 15, weight: 700, color: KC[k], halo: true }); }); } else spear(ctx, b, onBloch(HW, b.v), col.AB); });
    UI.legend(L, [[col.ink, 'A prima'], [col.A, 'dove finisce la palla se non leggo']]);
    const AN = [150, 90, 30], cv = Viz.canvas(R, { label: 'Quadrante dello strumento con tre posizioni', h: 172, draw(ctx, w) { const X = w / 2, Y = 146, r = 112; ctx.strokeStyle = col.ink2; ctx.lineWidth = 1.6; ctx.fillStyle = '#141519'; ctx.beginPath(); ctx.arc(X, Y, r + 18, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); AN.forEach((a, k) => { const c = Math.cos(rad(a)), s = Math.sin(rad(a)); ctx.strokeStyle = KC[k]; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X + c * (r + 4), Y - s * (r + 4)); ctx.lineTo(X + c * (r + 16), Y - s * (r + 16)); ctx.stroke(); text(ctx, String(k), X + c * (r - 9), Y - s * (r - 9), { size: 18, weight: 700, color: look ? KC[k] : col.ink2 }); });
      if (look) arrow(ctx, X, Y, X + Math.cos(rad(ang)) * 82, Y - Math.sin(rad(ang)) * 82, { color: col.ink, width: 4, head: 14 }); else text(ctx, 'nessuno guarda', X, Y - 46, { size: 16, color: col.ink2 }); ctx.fillStyle = col.ink; ctx.beginPath(); ctx.arc(X, Y, 6, 0, TAU); ctx.fill(); } });
    const h = Viz.bars(R, { labels: ['0', '1', '2'], colors: KC, h: 160, fmt: (f, i, n) => (n == null ? pct(f) : String(n)), label: 'Probabilità e conteggi dei tre esiti' });
    const r = UI.row(host); UI.seg(r, { label: 'Stato di A in ingresso', options: [{ v: 't', t: 'homework, con $\\theta$' }, { v: 'm', t: '$|-\\rangle$' }, { v: 'p', t: '$|+\\rangle$' }], value: src, onChange: v => { src = v; clr(); } }); UI.slider(r, { label: 'Angolo $\\theta$', min: 0, max: 180, step: 1, value: th, unit: '°', onInput: v => { th = v; if (src === 't') clr(); } });
    const lp = UI.loop(cv.el, dt => { const g = AN[pos]; ang += (g - ang) * Math.min(1, dt * 12); if (Math.abs(g - ang) < 0.4) { ang = g; lp.stop(); } cv.redraw(); });
    const r2 = UI.row(host); UI.button(r2, 'Una prova', () => { pos = QM.sample(PR()); N[pos]++; if (UI.reduced) ang = AN[pos]; else lp.start(); up(); }, true); UI.button(r2, '1000 prove', () => { const p = PR(); for (let i = 0; i < 1000; i++) N[QM.sample(p)]++; pos = null; up(); }); UI.toggle(r2, { label: 'Leggo la lancetta', value: true, onChange: v => { look = v; pos = null; up(); } }); const o1 = UI.readout(r2, 'Autovalori di $\\hat\\rho_A$ se non leggo'), o2 = UI.readout(r2, 'Stato di A dopo'), m = UI.text(host), clr = () => { N = [0, 0, 0]; pos = null; ang = 150; up(); };
    const up = () => { b.set(ket()); cv.redraw(); const p = PR(), t = N[0] + N[1] + N[2]; h.set(p, t && look ? N : null); const e = QM.eigH(act(HW, QM.outer(ket()))).vals; o1.set(`${nn(e[0], 3)} e ${nn(e[1], 3)}`); o2.set(!look ? tri(onBloch(HW, b.v)) : pos == null ? 'dipende dall’esito' : tri(cond(pos)));
      m.set(!look ? 'Senza leggere, A è una miscela: la sua freccia è la media delle tre frecce possibili, pesata con le probabilità.' : pos == null ? `Previsione: ${p.map((q, k) => `esito ${k} con ${pct(q)}`).join(', ')}.` : `La lancetta segna ${pos}. ${pos === 2 ? 'Esito incerto: A resta in una sovrapposizione, ma è uno stato puro che sai scrivere.' : `A è in $|${pos}\\rangle$.`}`); }; up();
  });
})();
