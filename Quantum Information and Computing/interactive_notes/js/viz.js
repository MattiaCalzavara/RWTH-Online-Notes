/* viz.js: componenti grafici condivisi (tela, sfera di Bloch, ampiezze, matrici, grafici, istogrammi). Richiede qm.js, core.js, ui.js. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg', TAU = Math.PI * 2;
  /* A = Alice / canale 1, B = Bob / canale 2, AB = coincidenze (i colori del software dei conteggi in laboratorio), E = Eve / errore,
     k0 = |0>, k1 = |1>. Non usarli per altro. */
  const col = { bench: '#1c1d21', bench2: '#292a30', rule: '#3a3c44', hole: '#101114', ink: '#eceef1', ink2: '#a9adb8', A: '#66dbd8', B: '#cf5bd6', AB: '#f0d64e', E: '#f0563f', k0: '#5b9dff', k1: '#f58a3c', ok: '#5cc48d', violet: '#9a7bff' };
  const phaseColor = (f, l = 66, s = 78) => `hsl(${(((f / TAU) * 360) % 360 + 360) % 360} ${s}% ${l}%)`;
  const MATH = '"KaTeX_Main","KaTeX_Math",Literata,serif', SANS = 'Atkinson,system-ui,sans-serif';
  const svg = (tag, at = {}, p, txt) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; p && p.append(e); return e; };
  const newSvg = (p, w, h, label) => { const s = svg('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img' }, p); if (label) s.setAttribute('aria-label', label); return s; };
  const plain = v => String(+v.toFixed(3)).replace('.', ',').replace('-', '−');                    // 0.75 -> 0,75
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  /* Tela nitida e adattiva. h = altezza in px, oppure ratio = altezza/larghezza (con hmax). draw(ctx, w, h) in px CSS. */
  function canvas(p, { h = 300, ratio, hmax = 9999, draw, label = '', touch }) {
    const el = document.createElement('canvas'), ctx = el.getContext('2d'); el.setAttribute('role', 'img'); el.setAttribute('aria-label', label); el.style.width = '100%'; if (touch) el.style.touchAction = touch; p.append(el);
    const o = { el, ctx, w: 0, h: 0, draw, redraw() { if (!o.w) return; const r = o.dpr; ctx.setTransform(r, 0, 0, r, 0, 0); ctx.clearRect(0, 0, o.w, o.h); ctx.lineCap = ctx.lineJoin = 'round'; o.draw && o.draw(ctx, o.w, o.h); },
      /* puntatore: cb(tipo, x, y, evento), tipo = down|move|up|hover|leave. Se cb('down') ritorna true il trascinamento viene catturato */
      pointer(cb) { let drag = false; const xy = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
        el.addEventListener('pointerdown', e => { drag = !!cb('down', ...xy(e), e); if (drag) { try { el.setPointerCapture(e.pointerId); } catch { /* puntatore già rilasciato */ } e.preventDefault(); } });
        el.addEventListener('pointermove', e => cb(drag ? 'move' : 'hover', ...xy(e), e));
        el.addEventListener('pointerup', e => { if (drag) { drag = false; cb('up', ...xy(e), e); } }); el.addEventListener('pointercancel', e => { if (drag) { drag = false; cb('up', ...xy(e), e); } });
        el.addEventListener('pointerleave', e => { if (!drag) cb('leave', ...xy(e), e); });
        el.addEventListener('touchstart', e => { if (drag) e.preventDefault(); }, { passive: false }); } };
    const fit = () => { const w = Math.round(el.clientWidth || p.clientWidth); if (!w) return; const H = Math.round(ratio ? Math.min(hmax, w * ratio) : typeof h === 'function' ? h(w) : h), r = Math.min(3, devicePixelRatio || 1); if (w === o.w && H === o.h && r === o.dpr) return; o.w = w; o.h = H; o.dpr = r; el.width = w * r; el.height = H * r; el.style.height = H + 'px'; o.redraw(); };
    o.refit = () => { o.w = 0; fit(); }; new ResizeObserver(fit).observe(el); queueMicrotask(fit); document.fonts && document.fonts.ready.then(() => o.redraw()); return o;
  }
  /* testo su tela. font: 'math' per |ψ⟩ e simboli, 'sans' per etichette */
  function text(ctx, s, x, y, { size = 15, color = col.ink, align = 'center', base = 'middle', font = 'sans', weight = 500, halo } = {}) {
    ctx.font = `${font === 'math' ? 400 : weight} ${font === 'math' ? size * 1.12 : size}px ${font === 'math' ? MATH : SANS}`; ctx.textAlign = align; ctx.textBaseline = base;
    if (halo) { ctx.strokeStyle = halo === true ? col.bench : halo; ctx.lineWidth = 4; ctx.strokeText(s, x, y); } ctx.fillStyle = color; ctx.fillText(s, x, y);
  }
  function arrow(ctx, x0, y0, x1, y1, { color = col.ink, width = 2, head = 9, dash } = {}) {
    const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), k = Math.min(head, L * 0.6); ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(a) * k * 0.8, y1 - Math.sin(a) * k * 0.8); ctx.stroke(); ctx.setLineDash([]);
    if (L > 1) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - k * Math.cos(a - 0.42), y1 - k * Math.sin(a - 0.42)); ctx.lineTo(x1 - k * Math.cos(a + 0.42), y1 - k * Math.sin(a + 0.42)); ctx.fill(); }
  }
  /* disco di fase: raggio = modulo (1 -> R), lancetta e tinta = fase */
  function phasor(ctx, x, y, R, z, { ring = true } = {}) {
    const m = QM.abs(z), f = QM.arg(z); if (ring) { ctx.strokeStyle = col.rule; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); }
    if (m < 1e-3) return; ctx.fillStyle = phaseColor(f); ctx.beginPath(); ctx.arc(x, y, R * m, 0, TAU); ctx.fill(); ctx.strokeStyle = '#111216'; ctx.lineWidth = Math.max(1.4, R * 0.09); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + R * m * Math.cos(f), y - R * m * Math.sin(f)); ctx.stroke();
  }

  /* ---------- sfera di Bloch ----------
     const b = Viz.bloch(host, {state: ket|rho|[x,y,z], labels:'ket'|'pol'|'spin'|'axes', drag:true, onChange(v){}, size:340})
     b.set(state) ; b.v = vettore ; b.trail = [[x,y,z],...] ; b.extra = [{v,color,label,dash,line}] ; b.planes = [{n:[..],color}] ; b.redraw() */
  const LAB = { ket: ['|+⟩', '|−⟩', '|+i⟩', '|−i⟩', '|0⟩', '|1⟩'], pol: ['|D⟩', '|A⟩', '|R⟩', '|L⟩', '|H⟩', '|V⟩'], spin: ['|→⟩', '|←⟩', '|⊗⟩', '|⊙⟩', '|↑⟩', '|↓⟩'], axes: ['x', '', 'y', '', 'z', ''] };
  const toVec = s => (typeof s[0] === 'number' ? s.slice() : QM.blochOf(s));
  function bloch(p, { state = [0, 0, 1], labels = 'ket', drag = false, onChange, size = 340, yaw = -0.5, pitch = 0.32, color = col.AB, pure = true, label = 'Sfera di Bloch' } = {}) {
    const o = { v: toVec(state), trail: [], extra: [], planes: [], yaw, pitch, color, labels, set(s) { o.v = toVec(s); o.redraw(); }, redraw: () => cv.redraw() };
    /* x verso chi guarda, y a destra, z in alto */
    const cam = v => { const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch); const u = v[1] * cy + v[0] * sy, d = v[0] * cy - v[1] * sy; return [u, v[2] * cp - d * sp, d * cp + v[2] * sp]; }; // destra, alto, profondità (+ = vicino)
    const uncam = (u, w, d) => { const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch); const z = w * cp + d * sp, e = d * cp - w * sp; return [e * cy + u * sy, u * cy - e * sy, z]; };
    let R, X, Y; const pr = v => { const c = cam(v); return [X + R * c[0], Y - R * c[1], c[2]]; };
    const curve = (ctx, f, c, wd, dim) => { for (const front of [false, true]) { ctx.beginPath(); let pen = false; for (let i = 0; i <= 96; i++) { const q = pr(f((i / 96) * TAU)); if ((q[2] >= 0) === front) { pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); pen = true; } else pen = false; } ctx.strokeStyle = c; ctx.lineWidth = wd; ctx.globalAlpha = front ? 1 : dim; ctx.setLineDash(front ? [] : [3, 4]); ctx.stroke(); } ctx.setLineDash([]); ctx.globalAlpha = 1; };
    const cv = canvas(p, { h: w => Math.min(size, w), label, draw(ctx, w, h) {
      R = Math.min(w, h) / 2 - 30; X = w / 2; Y = h / 2;
      const g = ctx.createRadialGradient(X - R * 0.35, Y - R * 0.4, R * 0.1, X, Y, R); g.addColorStop(0, '#30323a'); g.addColorStop(1, '#212227'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, R, 0, TAU); ctx.fill(); ctx.strokeStyle = '#5a5e6b'; ctx.lineWidth = 1.4; ctx.stroke();
      curve(ctx, t => [Math.cos(t), Math.sin(t), 0], '#6c7080', 1.3, 0.55); curve(ctx, t => [Math.cos(t), 0, Math.sin(t)], '#484b56', 1, 0.5); curve(ctx, t => [0, Math.cos(t), Math.sin(t)], '#484b56', 1, 0.5);
      const ax = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], L = Array.isArray(o.labels) ? o.labels : LAB[o.labels];
      [0, 2, 4].forEach(i => { const a = pr(ax[i]), b = pr(ax[i + 1]); ctx.strokeStyle = '#5a5e6b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); });
      o.planes.forEach(q => { const n = q.n, a = Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], cr = (s, t) => [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], u = cr(n, a), lu = Math.hypot(...u), e1 = u.map(x => x / lu), e2 = cr(n, e1); curve(ctx, t => e1.map((x, i) => x * Math.cos(t) + e2[i] * Math.sin(t)), q.color || col.ink2, 1.6, 0.6); });
      if (o.trail.length > 1) { ctx.strokeStyle = o.color; ctx.lineWidth = 2; o.trail.forEach((v, i) => { if (!i) return; const a = pr(o.trail[i - 1]), b = pr(v); ctx.globalAlpha = (0.15 + 0.6 * (i / o.trail.length)) * (b[2] < 0 ? 0.55 : 1); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }); ctx.globalAlpha = 1; }
      ax.forEach((v, i) => { const q = pr(v.map(x => x * 1.17)); if (L[i]) text(ctx, L[i], clamp(q[0], 16, w - 16), clamp(q[1], 10, h - 10), { font: 'math', size: 16, color: q[2] < -0.25 ? '#80848f' : col.ink, halo: true }); });
      const vecs = [...o.extra.map(e => ({ ...e })), ...(o.v ? [{ v: o.v, color: o.color, main: true }] : [])].map(e => ({ ...e, q: pr(e.v) })).sort((a, b) => a.q[2] - b.q[2]);
      vecs.forEach(e => { const [x, y, d] = e.q, m = Math.hypot(...e.v);
        if (e.line) { const n = pr(e.v.map(t => -t)); ctx.strokeStyle = e.color; ctx.globalAlpha = 0.8; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(n[0], n[1]); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
        if (e.main && Math.hypot(e.v[0], e.v[1]) > 0.02) { const s = pr([e.v[0], e.v[1], 0]); ctx.strokeStyle = e.color; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.2; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(s[0], s[1]); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
        if (e.dot || m < 0.03) { ctx.fillStyle = e.color; ctx.strokeStyle = '#1c1d21'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill(); ctx.stroke(); }
        else { arrow(ctx, X, Y, x, y, { color: e.color, width: e.main ? 3.4 : 2.4, head: 12, dash: e.dash }); if (e.main && drag) { ctx.fillStyle = e.color; ctx.strokeStyle = '#1c1d21'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill(); ctx.stroke(); } }
        if (e.label) { const s = 1 + 18 / Math.max(20, R * m), q = pr(e.v.map(t => t * s)); text(ctx, e.label, clamp(q[0], 14, w - 14), q[1] + (d < 0 ? 0 : -2), { font: 'math', size: 15, color: e.color, halo: true }); } });
    } });
    let mode = null, lx, ly;
    cv.pointer((t, x, y) => { const tip = o.v && pr(o.v);
      if (t === 'down') { mode = drag && tip && Math.hypot(tip[0] - x, tip[1] - y) < 26 ? 'state' : Math.hypot(x - X, y - Y) < R + 14 ? 'view' : null; o._back = tip && tip[2] < -0.02; lx = x; ly = y; return !!mode; }
      if (t === 'move' && mode === 'view') { o.yaw -= (x - lx) * 0.009; o.pitch = clamp(o.pitch + (y - ly) * 0.008, -1.45, 1.45); lx = x; ly = y; cv.redraw(); }
      if (t === 'move' && mode === 'state') { let u = (x - X) / R, w = (Y - y) / R, m = Math.hypot(u, w); if (pure || m > 1) { if (m > 1) { u /= m; w /= m; m = 1; } const d = Math.sqrt(Math.max(0, 1 - m * m)) * (o._back ? -1 : 1); o.v = uncam(u, w, d); } else { o.v = uncam(u, w, 0); } onChange && onChange(o.v); cv.redraw(); }
      if (t === 'up') mode = null; cv.el.style.cursor = mode ? 'grabbing' : 'grab'; });
    if (drag) setTimeout(() => { const el = cv.el; if (el.tabIndex < 0) { el.tabIndex = 0; el.setAttribute('aria-label', el.getAttribute('aria-label') + '. Con le frecce della tastiera si sposta lo stato.'); }
      el.addEventListener('keydown', e => { const k = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]; if (!k || e.defaultPrevented || !o.v) return; e.preventDefault(); const a = angles(o.v), r = a.r || 1, t = clamp(a.th + k[0] * 0.0873, 0, Math.PI), f = a.ph + k[1] * 0.0873; o.v = [r * Math.sin(t) * Math.cos(f), r * Math.sin(t) * Math.sin(f), r * Math.cos(t)]; onChange && onChange(o.v); cv.redraw(); }); }, 0);
    o.canvas = cv; o.project = pr; return o;
  }
  const angles = v => { const r = Math.hypot(...v) || 1; return { th: Math.acos(clamp(v[2] / r, -1, 1)), ph: (Math.atan2(v[1] || 0, v[0] || 0) + TAU) % TAU, r: Math.hypot(...v) }; };

  /* ---------- ampiezze: un disco di fase e una barra di probabilità per ogni stato di base ----------
     const a = Viz.amps(host, {labels:['00',...], cols}); a.set(ket) */
  function amps(p, { labels, bar = true, label = 'Ampiezze dello stato', colors } = {}) {
    let v = labels.map(() => [0, 0]); const n = labels.length, per = w => { const k = Math.max(1, Math.floor(w / 46)); return k >= n ? n : 2 ** Math.floor(Math.log2(k)); }, cell = w => Math.min(110, w / per(w));
    const cv = canvas(p, { label, h: w => Math.ceil(n / per(w)) * (bar ? 132 : 74), draw(ctx, w) { const c = cell(w), k = per(w), RH = bar ? 132 : 74, r = Math.min(24, c * 0.4);
      v.forEach((z, i) => { const row = Math.floor(i / k), x = (i % k) * c + c / 2, y = row * RH + r + 6; phasor(ctx, x, y, r, z); const pr = QM.abs2(z);
        if (bar) { const by = row * RH + 104, bh = 40; ctx.fillStyle = col.rule; ctx.fillRect(x - 9, by - 1, 18, 1); ctx.fillStyle = colors ? colors[i] : col.ink; if (pr > 1e-4) { ctx.beginPath(); ctx.roundRect(x - 8, by - bh * pr, 16, bh * pr, [3, 3, 0, 0]); ctx.fill(); }
          if (c >= 58 || pr > 0.02) text(ctx, (pr * 100).toFixed(pr > 0.0995 || pr < 5e-4 ? 0 : 1).replace('.', ',') + '%', x + (c >= 80 ? 12 : 0), c >= 80 ? by - 7 : by - bh * pr - 8, { size: 12.5, color: col.ink2, align: c >= 80 ? 'left' : 'center' }); }
        text(ctx, `|${labels[i]}⟩`, x, row * RH + (bar ? 118 : r * 2 + 18), { font: 'math', size: n > 16 ? 12 : 15 }); }); } });
    cv.pointer((t, x, y, e) => { if (t !== 'hover') return Q.tip.hide(); const c = cell(cv.w), k = per(cv.w), i = Math.floor(y / (bar ? 132 : 74)) * k + Math.floor(x / c); if (Math.floor(x / c) < k && v[i]) Q.tip.show(Q.mathHTML(`$|${labels[i]}\\rangle$: ampiezza $${QM.fmtC(v[i], 3)}$, modulo $${QM.it(QM.abs(v[i]).toFixed(3))}$, fase $${Math.round(QM.arg(v[i]) * 180 / Math.PI)}^\\circ$, probabilità $${QM.it(QM.abs2(v[i]).toFixed(3))}$`), e.clientX, e.clientY); else Q.tip.hide(); });
    return { set(k) { v = k; cv.redraw(); }, canvas: cv };
  }

  /* ---------- matrice complessa: area del disco = modulo, lancetta e tinta = fase ----------
     const m = Viz.matrix(host, {n:2, labels:['0','1'], size:260}); m.set(A) ; m.hi = [[i,j],...] celle evidenziate */
  function matrix(p, { n, labels, size = 260, max = 1, label = 'Matrice', rowLab = i => `|${labels[i]}⟩`, colLab = i => `⟨${labels[i]}|` } = {}) {
    let A = QM.zeros(n); const o = { hi: [], set(M) { A = M; cv.redraw(); } };
    const geo = w => { const m = 40, s = (Math.min(size, w) - m) / n; return { m, s }; };
    const cv = canvas(p, { label, h: w => Math.min(size, w) + 2, draw(ctx, w) { const { m, s } = geo(w);
      for (let i = 0; i < n; i++) { text(ctx, rowLab(i), m - 6, m + s * (i + 0.5), { font: 'math', size: n > 4 ? 12 : 14, align: 'right', color: col.ink2 }); text(ctx, colLab(i), m + s * (i + 0.5), m - 13, { font: 'math', size: n > 4 ? 12 : 14, color: col.ink2 });
        for (let j = 0; j < n; j++) { ctx.fillStyle = i === j ? '#303239' : '#26272c'; ctx.fillRect(m + s * j + 1, m + s * i + 1, s - 2, s - 2); const z = A[i][j], a = QM.abs(z) / max; phasor(ctx, m + s * (j + 0.5), m + s * (i + 0.5), s * 0.44, QM.polar(Math.sqrt(Math.min(1, a)), QM.arg(z)), { ring: false }); } }
      o.hi.forEach(([i, j]) => { ctx.strokeStyle = col.AB; ctx.lineWidth = 2; ctx.strokeRect(m + s * j + 2, m + s * i + 2, s - 4, s - 4); }); } });
    cv.pointer((t, x, y, e) => { const { m, s } = geo(cv.w), i = Math.floor((y - m) / s), j = Math.floor((x - m) / s); if (t === 'hover' && A[i] && A[i][j]) Q.tip.show(Q.mathHTML(`riga $${labels[i]}$, colonna $${labels[j]}$: $${QM.fmtC(A[i][j], 3)}$`), e.clientX, e.clientY); else Q.tip.hide(); });
    o.canvas = cv; return o;
  }

  /* ---------- istogramma: previsione (contorno) e conteggi (pieno) ----------
     const b = Viz.bars(host, {labels, colors, h:200, max:1}); b.set(prob, conteggi?) */
  function bars(p, { labels, colors, h = 190, max = 1, fmt = x => (x * 100).toFixed(0) + '%', math = true, label = 'Istogramma' } = {}) {
    let P = labels.map(() => 0), N = null; const o = { max, labels, set(ps, ns) { P = ps; N = ns || null; cv.redraw(); } };
    const cv = canvas(p, { h, label, draw(ctx, w, H) { const n = o.labels.length, s = Math.min(130, (w - 8) / n), x0 = (w - s * n) / 2, b = H - 26, T = b - 24, bw = Math.min(46, s * 0.62), tot = N ? N.reduce((a, c) => a + c, 0) : 0; ctx.fillStyle = col.rule; ctx.fillRect(x0, b, s * n, 1);
      P.forEach((q, i) => { const x = x0 + s * (i + 0.5), c = colors ? colors[i % colors.length] : col.ink, y = Math.max(0, q) / o.max * T, f = tot ? N[i] / tot : N ? 0 : q, fy = f / o.max * T;
        ctx.fillStyle = c; if (fy > 0.5) { ctx.beginPath(); ctx.roundRect(x - bw / 2, b - fy, bw, fy, [4, 4, 0, 0]); ctx.fill(); }
        if (N) { ctx.strokeStyle = col.ink; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x - bw / 2 - 5, b - y); ctx.lineTo(x + bw / 2 + 5, b - y); ctx.stroke(); ctx.setLineDash([]); }
        text(ctx, fmt(f, i, N ? N[i] : null), x, b - Math.max(fy, N ? y : 0) - 11, { size: 13.5, color: col.ink }); text(ctx, o.labels[i], x, b + 14, { size: 15, font: math ? 'math' : 'sans', color: col.ink }); }); } });
    o.canvas = cv; return o;
  }

  /* ---------- grafico a linee ----------
     const g = Viz.plot(host, {x:[0,1], y:[0,1], xlabel, ylabel, h:260, series:[{f|pts, color, label, dash, fill}], refs:[{y|x, label}], marks:[{x,y,color,label}], xt:[...], yt:[...], hover:true})
     g.update({series, marks, refs, x, y}) */
  function plot(p, opt) {
    const o = { h: 270, series: [], refs: [], marks: [], hover: true, fx: plain, fy: plain, ...opt }; let hx = null;
    const M = { l: 52, r: 16, t: 25, b: 44 }, nice = (a, b, n) => { const s = (b - a) / n, e = 10 ** Math.floor(Math.log10(s)), k = [1, 2, 2.5, 5, 10].find(q => q * e >= s - 1e-12) * e, r = []; for (let v = Math.ceil(a / k - 1e-9) * k; v <= b + 1e-9 * Math.abs(b) + 1e-12; v += k) r.push(Math.abs(v) < 1e-12 ? 0 : v); return r; };
    const val = (s, x) => { if (s.f) return s.f(x); const q = s.pts; if (!q.length || x < q[0][0] || x > q[q.length - 1][0]) return NaN; let i = q.findIndex(t => t[0] >= x); if (i <= 0) return q[0][1]; const [a, b] = [q[i - 1], q[i]]; return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0] || 1)); };
    const cv = canvas(p, { h: o.h, label: o.label || `Grafico di ${o.ylabel || ''} in funzione di ${o.xlabel || ''}`, draw(ctx, w, h) {
      const W = w - M.l - M.r, H = h - M.t - M.b, X = v => M.l + (v - o.x[0]) / (o.x[1] - o.x[0]) * W, Y = v => M.t + H - (v - o.y[0]) / (o.y[1] - o.y[0]) * H; o._X = X; o._Y = Y; const xt = o.xt || nice(...o.x, Math.max(3, W / 90)), yt = o.yt || nice(...o.y, Math.max(2, H / 48));
      yt.forEach(t => { const v = t.v ?? t; ctx.fillStyle = v === 0 ? '#5a5e6b' : '#303239'; ctx.fillRect(M.l, Y(v), W, 1); text(ctx, t.t ?? o.fy(v), M.l - 8, Y(v), { size: 13, align: 'right', color: col.ink2 }); });
      xt.forEach(t => { const v = t.v ?? t; ctx.fillStyle = col.rule; ctx.fillRect(X(v), M.t + H, 1, 5); const lb = String(t.t ?? o.fx(v)); ctx.font = '13px Atkinson,sans-serif'; const hw = ctx.measureText(lb).width / 2 + 2; text(ctx, lb, clamp(X(v), hw, w - hw), M.t + H + 15, { size: 13, color: col.ink2 }); }); ctx.fillStyle = '#5a5e6b'; ctx.fillRect(M.l, M.t + H, W, 1);
      if (o.xlabel) text(ctx, o.xlabel, M.l + W / 2, h - 7, { size: 13.5, color: col.ink2 }); if (o.ylabel) text(ctx, o.ylabel, 4, 7, { size: 13.5, color: col.ink2, align: 'left' });
      ctx.save(); ctx.beginPath(); ctx.rect(M.l - 7, M.t - 7, W + 14, H + 14); ctx.clip();
      o.series.forEach(s => { const pts = s.pts || Array.from({ length: Math.ceil(W / 2) + 1 }, (_, i) => { const x = lerp(o.x[0], o.x[1], i / Math.ceil(W / 2)); return [x, s.f(x)]; }); if (s.dots) { pts.forEach(q => { if (q[2]) { ctx.strokeStyle = s.color; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(q[0]), Y(q[1] - q[2])); ctx.lineTo(X(q[0]), Y(q[1] + q[2])); ctx.stroke(); } ctx.fillStyle = s.color; ctx.strokeStyle = col.bench; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(q[0]), Y(q[1]), s.r || 4.5, 0, TAU); ctx.fill(); ctx.stroke(); }); return; }
        ctx.beginPath(); let pen = false; pts.forEach(q => { if (!isFinite(q[1])) { pen = false; return; } pen ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1])); pen = true; }); ctx.strokeStyle = s.color; ctx.lineWidth = s.w || 2.2; ctx.setLineDash(s.dash ? [6, 5] : []); ctx.stroke(); ctx.setLineDash([]);
        if (s.fill && pts.length) { ctx.lineTo(X(pts[pts.length - 1][0]), Y(Math.max(0, o.y[0]))); ctx.lineTo(X(pts[0][0]), Y(Math.max(0, o.y[0]))); ctx.globalAlpha = 0.14; ctx.fillStyle = s.color; ctx.fill(); ctx.globalAlpha = 1; } }); ctx.restore();
      o.refs.forEach(r => { ctx.strokeStyle = r.color || col.ink2; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.beginPath(); if (r.y != null) { ctx.moveTo(M.l, Y(r.y)); ctx.lineTo(M.l + W, Y(r.y)); } else { ctx.moveTo(X(r.x), M.t); ctx.lineTo(X(r.x), M.t + H); } ctx.stroke(); ctx.setLineDash([]); if (r.label) r.y != null ? text(ctx, r.label, M.l + W - 4, Y(r.y) - 9, { size: 13, align: 'right', halo: true }) : text(ctx, r.label, X(r.x) + (X(r.x) > M.l + W * 0.75 ? -6 : 6), M.t + 8, { size: 13, align: X(r.x) > M.l + W * 0.75 ? 'right' : 'left', halo: true }); });
      o.marks.forEach(m => { ctx.fillStyle = m.color || col.AB; ctx.strokeStyle = col.bench; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(X(m.x), Y(m.y), 6.5, 0, TAU); ctx.fill(); ctx.stroke(); if (m.label) text(ctx, m.label, X(m.x) + (X(m.x) > M.l + W * 0.7 ? -12 : 12), Y(m.y) - 12, { size: 13.5, align: X(m.x) > M.l + W * 0.7 ? 'right' : 'left', halo: true }); });
      if (hx != null) { ctx.fillStyle = '#6c7080'; ctx.fillRect(X(hx), M.t, 1, H); o.series.forEach(s => { if (s.dots) return; const y = val(s, hx); if (isFinite(y) && y >= o.y[0] && y <= o.y[1]) { ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(X(hx), Y(y), 4.5, 0, TAU); ctx.fill(); } }); } } });
    let leg = o.series.length > 1 || o.legend ? UI.h('div', 'legend', p) : null; const late = !leg && !o.series.length && o.legend !== false, showLeg = () => { if (!leg && late && o.series.filter(s => s.label).length > 1) { leg = UI.h('div', 'legend', p); cv.el.after(leg); } if (leg) leg.innerHTML = o.series.filter(s => s.label).map(s => `<span><i style="background:${s.color}"></i>${Q.mathHTML(s.label)}</span>`).join(''); }; showLeg();
    if (o.hover) cv.pointer((t, x, y, e) => { if (t === 'hover' && x > M.l && x < cv.w - M.r) { hx = o.x[0] + (x - M.l) / (cv.w - M.l - M.r) * (o.x[1] - o.x[0]); cv.redraw(); const rows = o.series.filter(s => !s.dots && isFinite(val(s, hx))).map(s => `${s.label ? Q.mathHTML(s.label) + ': ' : ''}<b>${o.fy(val(s, hx))}</b>`); Q.tip.show(`${o.xlabel ? o.xlabel + ' = ' : ''}${o.fx(hx)}<br>${rows.join('<br>')}`, e.clientX, e.clientY); } else if (hx != null) { hx = null; cv.redraw(); Q.tip.hide(); } });
    o.canvas = cv; o.update = u => { Object.assign(o, u); showLeg(); cv.redraw(); }; return o;
  }
  /* rosa delle fasi: legenda dei colori */
  function phaseWheel(p, size = 92) { const cv = canvas(p, { h: size, label: 'Legenda dei colori delle fasi', draw(ctx, w, h) { const x = size / 2, y = h / 2, R = size * 0.27; for (let a = 0; a < 360; a += 3) { ctx.strokeStyle = phaseColor(a * Math.PI / 180); ctx.lineWidth = size * 0.1; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.arc(x, y, R, -(a + 3.6) * Math.PI / 180, -a * Math.PI / 180); ctx.stroke(); } [['1', 0], ['i', 1], ['−1', 2], ['−i', 3]].forEach(([s, k]) => text(ctx, s, x + Math.cos(k * Math.PI / 2) * R * 1.62, y - Math.sin(k * Math.PI / 2) * R * 1.62, { size: 13, font: 'math', color: col.ink2 })); } }); cv.el.style.width = size + 'px'; return cv; }

  window.Viz = { plain, col, phaseColor, svg, newSvg, canvas, text, arrow, phasor, bloch, angles, amps, matrix, bars, plot, phaseWheel, lerp, clamp, toVec };
})();
