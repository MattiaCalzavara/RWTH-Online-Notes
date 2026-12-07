/* Capitolo 00: widget */
(function () {
  const { fmt, fix, si } = NB;

  /* ---------- decibel ---------- */
  NB.widget("#w-db", {
    plots: [{ height: 150, x: [-120, 50], y: [0, 1], margin: { l: 16, r: 16, t: 26, b: 34 } }],
    controls: [
      { key: "p", label: "Potenza $P_1$", min: -120, max: 50, step: 1, value: 0, fmt: (v) => v + " dBm" },
      { key: "p2", label: "Potenza $P_2$ da sommare", min: -120, max: 50, step: 1, value: 0, fmt: (v) => v + " dBm" },
    ],
    draw(v, [p], W) {
      p.axes({ xticks: [-120, -100, -80, -60, -40, -20, 0, 20, 40], xfmt: (x) => x + "", yticks: [], noYLabels: true, xlabel: "dBm" });
      const marks = [[-174 + 63, "rumore in 20 MHz"], [-90, "sensibilità Wi-Fi"], [-30, "1 µW"], [0, "1 mW"], [20, "AP Wi-Fi"], [30, "1 W"], [46, "stazione LTE"]];
      marks.forEach(([x, s], i) => {
        p.path([x, x], [0, 0.42], { color: "ink3", width: 1 });
        p.text(x, 0.48 + (i % 2) * 0.2, s, { align: "center", size: 11, color: "ink3" });
      });
      p.path([v.p, v.p], [0, 1], { color: "c1", width: 2.5 });
      p.text(v.p, 0.92, "P₁", { align: "center", color: "c1", bold: true, bg: true });
      p.path([v.p2, v.p2], [0, 1], { color: "c2", width: 2.5 });
      p.text(v.p2, 0.92, "P₂", { align: "center", color: "c2", bold: true, bg: true });
      const w1 = NB.dbm2w(v.p), w2 = NB.dbm2w(v.p2), ws = w1 + w2;
      W.out(`<div class="kv">
        <div><span>$P_1$</span><b>${v.p} dBm = ${si(w1, "W")}</b></div>
        <div><span>$P_2$</span><b>${v.p2} dBm = ${si(w2, "W")}</b></div>
        <div><span>$P_1+P_2$</span><b>${si(ws, "W")} = ${fix(NB.w2dbm(ws), 2)} dBm</b></div>
        <div><span>Sbagliato: $P_1+P_2$ in dB</span><b class="bad">${v.p + v.p2} dBm</b></div>
      </div><p class="small" style="margin:.4rem 0 0">Nota: se una delle due potenze supera l'altra di 10 dB o più, la somma è praticamente la più grande. Se sono uguali, la somma è +3 dB.</p>`);
    },
  });

  /* ---------- sinusoide ---------- */
  NB.widget("#w-sin", {
    plots: [{ height: 230, x: [0, 2], y: [-2.2, 2.2] }],
    controls: [
      { key: "A", label: "Ampiezza $A$", min: 0, max: 2, step: 0.05, value: 1 },
      { key: "f", label: "Frequenza $f$", min: 0.5, max: 5, step: 0.25, value: 2, unit: "Hz" },
      { key: "ph", label: "Fase $\\varphi$", min: -180, max: 180, step: 5, value: 45, fmt: (v) => v + "°" },
    ],
    draw(v, [p], W) {
      p.axes({ xlabel: "t [s]" });
      p.fn((t) => Math.cos(2 * Math.PI * t), { color: "ink3", width: 1.2, dash: [5, 5] });
      const ph = (v.ph * Math.PI) / 180;
      p.fn((t) => v.A * Math.cos(2 * Math.PI * v.f * t + ph), { color: "c1", width: 2.4 });
      // periodo
      const T = 1 / v.f, t0 = (((-ph / (2 * Math.PI)) * T) % T + T) % T;
      if (v.A > 0.1) {
        p.arrow(t0, v.A + 0.25, t0 + T, v.A + 0.25, { color: "c4", width: 1.4, head: 7 });
        p.text(t0 + T / 2, v.A + 0.45, "T = 1/f = " + fmt(T, 3) + " s", { align: "center", color: "c4", size: 11, bg: true });
      }
      W.out(`$x(t) = ${fmt(v.A, 3)}\\cos(2\\pi\\cdot ${fmt(v.f, 3)}\\,t ${v.ph >= 0 ? "+" : "-"} ${Math.abs(v.ph)}^\\circ)$ &nbsp; · &nbsp; $\\omega = 2\\pi f = ${fmt(2 * Math.PI * v.f, 3)}$ rad/s &nbsp; · &nbsp; potenza media $A^2/2 = ${fmt((v.A * v.A) / 2, 3)}$`);
    },
  });

  /* ---------- spettro ---------- */
  NB.widget("#w-spec", {
    plots: [
      { height: 200, x: [0, 2], y: [-2.6, 2.6], title: "tempo" },
      { height: 170, x: [0, 16], y: [0, 1.6], title: "spettro (ampiezze)" },
    ],
    controls: [
      { key: "mode", label: "Segnale", type: "select", options: [["sum", "somma di tre sinusoidi"], ["square", "onda quadra (1 Hz)"]], value: "sum" },
      { key: "a1", label: "Ampiezza a 1 Hz", min: 0, max: 1.5, step: 0.05, value: 1 },
      { key: "a2", label: "Ampiezza a 3 Hz", min: 0, max: 1.5, step: 0.05, value: 0.5 },
      { key: "a3", label: "Ampiezza a $f_3$", min: 0, max: 1.5, step: 0.05, value: 0.3 },
      { key: "f3", label: "Frequenza $f_3$", min: 2, max: 15, step: 1, value: 8, unit: "Hz" },
      { key: "nh", label: "Armoniche dell'onda quadra", min: 1, max: 15, step: 1, value: 5 },
    ],
    draw(v, [pt, pf], W) {
      let comps;
      if (v.mode === "square") {
        comps = [];
        for (let k = 1, n = 0; n < v.nh; k += 2, n++) comps.push([k, 4 / (Math.PI * k)]);
      } else comps = [[1, v.a1], [3, v.a2], [v.f3, v.a3]];
      pt.axes({ xlabel: "t [s]" });
      if (v.mode === "square") pt.fn((t) => (Math.cos(2 * Math.PI * t) >= 0 ? 1 : -1), { color: "ink3", width: 1, dash: [4, 4] });
      pt.fn((t) => comps.reduce((s, [f, a]) => s + a * Math.cos(2 * Math.PI * f * t), 0), { color: "c1", width: 2.2 });
      pf.axes({ xlabel: "f [Hz]", xticks: [0, 2, 4, 6, 8, 10, 12, 14, 16] });
      pf.stem(comps.map((c) => c[0]), comps.map((c) => c[1]), { color: "c2" });
      const B = Math.max(...comps.filter((c) => c[1] > 0.01).map((c) => c[0]), 0);
      W.out(v.mode === "square"
        ? `Un'onda quadra contiene solo armoniche dispari, con ampiezza $\\tfrac{4}{\\pi k}$. Con ${v.nh} armoniche la banda arriva a ${B} Hz. I fronti ripidi richiedono frequenze alte: <strong>più un segnale cambia bruscamente, più banda occupa</strong>.`
        : `La frequenza più alta presente è ${B} Hz: se questo segnale passa in un filtro che taglia sopra ${B} Hz, esce intatto. Questo è il senso di "banda".`);
    },
  });

  /* ---------- fasore ---------- */
  NB.widget("#w-phasor", {
    row: true,
    plots: [
      { height: 280, x: [-1.6, 1.6], y: [-1.6, 1.6], equal: true, margin: { l: 34, r: 12, t: 12, b: 28 } },
      { height: 280, x: [0, 2], y: [-1.6, 1.6], margin: { l: 34, r: 12, t: 12, b: 28 } },
    ],
    animate: true,
    controls: [
      { key: "A", label: "Ampiezza $A$", min: 0.2, max: 1.4, step: 0.05, value: 1 },
      { key: "ph", label: "Fase iniziale $\\varphi$", min: -180, max: 180, step: 5, value: 0, fmt: (v) => v + "°" },
      { key: "f", label: "Frequenza $f$", min: 0.25, max: 2, step: 0.25, value: 0.5, unit: "Hz" },
    ],
    draw(v, [pc, pt], W, t) {
      const ph = (v.ph * Math.PI) / 180, w = 2 * Math.PI * v.f;
      const tt = t % 2;
      const ang = w * tt + ph, x = v.A * Math.cos(ang), y = v.A * Math.sin(ang);
      pc.axes({ xlabel: "Re (I)", ylabel: "Im (Q)", nx: 4, ny: 4 });
      pc.circle(0, 0, v.A, { color: "ink3", width: 1, dash: [3, 4] });
      pc.path([x, x], [0, y], { color: "c2", width: 1.2, dash: [3, 3] });
      pc.path([0, x], [y, y], { color: "c1", width: 1.2, dash: [3, 3] });
      pc.arrow(0, 0, x, y, { color: "ink", width: 2.2 });
      pc.dots([x], [0], { color: "c1", r: 5 });
      pc.dots([0], [y], { color: "c2", r: 5 });
      pt.axes({ xlabel: "t [s]", ny: 4 });
      pt.fn((s) => v.A * Math.cos(w * s + ph), { color: "c1", width: 2, to: tt });
      pt.fn((s) => v.A * Math.sin(w * s + ph), { color: "c2", width: 2, to: tt });
      pt.fn((s) => v.A * Math.cos(w * s + ph), { color: "c1", width: 1, alpha: 0.25, from: tt });
      pt.fn((s) => v.A * Math.sin(w * s + ph), { color: "c2", width: 1, alpha: 0.25, from: tt });
      pt.vline(tt, { color: "ink3" });
      pt.dots([tt, tt], [x, y], { color: "ink", r: 3 });
      W.out(`Ora: angolo $\\omega t+\\varphi = ${fix(((ang * 180) / Math.PI) % 360, 0)}^\\circ$, &nbsp; $I = A\\cos(\\cdot) = ${fix(x, 2)}$, &nbsp; $Q = A\\sin(\\cdot) = ${fix(y, 2)}$, &nbsp; $\\sqrt{I^2+Q^2} = ${fix(Math.hypot(x, y), 2)} = A$`);
    },
  });

  /* ---------- mixer ---------- */
  NB.widget("#w-mix", {
    plots: [
      { height: 190, x: [0, 1], y: [-1.3, 1.3], title: "uscita nel tempo" },
      { height: 160, x: [0, 45], y: [0, 1.1], title: "spettro" },
    ],
    controls: [
      { key: "f1", label: "Frequenza ingresso $f_1$", min: 1, max: 25, step: 1, value: 20, unit: "Hz" },
      { key: "f2", label: "Oscillatore locale $f_2$", min: 1, max: 25, step: 1, value: 17, unit: "Hz" },
      { key: "lp", label: "Filtro passa-basso dopo il mixer", type: "check", value: false },
    ],
    draw(v, [pt, pf], W) {
      const d = Math.abs(v.f1 - v.f2), s = v.f1 + v.f2;
      pt.axes({ xlabel: "t [s]", ny: 4 });
      if (!v.lp) pt.fn((t) => Math.cos(2 * Math.PI * v.f1 * t) * Math.cos(2 * Math.PI * v.f2 * t), { color: "c1", width: 1.6, samples: 1500 });
      pt.fn((t) => 0.5 * Math.cos(2 * Math.PI * d * t), { color: "c3", width: v.lp ? 2.4 : 1.2, dash: v.lp ? [] : [5, 4] });
      pf.axes({ xlabel: "f [Hz]", xticks: [0, 5, 10, 15, 20, 25, 30, 35, 40, 45] });
      pf.stem([v.f1], [1], { color: "ink3", r: 2 });
      pf.text(v.f1, 1.05, "f₁", { align: "center", color: "ink3", size: 11 });
      pf.stem([v.f2], [1], { color: "ink3", r: 2, dash: [3, 3] });
      pf.text(v.f2, 1.05, "f₂", { align: "center", color: "ink3", size: 11 });
      if (v.lp) pf.band(0, 12, { color: "c3", alpha: 0.1 });
      pf.stem([d], [0.5], { color: "c3" });
      pf.text(d, 0.6, "|f₁−f₂|", { align: "center", color: "c3", size: 11, bg: true });
      pf.stem([s], [v.lp ? 0.02 : 0.5], { color: "c2" });
      pf.text(s, 0.6, "f₁+f₂", { align: "center", color: "c2", size: 11, bg: true });
      W.out(`Prodotto = $\\tfrac12\\cos(2\\pi\\cdot${d}\\,t) + \\tfrac12\\cos(2\\pi\\cdot${s}\\,t)$. ${v.lp ? "Il passa-basso (fascia verde, fino a 12 Hz) ha eliminato la somma: resta solo la differenza, la componente <em>a frequenza intermedia</em>." : "La traccia blu è il prodotto: un'oscillazione veloce (la somma) modulata da una lenta (la differenza, tratteggiata)."}`);
    },
  });

  /* ---------- convoluzione / ISI ---------- */
  NB.widget("#w-conv", {
    plots: [{ height: 240, x: [0, 8], y: [-1.9, 1.9] }],
    legend: [["ink3", "simboli trasmessi"], ["c4", "eco (ritardata e attenuata)"], ["c1", "ricevuto = diretto + eco"]],
    controls: [
      { key: "Ts", label: "Durata del simbolo $T$", min: 0.3, max: 2, step: 0.05, value: 1, unit: "s" },
      { key: "tau", label: "Ritardo dell'eco $\\tau$", min: 0, max: 2, step: 0.05, value: 0.4, unit: "s" },
      { key: "g", label: "Ampiezza dell'eco", min: 0, max: 1, step: 0.05, value: 0.6 },
    ],
    draw(v, [p], W) {
      const syms = [1, -1, -1, 1, 1, -1, 1, -1, 1, 1, -1, -1, 1, -1, 1, 1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1];
      const x = (t) => { if (t < 0) return 0; const k = Math.floor(t / v.Ts); return syms[k % syms.length]; };
      p.axes({ xlabel: "t [s]", ny: 4 });
      for (let k = 0; k * v.Ts < 8; k++) p.vline(k * v.Ts, { color: "rule", dash: [2, 4] });
      p.fn(x, { color: "ink3", width: 1.2, samples: 1600 });
      p.fn((t) => v.g * x(t - v.tau), { color: "c4", width: 1.2, dash: [4, 3], samples: 1600 });
      p.fn((t) => x(t) + v.g * x(t - v.tau), { color: "c1", width: 2.2, samples: 1600 });
      const ratio = v.tau / v.Ts;
      W.out(`Rapporto ritardo/durata del simbolo: $\\tau/T = ${fix(ratio, 2)}$. ${ratio < 0.15 ? '<span class="good">L\'eco tocca solo una piccola parte di ogni simbolo: al centro del simbolo il valore è pulito.</span>' : ratio < 1 ? "L'eco invade una frazione " + Math.round(ratio * 100) + "% del simbolo successivo: dove i simboli adiacenti sono diversi il ricevuto si deforma (ISI)." : '<span class="bad">L\'eco arriva dopo un simbolo intero: ogni valore ricevuto è mescolato con quello del simbolo precedente. ISI pesante.</span>'} Idea chiave dell'OFDM: allungare $T$ invece di combattere l'eco.`);
    },
  });

  /* ---------- aliasing ---------- */
  NB.widget("#w-alias", {
    plots: [{ height: 220, x: [0, 1], y: [-1.3, 1.3] }],
    controls: [
      { key: "f", label: "Frequenza del segnale $f$", min: 1, max: 19, step: 0.5, value: 3, unit: "Hz" },
      { key: "fs", label: "Frequenza di campionamento $f_s$", min: 4, max: 30, step: 1, value: 10, unit: "Hz" },
    ],
    draw(v, [p], W) {
      p.axes({ xlabel: "t [s]", ny: 4 });
      p.fn((t) => Math.cos(2 * Math.PI * v.f * t), { color: "ink3", width: 1.2, samples: 2000 });
      // frequenza apparente
      let fa = v.f % v.fs; if (fa > v.fs / 2) fa = v.fs - fa;
      const ok = v.f <= v.fs / 2;
      p.fn((t) => Math.cos(2 * Math.PI * fa * t), { color: ok ? "c3" : "c6", width: 2.2 });
      const ts = [], ys = [];
      for (let k = 0; k / v.fs <= 1; k++) { ts.push(k / v.fs); ys.push(Math.cos((2 * Math.PI * v.f * k) / v.fs)); }
      p.stem(ts, ys, { color: "c1", r: 4, width: 1 });
      W.out(`$f_s/2 = ${fmt(v.fs / 2)}$ Hz. Frequenza che il sistema digitale crede di vedere: <b>${fmt(fa)} Hz</b>. ${ok ? '<span class="good">Campionamento corretto: coincide con quella vera.</span>' : '<span class="bad">Aliasing: la sinusoide a ' + fmt(v.f) + " Hz si traveste da " + fmt(fa) + " Hz.</span>"}`);
    },
  });

  /* ---------- funzione Q ---------- */
  NB.widget("#w-q", {
    row: true,
    plots: [
      { height: 250, x: [-4, 4], y: [0, 1.0], title: "densità del valore ricevuto" },
      { height: 250, x: [0, 16], y: [1e-8, 1], ylog: true, title: "P_e = Q(a/σ)" },
    ],
    controls: [
      { key: "snr", label: "Rapporto $a^2/\\sigma^2$ (SNR)", min: -5, max: 16, step: 0.5, value: 6, unit: "dB" },
    ],
    draw(v, [pd, pb], W) {
      const a = 1, s = a / Math.sqrt(NB.undb(v.snr));
      const g = (x, m) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));
      const top = Math.max(0.5, g(1, 1) * 1.1);
      pd.view(-4, 4, 0, top);
      pd.axes({ xlabel: "valore ricevuto", ny: 3 });
      pd.fn((x) => g(x, -a) * 0.5, { color: "c2", width: 2, fillTo: 0, fillAlpha: 0.06 });
      pd.fn((x) => g(x, a) * 0.5, { color: "c1", width: 2, fillTo: 0, fillAlpha: 0.06 });
      pd.fn((x) => g(x, a) * 0.5, { color: "c6", width: 0.1, from: -4, to: 0, fillTo: 0, fillAlpha: 0.45 });
      pd.fn((x) => g(x, -a) * 0.5, { color: "c6", width: 0.1, from: 0, to: 4, fillTo: 0, fillAlpha: 0.45 });
      pd.vline(0, { color: "ink", dash: [5, 4] });
      pd.text(0, top * 0.93, "soglia", { align: "center", size: 11, bg: true });
      pd.text(-a, top * 0.8, "bit 0: −a", { align: "center", color: "c2", size: 11 });
      pd.text(a, top * 0.8, "bit 1: +a", { align: "center", color: "c1", size: 11 });
      const pe = NB.Q(a / s);
      pb.axes({ xlabel: "SNR [dB]" });
      pb.fn((d) => NB.Q(Math.sqrt(NB.undb(d))), { color: "c1", width: 2.2, from: -5 > 0 ? -5 : 0 });
      if (v.snr >= 0) pb.dots([v.snr], [pe], { color: "c6", r: 5 });
      W.out(`$a/\\sigma = ${fix(a / s, 2)}$ &nbsp;→&nbsp; $P_e = Q(${fix(a / s, 2)}) = ${fmt(pe, 3)}$, cioè circa un bit sbagliato ogni ${fmt(1 / pe, 3)}. Aumentare l'SNR di pochi dB fa scendere la probabilità di errore di ordini di grandezza.`);
    },
  });
})();
