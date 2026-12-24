/* Pannelli del capitolo 2: il qubit */
(function () {
  'use strict';
  const { col, text, arrow, phasor, phaseColor } = Viz, TAU = Math.PI * 2, rad = d => d * Math.PI / 180;
  const pct = p => (p * 100).toFixed(1).replace('.', ',') + '%';

  /* ---------- due lancette ---------- */
  Q.widget('c02-orologi', host => {
    const [L, R] = UI.cols(host, 2, 'c21');
    let th = 60, ph = 40, ga = 0; const amp = () => { const g = QM.cis(rad(ga)); return QM.ketBloch(rad(th), rad(ph)).map(z => QM.mul(z, g)); };
    const cv = Viz.canvas(L, { label: 'Ampiezze alfa e beta come lancette', h: w => Math.min(300, w * 0.52) + 62, draw(ctx, w, h) {
      const v = amp(), H = h - 62, r = Math.min(H / 2 - 22, w / 4 - 18), y = H / 2 + 6;
      ['α, ampiezza di |0⟩', 'β, ampiezza di |1⟩'].forEach((t, i) => { const x = w * (i ? 0.74 : 0.26); phasor(ctx, x, y, r, v[i]); text(ctx, t, x, 9, { size: 15, font: 'math' }); });
      const x0 = 4, W = w - 8, p0 = QM.abs2(v[0]), yb = h - 44; ctx.fillStyle = col.k0; ctx.beginPath(); ctx.roundRect(x0, yb, Math.max(0, W * p0 - 1), 24, 3); ctx.fill(); ctx.fillStyle = col.k1; ctx.beginPath(); ctx.roundRect(x0 + W * p0 + 1, yb, Math.max(0, W * (1 - p0) - 1), 24, 3); ctx.fill();
      if (p0 > 0.12) text(ctx, '|α|²', x0 + W * p0 / 2, yb + 12, { size: 14, color: '#111216', font: 'math' }); if (p0 < 0.88) text(ctx, '|β|²', x0 + W * (1 + p0) / 2, yb + 12, { size: 14, color: '#111216', font: 'math' }); text(ctx, '0', x0, h - 9, { size: 13, color: col.ink2, align: 'left' }); text(ctx, '1', x0 + W, h - 9, { size: 13, color: col.ink2, align: 'right' });
    } });
    const up = () => { const v = amp(); cv.redraw(); k.set(`$${QM.fmtKet(v)}$`); p0.set(pct(QM.abs2(v[0]))); p1.set(pct(QM.abs2(v[1]))); };
    UI.slider(R, { label: 'Quanto 0 e quanto 1 ($\\theta$)', min: 0, max: 180, step: 1, value: th, unit: '°', onInput: v => { th = v; up(); } });
    UI.slider(R, { label: 'Fase relativa ($\\phi$)', min: 0, max: 360, step: 1, value: ph, unit: '°', onInput: v => { ph = v; up(); } });
    UI.slider(R, { label: 'Fase globale ($\\gamma$)', min: 0, max: 360, step: 1, value: ga, unit: '°', onInput: v => { ga = v; up(); } });
    const row = UI.row(R), p0 = UI.readout(row, '$P_0=|\\alpha|^2$'), p1 = UI.readout(row, '$P_1=|\\beta|^2$'), k = UI.readout(host, 'Stato'); up();
  });

  /* ---------- macchina bra-ket ---------- */
  const S = [['0', QM.K0], ['1', QM.K1], ['+', QM.KP], ['-', QM.KM], ['{+i}', QM.KR], ['{-i}', QM.KL]], opt = f => S.map(([l], i) => ({ v: i, t: f(l) }));
  Q.widget('c02-braket', host => {
    let a = 2, b = 4, star = true; const row = UI.row(host);
    UI.seg(row, { label: 'La domanda (bra)', options: opt(l => `$\\langle${l}|$`), value: a, onChange: v => { a = v; up(); } }); UI.seg(row, { label: 'Lo stato (ket)', options: opt(l => `$|${l}\\rangle$`), value: b, onChange: v => { b = v; up(); } });
    UI.toggle(row, { label: 'Coniuga il vettore di sinistra', value: true, onChange: v => { star = v; up(); } });
    const calc = () => { const u = S[a][1].map(z => (star ? QM.conj(z) : z)), k = S[b][1]; return { u, k, t: u.map((z, i) => QM.mul(z, k[i])) }; };
    const cv = Viz.canvas(host, { label: 'Prodotto riga per colonna con le lancette', h: w => (w < 560 ? 430 : 236), draw(ctx, w, h) {
      const { u, k, t } = calc(), nar = w < 560, r = 27, cy = 118, step = nar ? w / 4.6 : 78, x0 = nar ? step * 0.7 : 46;
      const br = (x, y, hh, d) => { ctx.strokeStyle = col.ink2; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + d * 7, y - hh); ctx.quadraticCurveTo(x - d * 3, y, x + d * 7, y + hh); ctx.stroke(); };
      br(x0 - r - 10, cy, 36, 1); u.forEach((z, i) => phasor(ctx, x0 + i * step, cy, r, z)); br(x0 + step + r + 10, cy, 36, -1); text(ctx, star ? 'riga: φ coniugato' : 'riga: φ senza coniugare', x0 + step / 2, 20, { size: 15, font: 'math', color: star ? col.ink2 : col.E });
      const xk = x0 + step * 2 + (nar ? 4 : 18); br(xk - r - 10, cy, 74, 1); k.forEach((z, i) => phasor(ctx, xk, cy + (i ? 36 : -36), r, z)); br(xk + r + 10, cy, 74, -1); text(ctx, 'colonna: ψ', xk, 20, { size: 15, font: 'math', color: col.ink2 }); text(ctx, '=', xk + r + 32, cy, { size: 26, font: 'math' });
      /* somma testa-coda nel piano complesso */
      const X = nar ? w / 2 : Math.min(w - 128, xk + r + 60 + (w - xk - r - 60) / 2), Y = nar ? 326 : cy + 4, R = nar ? 84 : 88; ctx.strokeStyle = col.rule; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(X, Y, R, 0, TAU); ctx.moveTo(X - R - 12, Y); ctx.lineTo(X + R + 12, Y); ctx.moveTo(X, Y - R - 8); ctx.lineTo(X, Y + R + 8); ctx.stroke(); text(ctx, '1', X + R + 7, Y - 10, { size: 13, color: col.ink2, font: 'math' }); text(ctx, 'i', X + 9, Y - R - 7, { size: 13, color: col.ink2, font: 'math' });
      const p1 = [X + R * t[0][0], Y - R * t[0][1]], s = QM.add(t[0], t[1]), p2 = [X + R * s[0], Y - R * s[1]]; if (QM.abs(t[0]) > 1e-6) arrow(ctx, X, Y, p1[0], p1[1], { color: col.k0, width: 3.2 }); if (QM.abs(t[1]) > 1e-6) arrow(ctx, p1[0], p1[1], p2[0], p2[1], { color: col.k1, width: 3.2 });
      if (QM.abs(s) > 1e-6) arrow(ctx, X, Y, p2[0], p2[1], { color: col.AB, width: 2, dash: [5, 4] }); else { ctx.fillStyle = col.AB; ctx.beginPath(); ctx.arc(X, Y, 6, 0, TAU); ctx.fill(); }
    } });
    UI.legend(host, [[col.k0, 'primo prodotto, $c^*\\alpha$'], [col.k1, 'secondo prodotto, $d^*\\beta$'], [col.AB, 'somma: il prodotto scalare']]);
    const r = UI.row(host), o1 = UI.readout(r, 'Prodotto scalare'), o2 = UI.readout(r, 'Modulo al quadrato'), m = UI.text(host);
    const up = () => { cv.redraw(); const { t } = calc(), s = QM.add(t[0], t[1]), q = QM.abs2(s); o1.set(`$\\langle${S[a][0]}|${S[b][0]}\\rangle=${QM.fmtC(s)}$`); o2.set(QM.it(q.toFixed(2)).replace('{,}', ','));
      m.set(!star ? (a === b && q < 0.99 ? 'Senza coniugato uno stato non ha più lunghezza 1 rispetto a se stesso: il conto non ha senso fisico.' : 'Senza coniugato la ricetta è sbagliata, anche quando per caso il numero torna.') : a === b ? 'Stesso stato: somiglianza massima.' : q < 1e-9 ? 'Stati ortogonali: perfettamente distinguibili.' : 'Somiglianza parziale: nessuna misura li distingue con certezza.'); }; up();
  });

  /* ---------- base ruotabile nel piano reale ---------- */
  Q.widget('c02-base', host => {
    const [L, R] = UI.cols(host, 2); let s = rad(45), b = 0, N = [0, 0], fl = 0; const P = () => { const c = Math.cos(s - rad(b)); return [c * c, 1 - c * c]; };
    const cv = Viz.canvas(L, { label: 'Stato e base di misura nel piano reale', h: w => Math.min(w, 390), draw(ctx, w, h) {
      const X = w / 2, Y = h / 2, Rr = Math.min(w, h) / 2 - 34, pt = (a, r = 1) => [X + Rr * r * Math.cos(a), Y - Rr * r * Math.sin(a)], B = rad(b), c0 = Math.cos(s - B), c1 = Math.sin(s - B); ctx.strokeStyle = '#5a5e6b'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(X, Y, Rr, 0, TAU); ctx.stroke();
      ctx.strokeStyle = col.rule; ctx.beginPath(); ctx.moveTo(X - Rr, Y); ctx.lineTo(X + Rr, Y); ctx.moveTo(X, Y - Rr); ctx.lineTo(X, Y + Rr); ctx.stroke(); text(ctx, '|0⟩', X + Rr + 17, Y, { font: 'math', color: col.ink2, size: 14 }); text(ctx, '|1⟩', X, Y - Rr - 15, { font: 'math', color: col.ink2, size: 14 });
      const tip = pt(s), sq = (a, k, c) => { const q = pt(a, k), n = [-(q[1] - Y), q[0] - X], sg = Math.sign((tip[0] - X) * n[0] + (tip[1] - Y) * n[1]) || 1; ctx.fillStyle = c; ctx.globalAlpha = 0.26; ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0] - sg * n[0], q[1] - sg * n[1]); ctx.lineTo(X - sg * n[0], Y - sg * n[1]); ctx.fill(); ctx.globalAlpha = 1; };
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); sq(B, c0, col.k0); sq(B + Math.PI / 2, c1, col.k1); ctx.restore();
      [[B, col.k0, 'ϕ₀'], [B + Math.PI / 2, col.k1, 'ϕ₁']].forEach(([a, c, t]) => { const p = pt(a), q = pt(a + Math.PI); ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(X, Y); ctx.stroke(); ctx.globalAlpha = 1; arrow(ctx, X, Y, p[0], p[1], { color: c, width: 2.4 }); const l = pt(a, 0.86); text(ctx, t, l[0] + 13 * Math.sin(a) + 4, l[1] + 13 * Math.cos(a), { color: c, size: 15, font: 'math', halo: true }); });
      ctx.setLineDash([5, 4]); ctx.strokeStyle = col.ink; ctx.lineWidth = 1.4; [[B, c0], [B + Math.PI / 2, c1]].forEach(([a, k]) => { const q = pt(a, k); ctx.beginPath(); ctx.moveTo(tip[0], tip[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }); ctx.setLineDash([]);
      arrow(ctx, X, Y, tip[0], tip[1], { color: col.AB, width: 4, head: 13 }); ctx.fillStyle = col.AB; ctx.strokeStyle = col.bench; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tip[0], tip[1], 8, 0, TAU); ctx.fill(); ctx.stroke(); const t = pt(s, 1.12); text(ctx, 'ψ', t[0], t[1], { color: col.AB, size: 17, font: 'math', halo: true });
    } });
    cv.pointer((k, x, y) => { const X = cv.w / 2, Y = cv.h / 2, a = Math.atan2(Y - y, x - X), Rr = Math.min(cv.w, cv.h) / 2 - 34, near = Math.hypot(x - X - Rr * Math.cos(s), y - Y + Rr * Math.sin(s)) < 34; if (k === 'hover') cv.el.style.cursor = near ? 'grab' : 'default'; if (k === 'down') return near; if (k === 'move') { s = a; for (let q = -4; q <= 4; q++) if (Math.abs(a - q * Math.PI / 4) < 0.035) s = q * Math.PI / 4; ss.set(Math.round(s * 1800 / Math.PI) / 10, true); clr(); } });
    const ss = UI.slider(R, { label: 'Direzione dello stato', min: -180, max: 180, step: 0.5, digits: 1, value: 45, unit: '°', color: col.AB, onInput: v => { s = rad(v); clr(); } }), bs = UI.slider(R, { label: 'Rotazione della base', min: -90, max: 90, step: 1, value: 0, unit: '°', color: col.k0, onInput: v => { b = v; clr(); } });
    const r1 = UI.row(R); UI.button(r1, 'Stato $|+\\rangle$', () => ss.set(45)); UI.button(r1, 'Base a 0°', () => bs.set(0)); UI.button(r1, 'Base a 45°', () => bs.set(45));
    const h = Viz.bars(R, { labels: ['ϕ₀', 'ϕ₁'], colors: [col.k0, col.k1], h: 160, fmt: (f, i, n) => (n == null ? pct(f) : `${n}`) }), r2 = UI.row(R), go = n => { const p = P(); for (let i = 0; i < n; i++) N[QM.sample(p)]++; up(); };
    UI.button(r2, 'Misura una copia', () => go(1), true); UI.button(r2, 'Misurane 100', () => go(100)); const m = UI.text(R), clr = () => { N = [0, 0]; up(); };
    const up = () => { const p = P(), n = N[0] + N[1]; cv.redraw(); h.set(p, n ? N : null); m.set(n ? `${n} ${n === 1 ? 'copia misurata' : 'copie misurate'}. Previsione: ${pct(p[0])} e ${pct(p[1])}. Osservato: ${pct(N[0] / n)} e ${pct(N[1] / n)}.` : `Previsione: ${pct(p[0])} e ${pct(p[1])}.`); }; up();
  });

  /* ---------- Stern–Gerlach in catena ---------- */
  Q.widget('c02-sg', host => {
    let mode = 'zxz', join = false, th = 60, parts = [], cnt = {}, tot = 0; const SG = { z: [QM.K0, QM.K1], x: [QM.KP, QM.KM] }, sym = { z: ['↑', '↓'], x: ['→', '←'] };
    /* probabilità esatte: ramo tenuto = esito 0 di ogni magnete intermedio */
    const stages = () => mode.split(''), calc = () => { let v = QM.ketBloch(rad(th), 0), w = 1; const st = stages(); return st.map((a, i) => { const am = SG[a].map(b => QM.inner(b, v)), p = am.map(QM.abs2), last = i === st.length - 1, mid = join && a === 'x' && !last, r = { a, p, w, mid, last }; if (!mid && !last) { w *= p[0]; v = SG[a][0]; } return r; }); };
    const lay = (w, n) => { const m = 54, d = (w - m - 74) / n; return Array.from({ length: n }, (_, i) => m + d * (i + 0.42)); };
    const cv = Viz.canvas(host, { label: 'Catena di magneti di Stern–Gerlach', h: 236, draw(ctx, w, h) {
      const c = calc(), xs = lay(w, c.length), Y = h / 2, dy = 62, bw = Math.min(64, (w - 120) / c.length * 0.44), fs = w < 520 ? 12.5 : 14; let x = 16; text(ctx, 'sorgente', 4, Y - 30, { size: 13, color: col.ink2, align: 'left' }); ctx.fillStyle = '#0c0d0f'; ctx.strokeStyle = '#6c7080'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(4, Y - 17, 26, 34, 3); ctx.fill(); ctx.stroke(); x = 30;
      const beam = (x0, y0, x1, y1, p) => { ctx.strokeStyle = `rgba(255,214,150,${0.12 + 0.7 * p})`; ctx.lineWidth = 1.5 + 5 * p; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
      c.forEach((s, i) => { const X = xs[i], nx = i < c.length - 1 ? xs[i + 1] - bw / 2 : w - 70, k = X + bw / 2, g = Math.min(56, (nx - k) * 0.6), lb = j => (s.w < 1e-9 ? '–' : pct(s.p[j]).replace(',0', '')); beam(x, Y, X - bw / 2, Y, s.w);
        if (s.mid) { [-1, 1].forEach((d, j) => { beam(k, Y, k + g * 0.45, Y + d * 30, s.w * s.p[j]); beam(k + g * 0.45, Y + d * 30, nx - g * 0.45, Y + d * 30, s.w * s.p[j]); beam(nx - g * 0.45, Y + d * 30, nx, Y, s.w * s.p[j]); }); text(ctx, 'nessuno guarda', (k + nx) / 2, Y + 54, { size: 13, color: col.ink2 }); }
        else if (s.last) { [-1, 1].forEach((d, j) => { beam(k, Y, w - 64, Y + d * dy, s.w * s.p[j]); ctx.fillStyle = j ? col.k1 : col.k0; ctx.beginPath(); ctx.roundRect(w - 60, Y + d * dy - 19, 6, 38, 2); ctx.fill(); text(ctx, sym[s.a][j], w - 38, Y + d * dy - 9, { size: 18 }); text(ctx, lb(j), w - 26, Y + d * dy + 13, { size: 13.5, weight: 650 }); }); }
        else { beam(k, Y, k + g, Y, s.w * s.p[0]); beam(k + g, Y, nx, Y, s.w * s.p[0]); beam(k, Y, k + g, Y + dy, s.w * s.p[1]); ctx.fillStyle = '#6c7080'; ctx.beginPath(); ctx.roundRect(k + g, Y + dy - 16, 7, 32, 2); ctx.fill(); text(ctx, `${sym[s.a][0]} ${lb(0)}`, (k + nx) / 2, Y - 15, { size: fs, halo: true }); text(ctx, `${sym[s.a][1]} ${lb(1)}`, k + g + 3, Y + dy + 29, { size: fs, color: col.ink2 }); }
        ctx.fillStyle = '#2b2d34'; ctx.strokeStyle = s.a === 'z' ? col.k0 : col.B; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(X - bw / 2, Y - 34, bw, 68, 4); ctx.fill(); ctx.stroke(); text(ctx, 'SG', X, Y - 11, { size: 15, weight: 700 }); text(ctx, s.a, X, Y + 11, { size: 19, font: 'math' }); x = nx; });
      parts.forEach(p => { const q = pos(p, w, h); ctx.fillStyle = '#fff0cc'; ctx.beginPath(); ctx.arc(q[0], q[1], 4, 0, TAU); ctx.fill(); if (q[2]) { ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(q[0], q[2], 4, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; } });
    } });
    /* percorso di una particella: lista di punti; nei tratti "nessuno guarda" si disegnano entrambi i cammini */
    const path = (o, w, h) => { const c = calc(), xs = lay(w, c.length), Y = h / 2, dy = 62, bw = Math.min(64, (w - 120) / c.length * 0.44), P = [[30, Y]]; for (let i = 0; i < c.length; i++) { const X = xs[i], nx = i < c.length - 1 ? xs[i + 1] - bw / 2 : w - 70, k = X + bw / 2, g = Math.min(56, (nx - k) * 0.6); P.push([k, Y]); if (c[i].mid) { P.push([k + g * 0.45, Y - 30, 1], [nx - g * 0.45, Y - 30, 1], [nx, Y]); continue; } if (c[i].last) { P.push([w - 62, Y + (o[i] ? dy : -dy)]); break; } if (o[i]) { P.push([k + g, Y + dy]); break; } P.push([nx, Y]); } return P; };
    const pos = (p, w, h) => { const P = path(p.o, w, h), D = P.slice(1).map((q, i) => Math.hypot(q[0] - P[i][0], q[1] - P[i][1])); let s = p.s * w; for (let i = 0; i < D.length; i++) { if (s <= D[i]) { const u = s / D[i], y = Viz.lerp(P[i][1], P[i + 1][1], u); return [Viz.lerp(P[i][0], P[i + 1][0], u), y, (P[i][2] || P[i + 1][2]) ? h - y : 0]; } s -= D[i]; } p.done = true; return [...P[P.length - 1]].slice(0, 2); };
    const loop = UI.loop(cv.el, dt => { parts.forEach(p => { p.s += dt * 0.55; pos(p, cv.w, cv.h); }); parts.filter(p => p.done).forEach(rec); parts = parts.filter(p => !p.done); cv.redraw(); if (!parts.length) loop.stop(); });
    const draw1 = () => calc().map(s => (s.mid ? null : QM.sample(s.p))), key = o => { const st = stages(); let k = ''; for (let i = 0; i < o.length; i++) { if (o[i] == null) continue; if (i === o.length - 1) return 'fine' + o[i]; if (o[i]) return 'perso'; } return k; }, rec = p => { const k = key(p.o); cnt[k] = (cnt[k] || 0) + 1; tot++; show(); };
    const row = UI.row(host); UI.seg(row, { label: 'Catena di magneti', options: [{ v: 'zz', t: 'z, z' }, { v: 'zx', t: 'z, x' }, { v: 'zxz', t: 'z, x, z' }], value: mode, onChange: v => { mode = v; J.el.style.visibility = v === 'zxz' ? '' : 'hidden'; clr(); } }); UI.slider(row, { label: 'Direzione dello spin all’ingresso ($\\theta$)', min: 0, max: 180, step: 1, value: th, unit: '°', onInput: v => { th = v; clr(); } });
    const r2 = UI.row(host); UI.button(r2, 'Lancia 20 atomi', () => { for (let i = 0; i < 20; i++) parts.push({ o: draw1(), s: -i * 0.07 }); parts.forEach(p => { if (p.s < 0) p.s = p.s; }); loop.start(); }, true); UI.button(r2, 'Lanciane 1000 subito', () => { for (let i = 0; i < 1000; i++) { const k = key(draw1()); cnt[k] = (cnt[k] || 0) + 1; } tot += 1000; show(); }); const J = UI.toggle(r2, { label: 'Ricongiungi i fasci x senza guardare', onChange: v => { join = v; clr(); } }); const m = UI.text(host);
    const show = () => { const a = sym[stages().at(-1)], u = cnt.fine0 || 0, d = cnt.fine1 || 0; m.set(tot ? `${tot} atomi: ${cnt.perso || 0} fermati dagli schermi, ${u} arrivati ${a[0]}, ${d} arrivati ${a[1]}. ${u + d ? `Tra quelli arrivati in fondo, ${a[0]} è il ${pct(u / (u + d))}.` : th === 180 ? 'Il primo magnete li manda tutti contro lo schermo: in fondo non arriva nessuno.' : 'Per ora nessuno è arrivato in fondo.'}` : 'Le percentuali accanto a ogni magnete si riferiscono al fascio che entra in quel magnete.'); }, clr = () => { parts = []; cnt = {}; tot = 0; show(); cv.redraw(); }; clr();
  });

  /* ---------- fasi: stesso stato o no ---------- */
  Q.widget('c02-fasi', host => {
    const s = Math.SQRT1_2, i = [0, 1], C = (a, b) => [QM.scale(QM.C(a), s), QM.scale(QM.C(b), s)], t = '\\tfrac{1}{\\sqrt2}';
    const E = [['|0\\rangle', QM.K0, '-|0\\rangle', QM.vscale(QM.K0, -1)], ['|1\\rangle', QM.K1, 'i|1\\rangle', QM.vscale(QM.K1, i)], [`${t}(|0\\rangle+|1\\rangle)`, C(1, 1), `${t}(-|0\\rangle+i|1\\rangle)`, C(-1, i)], [`${t}(|0\\rangle-|1\\rangle)`, C(1, -1), `${t}(|1\\rangle-|0\\rangle)`, C(-1, 1)], [`${t}(|0\\rangle+i|1\\rangle)`, C(1, i), `${t}(i|0\\rangle-|1\\rangle)`, C(i, -1)], [`${t}(|0\\rangle-|1\\rangle)`, C(1, -1), `${t}(|0\\rangle+|1\\rangle)`, C(1, 1)], [`${t}(|+\\rangle-|-\\rangle)`, QM.K1, '|0\\rangle', QM.K0]];
    const B = { z: ['0', '1', QM.K0, QM.K1], x: ['+', '-', QM.KP, QM.KM], y: ['{+i}', '{-i}', QM.KR, QM.KL] }; let k = 0, ans = null, ba = 'z';
    const tab = UI.seg(UI.row(host), { label: 'Coppia', options: 'abcdefg'.split('').map((l, v) => ({ v, t: l })), value: 0, onChange: v => { k = v; ans = null; show(); } }), cols = UI.cols(host, 2), cv = cols.map((c, j) => ({ t: UI.readout(c, j ? 'Secondo stato' : 'Primo stato'), a: Viz.amps(c, { labels: ['0', '1'], colors: [col.k0, col.k1] }), h: null, c }));
    const r = UI.row(host); UI.button(r, 'È lo stesso stato', () => { ans = true; show(); }); UI.button(r, 'Sono stati diversi', () => { ans = false; show(); }); const m = UI.text(host), more = UI.h('div', '', host);
    const show = () => { const e = E[k], same = Math.abs(QM.abs(QM.inner(e[1], e[3])) - 1) < 1e-9; cv[0].t.set(`$${e[0]}$`); cv[1].t.set(`$${e[2]}$`); cv[0].a.set(e[1]); cv[1].a.set(e[3]); more.textContent = ''; if (ans == null) return m.set('Confronta le lancette: se una coppia si ottiene dall’altra girando tutto dello stesso angolo, lo stato è lo stesso.');
      const f = QM.arg(QM.inner(e[1], e[3])) * 180 / Math.PI; if (same) return m.set(`${ans ? 'Giusto.' : 'No.'} Il secondo è il primo moltiplicato per una fase globale di ${Math.round(f)}°. Nessuna misura li distingue.`); m.set(`${ans ? 'No, sono diversi.' : 'Giusto.'} La differenza è nella fase relativa o nei moduli. In quale base si vede?`);
      UI.seg(UI.row(more), { label: 'Misura entrambi nella base', options: Object.entries(B).map(([v, q]) => ({ v, t: `$|${q[0]}\\rangle,|${q[1]}\\rangle$` })), value: ba, onChange: v => { ba = v; out(); } }); const g = UI.cols(more, 2), hs = g.map(c => UI.h('div', '', c)), mm = UI.text(more);
      const out = () => { const q = B[ba], ps = [e[1], e[3]].map(v => [q[2], q[3]].map(b => QM.abs2(QM.inner(b, v)))); hs.forEach((d, j) => { d.textContent = ''; Viz.bars(d, { labels: [q[0], q[1]].map(l => `|${l.replace(/[{}]/g, '').replace('-', '−')}⟩`), colors: [col.k0, col.k1], h: 140 }).set(ps[j]); }); const dif = Math.abs(ps[0][0] - ps[1][0]); mm.set(dif > 0.99 ? 'Questa base li distingue con certezza.' : dif > 1e-9 ? 'Questa base li distingue solo statisticamente, ripetendo la misura su molte copie.' : 'Stesse probabilità: in questa base la differenza è invisibile.'); }; out(); }; show();
  });

  /* ---------- sfera di Bloch ---------- */
  Q.widget('c02-bloch', host => {
    const [L, R] = UI.cols(host, 2); let ga = 0, ax = 'z'; const N = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], n: [Math.SQRT1_2, 0, Math.SQRT1_2] }, nm = { x: ['+', '-'], y: ['{+i}', '{-i}'], z: ['0', '1'], n: ['{+\\hat n}', '{-\\hat n}'] };
    const b = Viz.bloch(L, { state: QM.ketBloch(rad(60), rad(40)), drag: true, size: 400, onChange: () => { m.set(''); up(true); } });
    const S1 = UI.slider(R, { label: 'Angolo dal polo nord $\\theta$', min: 0, max: 180, step: 1, value: 60, unit: '°', color: col.AB, onInput: () => fromS() }), S2 = UI.slider(R, { label: 'Longitudine $\\phi$', min: 0, max: 359, step: 1, value: 40, unit: '°', color: col.AB, onInput: () => fromS() }), S3 = UI.slider(R, { label: 'Fase globale $\\gamma$', min: 0, max: 360, step: 1, value: 0, unit: '°', onInput: v => { ga = v; up(); } });
    const fromS = () => { b.v = QM.blochOf(QM.ketBloch(rad(S1.value), rad(S2.value))); m.set(''); up(); }, am = Viz.amps(R, { labels: ['0', '1'], colors: [col.k0, col.k1] }), k = UI.readout(R, 'Stato');
    const row = UI.row(host); UI.seg(row, { label: 'Direzione di misura', options: [{ v: 'z', t: '$z$' }, { v: 'x', t: '$x$' }, { v: 'y', t: '$y$' }, { v: 'n', t: 'a metà tra $x$ e $z$' }], value: ax, onChange: v => { ax = v; up(); } }); const p0 = UI.readout(row, ''), p1 = UI.readout(row, ''); UI.button(row, 'Misura', () => { const n = N[ax], p = (1 + dot(n, b.v)) / 2, o = Math.random() < p ? 1 : -1, q = o > 0 ? p : 1 - p, e = n.map(t => t * o + 0); b.trail = [b.v.slice(), e]; b.v = e.slice(); up(true); m.set(`Esito: $|${nm[ax][o > 0 ? 0 : 1]}\\rangle$, che aveva probabilità ${pct(q)}. ${q > 0.9995 ? 'Lo stato era già lì e non si è mosso.' : 'Lo stato è saltato lì. Misura di nuovo: otterrai lo stesso esito.'}`); }, true); const m = UI.text(host), dot = (u, v) => u.reduce((s, x, i) => s + x * v[i], 0);
    const up = sync => { const { th, ph } = Viz.angles(b.v); if (sync) { S1.set(Math.round(th * 180 / Math.PI), true); S2.set(Math.round(ph * 180 / Math.PI) % 360, true); } if (!b._keep) b.trail = b.trail.length && Math.hypot(...b.trail[b.trail.length - 1].map((x, i) => x - b.v[i])) < 1e-6 ? b.trail : []; const n = N[ax], h = dot(n, b.v), v = QM.vscale(QM.ketBloch(th, ph), QM.cis(rad(ga))); b.extra = [{ v: n, color: col.A, line: true }, { v: n.map(t => t * h), color: '#ffffff', dot: true }]; b.redraw(); am.set(v); k.set(`$${QM.fmtKet(v)}$`); const p = (1 + h) / 2; p0.label(`$P(${nm[ax][0].replace(/[{}]/g, '')})$`); p1.label(`$P(${nm[ax][1].replace(/[{}]/g, '')})$`); p0.set(pct(p)); p1.set(pct(1 - p)); }; up();
  });
})();
