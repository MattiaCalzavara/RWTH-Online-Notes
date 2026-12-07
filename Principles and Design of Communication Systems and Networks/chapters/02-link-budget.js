/* Capitolo 02: widget */
(function () {
  const { fmt, fix, si } = NB;
  const fspl = (d, f) => 20 * Math.log10((4 * Math.PI * d * f) / NB.c0);
  const dist = (m) => (m < 1000 ? fmt(m, 3) + " m" : fmt(m / 1000, 3) + " km");
  const sgn = (x, d = 1) => (x >= 0 ? "+" : "−") + fix(Math.abs(x), d);

  /* ---------- diagramma dei livelli ---------- */
  NB.widget("#w-level", {
    plots: [{ height: 340, x: [0, 7], y: [-100, 40], margin: { l: 52, r: 16, t: 16, b: 40 } }],
    controls: [
      { key: "pt", label: "Potenza TX $P_t$", min: -10, max: 50, step: 1, value: 20, unit: "dBm" },
      { key: "at", label: "Perdita cavo TX $A_t$", min: 0, max: 10, step: 0.5, value: 2, unit: "dB" },
      { key: "gt", label: "Guadagno antenna TX $G_t$", min: 0, max: 35, step: 1, value: 10, unit: "dBi" },
      { key: "f", label: "Frequenza", min: 8.7, max: 10.6, step: 0.001, value: Math.log10(2.4e9), fmt: (v) => si(Math.pow(10, v), "Hz") },
      { key: "d", label: "Distanza", min: 1, max: 5, step: 0.001, value: Math.log10(5000), fmt: (v) => dist(Math.pow(10, v)) },
      { key: "gr", label: "Guadagno antenna RX $G_r$", min: 0, max: 35, step: 1, value: 14, unit: "dBi" },
      { key: "ar", label: "Perdita cavo RX $A_r$", min: 0, max: 10, step: 0.5, value: 2, unit: "dB" },
      { key: "s", label: "Sensibilità RX", min: -130, max: -50, step: 1, value: -82, unit: "dBm" },
      { key: "slide", label: "Usa il free space loss delle slide (113 dB)", type: "check", value: false },
      { type: "button", label: "Esempio slide: AP → client", onClick: (W) => { [["pt", 20], ["at", 2], ["gt", 10], ["gr", 14], ["ar", 2], ["s", -82], ["d", Math.log10(5000)], ["f", Math.log10(2.4e9)]].forEach(([k, x]) => W.set(k, x)); W.set("slide", true); } },
      { type: "button", label: "Client → AP", onClick: (W) => { [["pt", 15], ["at", 2], ["gt", 14], ["gr", 10], ["ar", 2], ["s", -89], ["d", Math.log10(5000)], ["f", Math.log10(2.4e9)]].forEach(([k, x]) => W.set(k, x)); W.set("slide", true); } },
    ],
    draw(v, [p], W) {
      const f = Math.pow(10, v.f), d = Math.pow(10, v.d);
      const L = v.slide ? 113 : fspl(d, f);
      const l0 = v.pt, l1 = l0 - v.at, l2 = l1 + v.gt, l3 = l2 - L, l4 = l3 + v.gr, l5 = l4 - v.ar;
      const top = Math.max(l2, l0) + 12, bot = Math.min(v.s, l5) - 15;
      p.view(0, 7, bot, top);
      p.axes({ xlabel: "livello di potenza lungo la catena [dBm]", xticks: [], noXLabels: true });
      const xs = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6, 7];
      const ys = [l0, l0, l1, l1, l2, l2, l3, l3, l3, l4, l4, l5, l5];
      p.hline(v.s, { color: "c6", dash: [6, 4], width: 1.5 });
      p.text(0.05, v.s, "sensibilità RX " + v.s + " dBm", { base: "top", dy: 4, color: "c6", size: 11 });
      p.path(xs, ys, { color: "c1", width: 2.6 });
      const labs = [[0.5, l0, "P_t", sgn(v.pt, 0) + " dBm"], [1.5, l1, "cavo", "−" + fix(v.at, 1)], [2.5, l2, "antenna TX", "+" + v.gt + " dBi"], [3.5, (l2 + l3) / 2, "spazio libero", "−" + fix(L, 1) + " dB"], [4.5, l3, "antenna RX", "+" + v.gr + " dBi"], [5.5, l4, "cavo", "−" + fix(v.ar, 1)], [6.5, l5, "P_r", fix(l5, 1) + " dBm"]];
      labs.forEach(([x, y, a, b]) => {
        p.text(x, y, a, { align: "center", base: "bottom", dy: -18, size: 11, color: "ink3" });
        p.text(x, y, b, { align: "center", base: "bottom", dy: -4, size: 12, color: "ink", font: "mono" });
      });
      const m = l5 - v.s;
      p.arrow(6.85, v.s, 6.85, l5, { color: m >= 0 ? "c3" : "c6", width: 1.6, head: 7 });
      p.text(6.8, (l5 + v.s) / 2, "margine " + fix(m, 1) + " dB", { align: "right", color: m >= 0 ? "c3" : "c6", size: 12, bold: true, bg: true });
      // portata massima a margine nullo
      const Lmax = v.pt - v.at + v.gt + v.gr - v.ar - v.s;
      const dmax = (NB.c0 / (4 * Math.PI * f)) * Math.pow(10, Lmax / 20);
      W.out(`<div class="kv"><div><span>potenza ricevuta</span><b>${fix(l5, 1)} dBm</b></div><div><span>margine</span><b class="${m >= 0 ? "good" : "bad"}">${fix(m, 1)} dB</b></div><div><span>esito</span><b class="${m >= 0 ? "good" : "bad"}">${m >= 0 ? "collegamento fattibile" : "non fattibile"}</b></div><div><span>$\\lambda$</span><b>${si(NB.c0 / f, "m")}</b></div><div><span>portata massima (margine 0, spazio libero)</span><b>${dist(dmax)}</b></div></div>`);
    },
  });

  /* ---------- sensibilità ---------- */
  NB.widget("#w-sens", {
    row: true,
    plots: [
      { height: 260, x: [0, 4], y: [-180, -60], title: "la somma dei termini", margin: { l: 52, r: 12, t: 16, b: 30 } },
      { height: 260, x: [1e3, 1e9], y: [-150, -50], xlog: true, title: "sensibilità vs bit rate" },
    ],
    controls: [
      { key: "eb", label: "$(E_b/N_0)_{\\text{reqd}}$", min: 0, max: 25, step: 0.5, value: 10, unit: "dB" },
      { key: "rb", label: "Bit rate $R_b$", min: 3, max: 9, step: 0.05, value: 6, fmt: (v) => si(Math.pow(10, v), "bit/s") },
      { key: "nf", label: "Noise figure $F$", min: 0, max: 15, step: 0.5, value: 6, unit: "dB" },
      { key: "bw", label: "Banda $B$ (rapporto $B/R_b$)", min: 0.5, max: 4, step: 0.1, value: 1, fmt: (v) => "B = " + fix(v, 1) + " · R_b" },
    ],
    draw(v, [a, b], W) {
      const rbdb = 10 * v.rb, P = v.eb + rbdb - 174 + v.nf;
      const lv = [-174, -174 + rbdb, -174 + rbdb + v.nf, P];
      a.view(0, 4, Math.min(-180, P - 10), Math.max(-60, P + 15));
      a.axes({ ylabel: "dBm", xticks: [], noXLabels: true });
      const names = [["−174", "kT su 1 Hz"], ["+" + fix(rbdb, 1), "10 log R_b"], ["+" + fix(v.nf, 1), "F"], ["+" + fix(v.eb, 1), "E_b/N_0"]];
      const cols = ["ink3", "c1", "c2", "c4"];
      let prev = a.y0;
      for (let i = 0; i < 4; i++) {
        const y0 = i === 0 ? a.y0 : lv[i - 1], y1 = lv[i];
        a.rect(i + 0.15, Math.min(y0, y1), i + 0.85, Math.max(y0, y1), { color: cols[i], fill: cols[i], fillAlpha: 0.45 });
        a.text(i + 0.5, Math.max(y0, y1), names[i][0], { align: "center", base: "bottom", dy: -16, size: 12, font: "mono", color: "ink" });
        a.text(i + 0.5, Math.max(y0, y1), names[i][1], { align: "center", base: "bottom", dy: -3, size: 10.5, color: "ink3" });
        prev = y1;
      }
      a.hline(P, { color: "c6", dash: [5, 4] });
      b.axes({ xlabel: "R_b [bit/s]", ylabel: "dBm", xpow: true });
      b.fn((r) => v.eb + 10 * Math.log10(r) - 174 + v.nf, { color: "c1", width: 2.2 });
      b.dots([Math.pow(10, v.rb)], [P], { color: "c6", r: 5 });
      const snr = v.eb + 10 * Math.log10(1 / v.bw);
      const Pn = -174 + 10 * Math.log10(v.bw * Math.pow(10, v.rb)) + v.nf;
      W.out(`<div class="kv"><div><span>sensibilità</span><b>${fix(P, 1)} dBm</b></div><div><span>potenza di rumore $P_n$ in $B$</span><b>${fix(Pn, 1)} dBm</b></div><div><span>$\\snr_{\\text{reqd}} = E_b/N_0 + 10\\log(R_b/B)$</span><b>${fix(snr, 1)} dB</b></div><div><span>verifica $P_n + \\snr$</span><b>${fix(Pn + snr, 1)} dBm</b></div></div>
      <p class="small" style="margin:.4rem 0 0">Cambia la banda: rumore e SNR richiesto cambiano in direzioni opposte e la sensibilità resta la stessa. Conta il bit rate, non la banda.</p>`);
    },
  });

  /* ---------- Friis: guadagni fissi vs aperture fisse ---------- */
  NB.widget("#w-friis", {
    plots: [{ height: 290, x: [1e8, 1e11], y: [-140, -20], xlog: true }],
    legend: [["c1", "guadagni fissati: $P_{RX}\\propto\\lambda^2$"], ["c2", "aperture fissate: $P_{RX}\\propto 1/\\lambda^2$"]],
    controls: [
      { key: "d", label: "Distanza $R$", min: 1, max: 4, step: 0.05, value: 3, fmt: (v) => dist(Math.pow(10, v)) },
      { key: "g", label: "Guadagno di ciascuna antenna (curva blu)", min: 0, max: 30, step: 1, value: 6, unit: "dBi" },
      { key: "a", label: "Area di ciascuna antenna (curva magenta)", min: -4, max: 0, step: 0.05, value: -2, fmt: (v) => fmt(Math.pow(10, v) * 1e4, 3) + " cm²" },
    ],
    draw(v, [p], W) {
      const R = Math.pow(10, v.d), A = Math.pow(10, v.a), Pt = 20;
      const pg = (f) => Pt + 2 * v.g + 20 * Math.log10(NB.c0 / f / (4 * Math.PI * R));
      const pa = (f) => Pt + 10 * Math.log10((A * A) / (Math.pow(NB.c0 / f, 2) * R * R));
      const ys = [pg(1e8), pg(1e11), pa(1e8), pa(1e11)];
      p.view(1e8, 1e11, Math.min(...ys) - 5, Math.max(...ys) + 5);
      p.axes({ xlabel: "frequenza [Hz]", ylabel: "P_RX [dBm] con P_TX = 20 dBm" });
      const fbad = NB.c0 / Math.sqrt(4 * Math.PI * A); // sotto questa f l'antenna di area A avrebbe G<1
      if (fbad > 1e8) p.band(1e8, Math.min(fbad, 1e11), { color: "ink3", alpha: 0.1 });
      p.fn(pg, { color: "c1", width: 2.4 });
      p.fn(pa, { color: "c2", width: 2.4 });
      // frequenza di incrocio: G = 4πA/λ²
      const fx = (NB.c0 / Math.sqrt((4 * Math.PI * A) / NB.undb(v.g)));
      if (fx > 1e8 && fx < 1e11) { p.vline(fx, { color: "ink3" }); p.text(fx, pg(fx), "incrocio", { dx: 6, base: "bottom", dy: -6, size: 11, color: "ink2" }); }
      W.out(`Le curve si incrociano a ${si(fx, "Hz")}: lì un'antenna da ${fmt(A * 1e4, 3)} cm² ha proprio guadagno ${v.g} dBi ($G = 4\\pi A/\\lambda^2$). Sopra quella frequenza la stessa area dà più guadagno, e conviene salire in frequenza. ${fbad > 1e8 ? "La fascia grigia (sotto " + si(fbad, "Hz") + ") è dove quell'area darebbe un guadagno minore di 0 dBi: lì il modello ad apertura fissa non ha senso fisico." : ""}`);
    },
  });

  /* ---------- FSPL ---------- */
  const FREQS = [["f09", 0.9e9, "900 MHz", "c3"], ["f24", 2.4e9, "2,4 GHz", "c1"], ["f53", 5.3e9, "5,3 GHz", "c2"], ["f28", 28e9, "28 GHz", "c4"]];
  NB.widget("#w-fspl", {
    plots: [{ height: 300, x: [10, 5e4], y: [40, 170], xlog: true }],
    controls: [
      { key: "d", label: "Distanza", min: 1, max: 4.69, step: 0.001, value: Math.log10(5000), fmt: (v) => dist(Math.pow(10, v)) },
      ...FREQS.map(([k, , l]) => ({ key: k, label: l, type: "check", value: k === "f24" || k === "f53" })),
    ],
    draw(v, [p], W) {
      p.axes({ xlabel: "distanza [m]", ylabel: "path loss [dB]" });
      const d = Math.pow(10, v.d);
      p.vline(d, { color: "ink3" });
      let txt = [];
      FREQS.forEach(([k, f, l, c]) => {
        if (!v[k]) return;
        p.fn((x) => fspl(x, f), { color: c, width: 2.2 });
        const L = fspl(d, f);
        p.dots([d], [L], { color: c, r: 4.5 });
        p.text(4e4, fspl(4e4, f), l, { align: "right", base: "bottom", dy: -4, color: c, size: 11 });
        txt.push(`<div><span>${l}</span><b>${fix(L, 1)} dB</b></div>`);
      });
      W.out(`<div class="kv"><div><span>a ${dist(d)}</span><b></b></div>${txt.join("")}</div><p class="small" style="margin:.4rem 0 0">Pendenza: 20 dB per decade di distanza (6 dB ogni raddoppio). Tra 2,4 e 5,3 GHz la differenza è sempre $20\\log_{10}(5{,}3/2{,}4) = 6{,}9$ dB, a qualsiasi distanza.</p>`);
    },
  });

  /* ---------- LTE ---------- */
  NB.widget("#w-lte", {
    plots: [{ height: 280, x: [10, 1e5], y: [60, 200], xlog: true }],
    legend: [["c1", "spazio libero (n = 2)"], ["c2", "path loss con esponente n = 3,5"], ["c6", "perdita ammessa"]],
    controls: [
      { key: "pt", label: "Potenza TX eNodeB", min: 30, max: 49, step: 0.5, value: 46, unit: "dBm" },
      { key: "gt", label: "Guadagno antenna eNodeB", min: 0, max: 21, step: 0.5, value: 18, unit: "dBi" },
      { key: "nf", label: "Noise figure UE", min: 3, max: 12, step: 0.5, value: 7, unit: "dB" },
      { key: "sinr", label: "SINR richiesto", min: -5, max: 20, step: 0.01, value: 1.06, unit: "dB" },
      { key: "sh", label: "Margine di shadowing", min: 0, max: 15, step: 0.5, value: 7, unit: "dB" },
      { key: "im", label: "Margine di interferenza", min: 0, max: 10, step: 0.5, value: 4, unit: "dB" },
      { key: "ind", label: "Penetrazione indoor", min: 0, max: 30, step: 1, value: 20, unit: "dB" },
      { key: "f", label: "Frequenza portante", type: "select", options: [["0.8", "800 MHz"], ["2", "2 GHz"], ["2.6", "2,6 GHz"]], value: "2" },
    ],
    draw(v, [p], W) {
      const eirp = v.pt + v.gt - 2, floor = -104.43 + v.nf, sens = floor + v.sinr;
      const L = eirp - sens - 1 - v.sh - v.im - v.ind;
      const f = v.f * 1e9, lam = NB.c0 / f, L1 = 20 * Math.log10((4 * Math.PI) / lam);
      const dfs = Math.pow(10, (L - L1) / 20), d35 = Math.pow(10, (L - L1) / 35);
      p.axes({ xlabel: "distanza [m]", ylabel: "dB" });
      p.fn((d) => L1 + 20 * Math.log10(d), { color: "c1", width: 2.2 });
      p.fn((d) => L1 + 35 * Math.log10(d), { color: "c2", width: 2.2 });
      p.hline(L, { color: "c6", dash: [6, 4], width: 1.6 });
      p.dots([dfs, d35], [L, L], { color: "c6", r: 5 });
      W.out(`<div class="kv"><div><span>EIRP</span><b>${fix(eirp, 2)} dBm</b></div><div><span>rumore RX</span><b>${fix(floor, 2)} dBm</b></div><div><span>sensibilità</span><b>${fix(sens, 2)} dBm</b></div><div><span>perdita ammessa</span><b>${fix(L, 2)} dB</b></div><div><span>portata in spazio libero</span><b>${dist(dfs)}</b></div><div><span>portata con n = 3,5</span><b>${dist(d35)}</b></div></div>
      <p class="small" style="margin:.4rem 0 0">Con i valori delle slide la perdita ammessa è 126,37 dB. In spazio libero sarebbero decine di km; con un esponente realistico per la città la cella si riduce a qualche centinaio di metri. Il modello di path loss conta quanto tutto il resto del budget.</p>`);
    },
  });

  /* ---------- shadowing ---------- */
  NB.widget("#w-shadow", {
    plots: [
      { height: 200, x: [0, 300], y: [-130, -50], title: "potenza ricevuta in 300 punti alla stessa distanza" },
      { height: 200, x: [-130, -50], y: [0, 0.12], title: "distribuzione (in dB)" },
    ],
    controls: [
      { key: "sig", label: "Deviazione standard $\\sigma$", min: 2, max: 12, step: 0.5, value: 8, unit: "dB" },
      { key: "m", label: "Margine di shadowing $M$", min: 0, max: 25, step: 0.5, value: 7, unit: "dB" },
      { type: "button", label: "Nuovi punti", onClick: (W) => { W.state.z = Array.from({ length: 300 }, () => NB.randn()); } },
    ],
    init(W) { W.state.z = Array.from({ length: 300 }, () => NB.randn()); },
    draw(v, [a, b], W) {
      const sens = -100, mean = sens + v.m;
      const pts = W.state.z.map((z) => mean + v.sig * z);
      a.axes({ xlabel: "punto", ylabel: "dBm" });
      a.hline(mean, { color: "c1", dash: [6, 4] });
      a.hband(-130, sens, { color: "c6", alpha: 0.08 });
      a.hline(sens, { color: "c6", width: 1.4, dash: [] });
      const xi = pts.map((_, i) => i);
      const bad = pts.map((y) => y < sens);
      a.dots(xi.filter((i) => !bad[i]), pts.filter((y, i) => !bad[i]), { color: "c1", r: 2.2 });
      a.dots(xi.filter((i) => bad[i]), pts.filter((y, i) => bad[i]), { color: "c6", r: 2.6 });
      a.text(295, mean, "media del modello", { align: "right", base: "bottom", dy: -3, size: 11, color: "c1", bg: true });
      a.text(295, sens, "sensibilità", { align: "right", base: "top", dy: 3, size: 11, color: "c6", bg: true });
      const g = (x) => Math.exp(-((x - mean) ** 2) / (2 * v.sig * v.sig)) / (v.sig * Math.sqrt(2 * Math.PI));
      b.view(-130, -50, 0, g(mean) * 1.15);
      b.axes({ xlabel: "potenza ricevuta [dBm]", ny: 3 });
      b.fn(g, { color: "c1", width: 2, fillTo: 0, fillAlpha: 0.1 });
      b.fn(g, { color: "c6", width: 0.5, to: sens, fillTo: 0, fillAlpha: 0.5 });
      b.vline(sens, { color: "c6", dash: [] });
      const th = NB.Q(v.m / v.sig), emp = bad.filter(Boolean).length / pts.length;
      W.out(`Probabilità di fuori servizio: teorica $Q(M/\\sigma) = Q(${fix(v.m / v.sig, 2)}) = ${fix(th * 100, 2)}\\%$, nei 300 punti simulati ${fix(emp * 100, 1)}%. Per avere il 90% di copertura serve $M \\approx 1{,}28\\,\\sigma$ = ${fix(1.28 * v.sig, 1)} dB; per il 99%, $M\\approx 2{,}33\\,\\sigma$ = ${fix(2.33 * v.sig, 1)} dB.`);
    },
  });

  /* ---------- multipath ---------- */
  function makeEnv(N, los) {
    const paths = [];
    const K = 5; // fattore di Rice per il caso con componente diretta
    for (let i = 0; i < N; i++) {
      paths.push({ r: 0.3 + Math.random(), th: Math.random() * 2 * Math.PI, ph: Math.random() * 2 * Math.PI });
    }
    let s = paths.reduce((acc, q) => acc + q.r * q.r, 0);
    paths.forEach((q) => (q.r = Math.sqrt((q.r * q.r) / s) * (los ? Math.sqrt(1 / (K + 1)) : 1)));
    if (los) paths.unshift({ r: Math.sqrt(K / (K + 1)), th: 0, ph: 0, los: true });
    // curva di potenza e massima estensione
    const xs = NB.linspace(0, 5, 600), pw = [];
    let ext = 0;
    xs.forEach((x) => {
      let re = 0, im = 0;
      paths.forEach((q) => {
        const a = q.ph + 2 * Math.PI * x * Math.cos(q.th);
        re += q.r * Math.cos(a); im += q.r * Math.sin(a);
        ext = Math.max(ext, Math.abs(re), Math.abs(im));
      });
      pw.push(10 * Math.log10(re * re + im * im + 1e-6));
    });
    return { paths, xs, pw, ext };
  }
  NB.widget("#w-multi", {
    row: true,
    plots: [
      { height: 300, x: [-2, 2], y: [-2, 2], equal: true, margin: { l: 30, r: 12, t: 12, b: 26 }, title: "fasori" },
      { height: 300, x: [0, 5], y: [-35, 10], margin: { l: 44, r: 12, t: 12, b: 34 }, title: "potenza ricevuta" },
    ],
    animate: true,
    controls: [
      { key: "n", label: "Numero di cammini", min: 2, max: 20, step: 1, value: 6 },
      { key: "los", label: "Cammino diretto forte (linea di vista)", type: "check", value: false },
      { type: "button", label: "Nuovo ambiente", onClick: (W) => { W.state.env = null; } },
    ],
    draw(v, [pc, pp], W, t) {
      const key = v.n + "|" + v.los;
      if (!W.state.env || W.state.key !== key) { W.state.env = makeEnv(v.n, v.los); W.state.key = key; }
      const E = W.state.env;
      const x = (t * 0.35) % 5;
      const R = Math.max(1.2, E.ext * 1.1);
      pc.view(-R, R, -R, R);
      pc.axes({ nx: 4, ny: 4, xlabel: "Re", ylabel: "Im" });
      let re = 0, im = 0;
      E.paths.forEach((q, i) => {
        const a = q.ph + 2 * Math.PI * x * Math.cos(q.th);
        const nr = re + q.r * Math.cos(a), ni = im + q.r * Math.sin(a);
        pc.arrow(re, im, nr, ni, { color: q.los ? "c4" : i % 2 ? "c1" : "c2", width: 1.6, head: 6 });
        re = nr; im = ni;
      });
      pc.arrow(0, 0, re, im, { color: "ink", width: 2.6, head: 9 });
      pp.axes({ xlabel: "posizione [λ]", ylabel: "dB" });
      pp.path(E.xs, E.pw, { color: "c1", width: 1.8 });
      const cur = 10 * Math.log10(re * re + im * im + 1e-6);
      pp.vline(x, { color: "ink3" });
      pp.dots([x], [cur], { color: cur < -10 ? "c6" : "c3", r: 5 });
      pp.hline(0, { color: "ink3" });
      W.out(`Posizione ${fix(x, 2)} λ: potenza ${fix(cur, 1)} dB rispetto alla media. ${cur < -10 ? '<span class="bad">Buco di fading: i cammini si stanno cancellando.</span>' : cur > 2 ? '<span class="good">Somma costruttiva.</span>' : ""} Distanza tipica tra due buchi: circa mezza lunghezza d'onda.${v.los ? " Con un cammino diretto forte (freccia ambra) le fluttuazioni sono molto più piccole: fading di Rice invece che di Rayleigh." : ""}`);
    },
  });
})();
