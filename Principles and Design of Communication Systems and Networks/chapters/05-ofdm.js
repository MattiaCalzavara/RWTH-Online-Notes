/* Capitolo 05: OFDM, widget */
(function () {
  const { fmt, fix, si } = NB;

  /* ------------------------------------------------------------------ */
  /* Helper locali: complessi, (I)FFT normalizzate, costellazioni, link   */
  /* ------------------------------------------------------------------ */
  // DFT/IDFT con normalizzazione 1/sqrt(N), su copie degli array
  function dft(re, im, inverse) {
    const N = re.length, r = Float64Array.from(re), i = Float64Array.from(im);
    NB.fft(r, i, !!inverse);
    const s = 1 / Math.sqrt(N);
    for (let k = 0; k < N; k++) { r[k] *= s; i[k] *= s; }
    return [r, i];
  }
  function constellation(M) {
    if (M === 2) return [[1, 0], [-1, 0]];
    if (M === 4) { const a = Math.SQRT1_2; return [[a, a], [-a, a], [-a, -a], [a, -a]]; }
    // 16-QAM normalizzata a energia media 1
    const pts = [], L = [-3, -1, 1, 3], s = 1 / Math.sqrt(10);
    for (const x of L) for (const y of L) pts.push([x * s, y * s]);
    return pts;
  }
  function nearest(pts, x, y) {
    let best = 0, bd = Infinity;
    pts.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < bd) { bd = d; best = i; } });
    return best;
  }
  // risposta in frequenza discreta di un canale a tap: H[n] = sum h_l e^{-j2pi n l/N}
  function chanH(taps, N) {
    const Hr = new Float64Array(N), Hi = new Float64Array(N);
    for (let n = 0; n < N; n++) {
      taps.forEach(([hr, hi], l) => {
        const a = (-2 * Math.PI * n * l) / N, c = Math.cos(a), s = Math.sin(a);
        Hr[n] += hr * c - hi * s; Hi[n] += hr * s + hi * c;
      });
    }
    return [Hr, Hi];
  }
  /**
   * Simula un collegamento OFDM in banda base.
   * opts: {N, cp, taps:[[re,im],...], snr (dB, Infinity = senza rumore), nSym, M, seed}
   */
  function simLink(o) {
    const r = NB.rng(o.seed || 1);
    const pts = constellation(o.M || 4);
    const N = o.N, cp = o.cp, Ls = N + cp, tot = o.nSym * Ls;
    const sRe = new Float64Array(tot), sIm = new Float64Array(tot);
    const idx = [];
    for (let m = 0; m < o.nSym; m++) {
      const ar = new Float64Array(N), ai = new Float64Array(N), id = [];
      for (let n = 0; n < N; n++) { const q = Math.floor(r() * pts.length) % pts.length; id.push(q); ar[n] = pts[q][0]; ai[n] = pts[q][1]; }
      idx.push(id);
      const [xr, xi] = dft(ar, ai, true);
      const off = m * Ls;
      for (let k = 0; k < cp; k++) { sRe[off + k] = xr[N - cp + k]; sIm[off + k] = xi[N - cp + k]; }
      for (let k = 0; k < N; k++) { sRe[off + cp + k] = xr[k]; sIm[off + cp + k] = xi[k]; }
    }
    // convoluzione lineare con il canale (attraversa i confini dei simboli)
    const yRe = new Float64Array(tot), yIm = new Float64Array(tot);
    for (let t = 0; t < tot; t++) {
      let a = 0, b = 0;
      o.taps.forEach(([hr, hi], l) => { if (t - l >= 0) { a += hr * sRe[t - l] - hi * sIm[t - l]; b += hr * sIm[t - l] + hi * sRe[t - l]; } });
      yRe[t] = a; yIm[t] = b;
    }
    const clean = [Float64Array.from(yRe), Float64Array.from(yIm)];
    if (isFinite(o.snr)) {
      const sd = Math.sqrt(NB.undb(-o.snr) / 2);
      for (let t = 0; t < tot; t++) { yRe[t] += sd * r.n(); yIm[t] += sd * r.n(); }
    }
    const [Hr, Hi] = chanH(o.taps, N);
    const Y = [];
    for (let m = 0; m < o.nSym; m++) {
      const st = m * Ls + cp;
      const [Yr, Yi] = dft(yRe.slice(st, st + N), yIm.slice(st, st + N), false);
      Y.push([Yr, Yi]);
    }
    return { pts, idx, sRe, sIm, yRe, yIm, clean, Hr, Hi, Y, N, cp, Ls };
  }

  const TAPS = {
    flat: [[1, 0]],
    ex4: [[1, 0], [0.5, 0]],
    b: [[0.8, 0], [0, 0.5], [0.3, 0]],
    c: [[0.7, 0], [0.4, -0.3], [0, 0], [0.35, 0.2]],
    d: [[0.6, 0], [0, 0], [0.45, 0.3], [0, 0], [0, 0], [-0.4, 0.2]],
  };
  const TAP_OPTS = [
    ["flat", "piatto: 1 cammino (L = 1)"],
    ["ex4", "esercizio 4: δ(k) + 0,5 δ(k−1) (L = 2)"],
    ["b", "3 cammini (L = 3)"],
    ["c", "4 cammini (L = 4)"],
    ["d", "eco lunga (L = 6)"],
  ];

  /* ------------------------------------------------------------------ */
  /* Delay spread                                                       */
  /* ------------------------------------------------------------------ */
  const PRESETS_DS = {
    indoor: "0:1; 30:0.6; 60:0.4; 110:0.2",
    slide: "0:1; 40:0.7; 90:0.45; 140:0.25",
    two: "0:1; 200:1",
    urban: "0:1; 800:0.6; 2000:0.4",
    flat: "0:1",
  };
  function parseTaps(s) {
    const out = [];
    String(s).split(/[;\n]/).forEach((p) => {
      const m = p.split(":");
      if (m.length === 2) { const t = parseFloat(m[0].replace(",", ".")), a = parseFloat(m[1].replace(",", ".")); if (isFinite(t) && isFinite(a) && t >= 0) out.push([t, a]); }
    });
    return out;
  }
  NB.widget("#w-delay", {
    plots: [
      { height: 190, x: [0, 200], y: [0, 1.1], title: "profilo potenza-ritardo A(τ) = |a|²" },
      { height: 210, x: [-30, 30], y: [-30, 8], title: "|H(f)|² [dB] e banda del segnale" },
    ],
    controls: [
      { key: "pre", label: "Esempio", type: "select", options: [["indoor", "interno (Wi-Fi)"], ["slide", "simile alla slide 3"], ["two", "due cammini uguali a 200 ns"], ["urban", "urbano (µs)"], ["flat", "un solo cammino"], ["custom", "personalizzato"]], value: "indoor" },
      { key: "taps", label: "Cammini (ritardo ns : ampiezza)", type: "text", value: PRESETS_DS.indoor },
      { key: "lw", label: "Banda del segnale $W$", min: -1, max: 2, step: 0.05, value: 1.3, fmt: (v) => si(Math.pow(10, v) * 1e6, "Hz") },
    ],
    draw(v, [p1, p2], W) {
      if (v.pre !== W.state.pre) {
        W.state.pre = v.pre;
        if (v.pre !== "custom") { W.set("taps", PRESETS_DS[v.pre]); v.taps = PRESETS_DS[v.pre]; }
      }
      const taps = parseTaps(v.taps);
      if (!taps.length) { W.out('<span class="bad">Scrivi almeno un cammino, per esempio <code>0:1; 50:0.5</code>.</span>'); return; }
      const P = taps.map((t) => t[1] * t[1]), S = P.reduce((a, b) => a + b, 0);
      const mean = taps.reduce((a, t, i) => a + t[0] * P[i], 0) / S;
      const rms = Math.sqrt(taps.reduce((a, t, i) => a + (t[0] - mean) ** 2 * P[i], 0) / S);
      const tmax = Math.max(...taps.map((t) => t[0])), tmin = Math.min(...taps.map((t) => t[0]));
      const Td = tmax - tmin;
      const Pmax = Math.max(...P);
      p1.view(0, Math.max(50, tmax * 1.25), 0, Pmax * 1.2);
      p1.axes({ xlabel: "ritardo τ [ns]", ny: 3 });
      if (rms > 0) p1.band(mean - rms, mean + rms, { color: "c4", alpha: 0.15 });
      p1.vline(mean, { color: "c4", dash: [5, 4], width: 1.5 });
      p1.text(mean, Pmax * 1.12, "τ̄", { align: "center", color: "c4", bold: true, bg: true });
      p1.stem(taps.map((t) => t[0]), P, { color: "c1", r: 4 });

      const Wmhz = Math.pow(10, v.lw), Bc = rms > 0 ? 1e3 / rms : Infinity; // MHz (rms in ns)
      const F = Math.max(Wmhz * 1.5, isFinite(Bc) ? Math.min(Bc, Wmhz * 4) : 0);
      const H2 = (fMHz) => {
        let re = 0, im = 0;
        taps.forEach(([t, a]) => { const ph = -2 * Math.PI * fMHz * 1e6 * t * 1e-9; re += a * Math.cos(ph); im += a * Math.sin(ph); });
        return NB.db(re * re + im * im + 1e-12);
      };
      const top = NB.db(Math.pow(taps.reduce((a, t) => a + Math.abs(t[1]), 0), 2)) + 4;
      p2.view(-F, F, Math.max(-40, top - 45), top);
      p2.axes({ xlabel: "f − f_c [MHz]", ny: 4 });
      p2.band(-Wmhz / 2, Wmhz / 2, { color: "c3", alpha: 0.13 });
      p2.fn(H2, { color: "c2", width: 2, samples: 900 });
      // variazione dentro la banda
      let mn = Infinity, mx = -Infinity;
      for (let i = 0; i <= 300; i++) { const f = -Wmhz / 2 + (Wmhz * i) / 300, h = H2(f); mn = Math.min(mn, h); mx = Math.max(mx, h); }
      const ratio = Wmhz / Bc;
      let verdict;
      if (!isFinite(Bc) || ratio < 0.1) verdict = '<span class="good">fading piatto</span>: $W \\ll B_c$, dentro la banda il canale è circa un numero solo.';
      else if (ratio < 0.5) verdict = "zona di confine: $W$ è una frazione non trascurabile di $B_c$, il canale inizia a variare dentro la banda.";
      else verdict = '<span class="bad">fading selettivo</span>: $W \\gtrsim B_c$, dentro la banda ci sono picchi e buche (ISI nel tempo).';
      W.out(`<div class="kv">
        <div><span>$T_d$</span><b>${fmt(Td, 3)} ns</b></div>
        <div><span>$\\bar\\tau$</span><b>${fmt(mean, 3)} ns</b></div>
        <div><span>$\\tau_{rms}$</span><b>${fmt(rms, 3)} ns</b></div>
        <div><span>$B_c = 1/\\tau_{rms}$</span><b>${isFinite(Bc) ? si(Bc * 1e6, "Hz") : "∞"}</b></div>
        <div><span>$W/B_c$</span><b>${isFinite(Bc) ? fix(ratio, 2) : "0"}</b></div>
        <div><span>escursione di $|H|^2$ nella banda</span><b>${fix(mx - mn, 1)} dB</b></div>
      </div><p style="margin:.4rem 0 0">Verdetto: ${verdict}</p>`);
    },
  });

  /* ------------------------------------------------------------------ */
  /* Multipath a velocità diverse                                       */
  /* ------------------------------------------------------------------ */
  NB.widget("#w-mp", {
    plots: [{ height: 230, x: [0, 10], y: [-2.4, 2.4] }],
    legend: [["ink3", "bit trasmessi (cammino diretto)"], ["c1", "ricevuto: 1 + 0,6 (dopo 1 µs) + 0,4 (dopo 2 µs)"]],
    controls: [
      { key: "rb", label: "Bit rate", type: "select", options: [["0.1", "100 kbps (bit da 10 µs)"], ["1", "1 Mbps (bit da 1 µs)"], ["10", "10 Mbps (bit da 0,1 µs)"]], value: "0.1" },
    ],
    draw(v, [p], W) {
      const Tb = 1 / v.rb; // µs
      const span = 8 * Tb;
      const bits = [1, -1, 1, 1, -1, 1, -1, -1, 1, -1, 1, 1, -1, -1, 1, -1, 1, 1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1, -1, -1, 1, 1, 1, -1, 1, -1, -1, 1, -1, 1, 1];
      const x = (t) => (t < 0 ? 0 : bits[Math.floor(t / Tb) % bits.length]);
      p.view(0, span, -2.4, 2.4);
      p.axes({ xlabel: "t [µs]", ny: 4 });
      for (let k = 0; k * Tb <= span; k++) p.vline(k * Tb, { color: "rule", dash: [2, 4] });
      p.fn(x, { color: "ink3", width: 1.2, samples: 2000 });
      p.fn((t) => x(t) + 0.6 * x(t - 1) + 0.4 * x(t - 2), { color: "c1", width: 2, samples: 2000 });
      const spread = 2 / Tb;
      W.out(`Durata di un bit: ${fmt(Tb)} µs; ritardo massimo dell'eco: 2 µs, cioè ${fmt(spread, 3)} bit. ${spread < 0.3 ? '<span class="good">Le eco toccano solo l\'inizio di ogni bit: niente ISI apprezzabile.</span>' : spread < 1.5 ? "Le eco invadono una parte consistente del bit successivo." : '<span class="bad">Ogni campione ricevuto è la miscela di circa ' + Math.round(spread + 1) + " bit: ISI pesante, serve un equalizzatore lungo.</span>"}`);
    },
  });

  /* ------------------------------------------------------------------ */
  /* Ortogonalità                                                       */
  /* ------------------------------------------------------------------ */
  NB.widget("#w-orth", {
    plots: [
      { height: 180, x: [0, 1], y: [-1.3, 1.3], title: "due sottoportanti su un simbolo" },
      { height: 180, x: [0, 1], y: [-1.3, 1.3], title: "prodotto: area positiva e negativa" },
    ],
    controls: [
      { key: "k1", label: "Cicli della prima in $T$", min: 1, max: 5, step: 1, value: 2 },
      { key: "k2", label: "Cicli della seconda in $T$", min: 0.5, max: 6, step: 0.1, value: 3 },
    ],
    draw(v, [p1, p2], W) {
      const f1 = (t) => Math.cos(2 * Math.PI * v.k1 * t), f2 = (t) => Math.cos(2 * Math.PI * v.k2 * t);
      p1.axes({ xlabel: "t / T", ny: 4 });
      p1.fn(f1, { color: "c1", width: 2 });
      p1.fn(f2, { color: "c2", width: 2 });
      p2.axes({ xlabel: "t / T", ny: 4 });
      const pr = (t) => f1(t) * f2(t);
      p2.fn((t) => Math.max(0, pr(t)), { color: "c3", width: 0.1, fillTo: 0, fillAlpha: 0.35 });
      p2.fn((t) => Math.min(0, pr(t)), { color: "c6", width: 0.1, fillTo: 0, fillAlpha: 0.35 });
      p2.fn(pr, { color: "ink", width: 1.6 });
      let I = 0; const n = 4000;
      for (let i = 0; i < n; i++) I += pr((i + 0.5) / n) / n;
      const norm = Math.abs(2 * I) < 5e-4 ? 0 : 2 * I; // vale 1 se stessa frequenza intera
      const integer = Math.abs(v.k2 - Math.round(v.k2)) < 1e-9;
      W.out(`$\\dfrac{2}{T}\\displaystyle\\int_0^T \\cos(2\\pi\\tfrac{${v.k1}}{T}t)\\cos(2\\pi\\tfrac{${fmt(v.k2)}}{T}t)\\,dt = ${fix(norm, 3)}$. ${Math.abs(v.k1 - v.k2) < 1e-9 ? "Stessa frequenza: il prodotto è sempre positivo, integrale pieno. Così il ricevitore estrae il simbolo." : integer ? '<span class="good">Frequenze diverse e multiple intere di $1/T$: integrale nullo, le sottoportanti sono ortogonali.</span>' : '<span class="bad">La seconda fa un numero non intero di cicli: le aree non si compensano, la prima "sente" la seconda (interferenza).</span>'}`);
    },
  });

  /* ------------------------------------------------------------------ */
  /* Spettri sinc sovrapposti + offset di frequenza                      */
  /* ------------------------------------------------------------------ */
  NB.widget("#w-sinc", {
    plots: [{ height: 260, x: [-2, 7], y: [-0.35, 1.15] }],
    controls: [
      { key: "N", label: "Numero di sottoportanti", min: 2, max: 8, step: 1, value: 5 },
      { key: "eps", label: "Offset del ricevitore $\\varepsilon$ (frazione di $\\Delta f$)", min: -0.5, max: 0.5, step: 0.01, value: 0, fmt: (v) => fix(v, 2) + " Δf" },
    ],
    draw(v, [p], W) {
      const N = v.N, cols = ["c1", "c2", "c3", "c4", "c5"];
      p.view(-2, N + 1, -0.35, 1.15);
      p.axes({ xlabel: "f / Δf", ny: 4, xticks: Array.from({ length: N + 4 }, (_, i) => i - 2) });
      for (let n = 0; n < N; n++) p.fn((f) => NB.sinc(f - n), { color: cols[n % 5], width: 1.8 });
      for (let n = 0; n < N; n++) {
        p.vline(n + v.eps, { color: "ink", dash: [3, 3], width: 1 });
        for (let m = 0; m < N; m++) p.dots([n + v.eps], [NB.sinc(n + v.eps - m)], { color: m === n ? cols[m % 5] : "c6", r: m === n ? 4 : 3 });
      }
      const j = Math.floor((N - 1) / 2);
      const sig = NB.sinc(v.eps) ** 2;
      let ici = 0;
      for (let m = 0; m < N; m++) if (m !== j) ici += NB.sinc(j + v.eps - m) ** 2;
      W.out(`Sottoportante centrale (n = ${j}): potenza utile $\\mathrm{sinc}^2(\\varepsilon) = ${fix(sig, 3)}$, interferenza dalle altre ${fmt(ici, 3)}. ${Math.abs(v.eps) < 1e-9 ? '<span class="good">Senza offset ogni sottoportante si legge sul suo picco e tutte le altre passano per zero: ortogonalità perfetta.</span>' : "Rapporto segnale/interferenza: <b>" + fix(NB.db(sig / ici), 1) + " dB</b>. I punti rossi sono i contributi delle altre sottoportanti nel punto di lettura."}`);
    },
  });

  /* ------------------------------------------------------------------ */
  /* Costruttore di simbolo OFDM                                         */
  /* ------------------------------------------------------------------ */
  NB.widget("#w-sym", {
    plots: [
      { height: 170, x: [-0.5, 7.5], y: [-1.1, 1.1], title: "simboli a_n sulle sottoportanti" },
      { height: 240, x: [0, 1], y: [-2, 2], title: "simbolo OFDM nel tempo" },
    ],
    legend: [["c1", "parte reale"], ["c2", "parte immaginaria"], ["c4", "|s(t)|"]],
    controls: [
      { key: "N", label: "Sottoportanti $N$", type: "select", options: [["4", "4"], ["8", "8"], ["16", "16"]], value: "8" },
      { key: "pat", label: "Simboli", type: "select", options: [["rand", "QPSK casuali"], ["one", "una sola sottoportante (n = 2)"], ["two", "due sottoportanti (n = 1 e 3)"], ["eq", "tutte uguali (1+j)/√2"]], value: "rand" },
      { key: "env", label: "Mostra il modulo |s(t)|", type: "check", value: false },
      { type: "button", label: "Nuovi simboli casuali", onClick: (W) => { W.state.seed = (W.state.seed || 1) + 1; } },
    ],
    draw(v, [pa, pt], W) {
      const N = v.N, r = NB.rng(W.state.seed || 1), q = Math.SQRT1_2;
      const ar = new Float64Array(N), ai = new Float64Array(N);
      for (let n = 0; n < N; n++) {
        if (v.pat === "rand") { ar[n] = r() < 0.5 ? q : -q; ai[n] = r() < 0.5 ? q : -q; }
        else if (v.pat === "eq") { ar[n] = q; ai[n] = q; }
        else if (v.pat === "one") { if (n === 2) { ar[n] = q; ai[n] = q; } }
        else if (v.pat === "two") { if (n === 1) { ar[n] = 1; } if (n === 3) { ai[n] = -1; } }
      }
      pa.view(-0.5, N - 0.5, -1.1, 1.1);
      pa.axes({ xlabel: "sottoportante n", ny: 2, xticks: Array.from({ length: N }, (_, i) => i) });
      pa.stem(Array.from(ar.keys()).map((n) => n - 0.12), Array.from(ar), { color: "c1" });
      pa.stem(Array.from(ai.keys()).map((n) => n + 0.12), Array.from(ai), { color: "c2" });
      // segnale continuo s(t) = 1/sqrt(N) sum a_n e^{i 2pi n t/T}
      const sN = 1 / Math.sqrt(N);
      const sc = (t) => { let re = 0, im = 0; for (let n = 0; n < N; n++) { const a = 2 * Math.PI * n * t; re += ar[n] * Math.cos(a) - ai[n] * Math.sin(a); im += ar[n] * Math.sin(a) + ai[n] * Math.cos(a); } return [re * sN, im * sN]; };
      let peak = 0, avg = 0; const M = 800;
      for (let i = 0; i < M; i++) { const [a, b] = sc(i / M); const p = a * a + b * b; peak = Math.max(peak, p); avg += p / M; }
      const lim = Math.max(1.2, Math.sqrt(peak) * 1.1);
      pt.view(0, 1, -lim, lim);
      pt.axes({ xlabel: "t / T_sym", ny: 4 });
      pt.fn((t) => sc(t)[0], { color: "c1", width: 2 });
      pt.fn((t) => sc(t)[1], { color: "c2", width: 2 });
      if (v.env) pt.fn((t) => Math.hypot(...sc(t)), { color: "c4", width: 1.6, dash: [5, 3] });
      const [xr, xi] = dft(ar, ai, true);
      const ks = Array.from({ length: N }, (_, k) => k / N);
      pt.dots(ks, Array.from(xr), { color: "c1", r: 4.5 });
      pt.dots(ks, Array.from(xi), { color: "c2", r: 4.5, hollow: true });
      let err = 0; for (let k = 0; k < N; k++) { const [a, b] = sc(k / N); err = Math.max(err, Math.hypot(a - xr[k], b - xi[k])); }
      W.out(`Differenza massima tra formula e campioni della IFFT: ${err < 1e-12 ? "0 (a meno degli arrotondamenti)" : fmt(err)}. Potenza media ${fix(avg, 2)}, potenza di picco ${fix(peak, 2)} &nbsp;→&nbsp; <b>PAPR = ${fix(NB.db(peak / avg), 1)} dB</b>${v.pat === "eq" ? ` (il massimo teorico per $N$ sottoportanti è $10\\log_{10}N = ${fix(NB.db(N), 1)}$ dB)` : ""}.`);
    },
  });

  /* ------------------------------------------------------------------ */
  /* Prefisso ciclico                                                   */
  /* ------------------------------------------------------------------ */
  NB.widget("#w-cp", {
    plots: [
      { height: 230, x: [0, 60], y: [-1.6, 1.6], title: "tempo: Re{s} trasmesso e Re{y} ricevuto" },
      { height: 280, x: [-1.6, 1.6], y: [-1.6, 1.6], equal: true, title: "dopo FFT e divisione per H (senza rumore)" },
    ],
    legend: [["c1", "trasmesso"], ["c2", "ricevuto"], ["c4", "prefisso ciclico"], ["c6", "campioni con eco del simbolo precedente"], ["c3", "finestra FFT"]],
    controls: [
      { key: "N", label: "Sottoportanti $N$", type: "select", options: [["8", "8"], ["16", "16"], ["32", "32"]], value: "16" },
      { key: "cp", label: "Lunghezza del CP (campioni)", min: 0, max: 8, step: 1, value: 3 },
      { key: "ch", label: "Canale", type: "select", options: TAP_OPTS.slice(1), value: "c" },
    ],
    draw(v, [pt, pc], W) {
      const taps = TAPS[v.ch], L = taps.length;
      const S = simLink({ N: v.N, cp: v.cp, taps, snr: Infinity, nSym: 6, M: 4, seed: 11 });
      const show = 3, Ls = S.Ls, x0 = Ls, x1 = Ls * (show + 1); // mostra i simboli 1..3
      const ys = [];
      for (let t = x0; t < x1; t++) ys.push(Math.abs(S.yRe[t]));
      const lim = Math.max(1, ...ys) * 1.15;
      pt.view(x0 - 0.5, x1 - 0.5, -lim, lim);
      pt.axes({ xlabel: "campione k", ny: 4 });
      for (let m = 1; m <= show; m++) {
        const st = m * Ls;
        if (v.cp > 0) pt.band(st - 0.5, st + v.cp - 0.5, { color: "c4", alpha: 0.18 });
        if (L > 1) pt.band(st - 0.5, st + L - 1 - 0.5, { color: "c6", alpha: 0.16 });
        pt.rect(st + v.cp - 0.5, lim * 0.82, st + v.cp + v.N - 0.5, lim * 0.95, { color: "c3", fillAlpha: 0.25, width: 1 });
        pt.vline(st - 0.5, { color: "ink3", dash: [2, 3] });
      }
      const xs = [], a = [], b = [];
      for (let t = x0; t < x1; t++) { xs.push(t); a.push(S.sRe[t]); b.push(S.yRe[t]); }
      pt.path(xs, a, { color: "c1", width: 1.4, step: true });
      pt.path(xs, b, { color: "c2", width: 1.8 });
      pt.dots(xs, b, { color: "c2", r: 2 });

      pc.axes({ xlabel: "I", ylabel: "Q", nx: 4, ny: 4 });
      S.pts.forEach((p) => pc.circle(p[0], p[1], 0.07, { color: "ink3", width: 1 }));
      let mse = 0, cnt = 0;
      for (let m = 1; m < 6; m++) {
        const [Yr, Yi] = S.Y[m], xr = [], xi = [];
        for (let n = 0; n < v.N; n++) {
          const d = S.Hr[n] ** 2 + S.Hi[n] ** 2;
          const er = (Yr[n] * S.Hr[n] + Yi[n] * S.Hi[n]) / d, ei = (Yi[n] * S.Hr[n] - Yr[n] * S.Hi[n]) / d;
          xr.push(er); xi.push(ei);
          const t = S.pts[S.idx[m][n]];
          mse += (er - t[0]) ** 2 + (ei - t[1]) ** 2; cnt++;
        }
        pc.dots(xr, xi, { color: "c2", r: 3.2, alpha: 0.85 });
      }
      mse /= cnt;
      const ok = v.cp >= L - 1;
      W.out(`Canale lungo $L = ${L}$ campioni: l'eco più lontana arriva dopo $L-1 = ${L - 1}$ campioni. CP = ${v.cp}. ${ok ? '<span class="good">CP ≥ L−1: la finestra FFT contiene solo campioni "puliti" e la convoluzione è circolare. Ogni sottoportante esce esattamente come $a_n H_n$.</span>' : '<span class="bad">CP troppo corto: ' + (L - 1 - v.cp) + " campioni per simbolo sono contaminati dentro la finestra. Nascono ISI e interferenza tra sottoportanti.</span>"} Errore quadratico medio sui simboli: ${mse < 1e-20 ? "0" : fix(NB.db(mse), 1) + " dB"}.`);
    },
  });

  /* ------------------------------------------------------------------ */
  /* Simulatore di collegamento                                         */
  /* ------------------------------------------------------------------ */
  NB.widget("#w-link", {
    row: true,
    plots: [
      { height: 300, x: [-1.8, 1.8], y: [-1.8, 1.8], equal: true, title: "simboli ricevuti", margin: { l: 36, r: 10, t: 12, b: 30 } },
      { height: 300, x: [-0.5, 15.5], y: [0, 2], title: "|H_n| per sottoportante", margin: { l: 36, r: 10, t: 12, b: 30 } },
    ],
    controls: [
      { key: "N", label: "Sottoportanti $N$", type: "select", options: [["16", "16"], ["64", "64"]], value: "16" },
      { key: "ch", label: "Canale", type: "select", options: TAP_OPTS, value: "ex4" },
      { key: "cp", label: "Lunghezza del CP (campioni)", min: 0, max: 16, step: 1, value: 4 },
      { key: "snr", label: "SNR per campione", min: 0, max: 40, step: 1, value: 14, unit: "dB" },
      { key: "M", label: "Modulazione", type: "select", options: [["4", "QPSK"], ["16", "16-QAM"]], value: "4" },
      { key: "eq", label: "Equalizzatore one-tap (dividi per $H_n$)", type: "check", value: true },
      { type: "button", label: "Nuovo rumore", onClick: (W) => { W.state.seed = (W.state.seed || 3) + 1; } },
    ],
    draw(v, [pc, ph], W) {
      const taps = TAPS[v.ch], N = v.N;
      const S = simLink({ N, cp: v.cp, taps, snr: v.snr, nSym: N === 16 ? 40 : 10, M: v.M, seed: W.state.seed || 3 });
      const Habs = Array.from({ length: N }, (_, n) => Math.hypot(S.Hr[n], S.Hi[n]));
      const weak = (n) => Habs[n] < 0.6;
      pc.axes({ xlabel: "I", ylabel: "Q", nx: 4, ny: 4 });
      S.pts.forEach((p) => pc.circle(p[0], p[1], 0.05, { color: "ink3", width: 1 }));
      let errs = 0, tot = 0;
      const gr = [[], []], gw = [[], []];
      for (let m = 1; m < S.Y.length; m++) {
        const [Yr, Yi] = S.Y[m];
        for (let n = 0; n < N; n++) {
          let x = Yr[n], y = Yi[n];
          if (v.eq) { const d = S.Hr[n] ** 2 + S.Hi[n] ** 2; const er = (x * S.Hr[n] + y * S.Hi[n]) / d, ei = (y * S.Hr[n] - x * S.Hi[n]) / d; x = er; y = ei; }
          if (nearest(S.pts, x, y) !== S.idx[m][n]) errs++;
          tot++;
          (weak(n) ? gw : gr)[0].push(x); (weak(n) ? gw : gr)[1].push(y);
        }
      }
      pc.dots(gr[0], gr[1], { color: "c1", r: 2.2, alpha: 0.7 });
      pc.dots(gw[0], gw[1], { color: "c6", r: 2.4, alpha: 0.85 });
      const hm = Math.max(1.2, ...Habs) * 1.15;
      ph.view(-0.5, N - 0.5, 0, hm);
      ph.axes({ xlabel: "sottoportante n", ny: 4, xticks: N === 16 ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 8, 16, 24, 32, 40, 48, 56] });
      ph.hline(0.6, { color: "c6", dash: [4, 4] });
      for (let n = 0; n < N; n++) ph.stem([n], [Habs[n]], { color: weak(n) ? "c6" : "c1", r: N === 16 ? 3.5 : 2 });
      const L = taps.length;
      W.out(`Simboli sbagliati: <b>${errs} su ${tot}</b> (SER ≈ ${fmt(errs / tot, 2)}). ${v.cp < L - 1 ? '<span class="bad">CP più corto del canale (L−1 = ' + (L - 1) + "): ISI e ICI si sommano al rumore.</span> " : ""}${v.eq ? "In rosso le sottoportanti con $|H_n|&lt;0{,}6$: dopo la divisione il loro rumore è amplificato di $1/|H_n|$." : "Senza equalizzatore ogni sottoportante è ruotata e scalata da $H_n$: la costellazione è irriconoscibile (salvo il canale piatto)."}`);
    },
  });

  /* ------------------------------------------------------------------ */
  /* Spostamento temporale e fase                                       */
  /* ------------------------------------------------------------------ */
  NB.widget("#w-shift", {
    row: true,
    plots: [
      { height: 270, x: [-0.5, 15.5], y: [-Math.PI * 1.1, Math.PI * 1.1], title: "fase aggiunta su ogni sottoportante", margin: { l: 40, r: 10, t: 12, b: 30 } },
      { height: 270, x: [-1.3, 1.3], y: [-1.3, 1.3], equal: true, title: "costellazione ricevuta", margin: { l: 36, r: 10, t: 12, b: 30 } },
    ],
    controls: [
      { key: "e", label: "Errore di tempo $e$ (campioni)", min: -3, max: 3, step: 0.25, value: 0.5 },
      { key: "th", label: "Errore di fase $\\theta$", min: -180, max: 180, step: 5, value: 0, fmt: (v) => v + "°" },
    ],
    draw(v, [pp, pc], W) {
      const N = 16, th = (v.th * Math.PI) / 180;
      const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      pp.axes({ xlabel: "sottoportante n", ny: 4, yticks: [-Math.PI, -Math.PI / 2, 0, Math.PI / 2, Math.PI], yfmt: (y) => ({ [-Math.PI]: "−π", [-Math.PI / 2]: "−π/2", 0: "0", [Math.PI / 2]: "π/2", [Math.PI]: "π" })[y] || fix(y, 1), xticks: [0, 2, 4, 6, 8, 10, 12, 14] });
      pp.fn((n) => (-2 * Math.PI * n * v.e) / N + th, { color: "ink3", dash: [4, 4], width: 1 });
      const ph = Array.from({ length: N }, (_, n) => wrap((-2 * Math.PI * n * v.e) / N + th));
      ph.forEach((p, n) => pp.stem([n], [p], { color: n % 2 ? "c2" : "c1", r: 3.5 }));
      pc.axes({ xlabel: "I", ylabel: "Q", nx: 4, ny: 4 });
      pc.circle(0, 0, 1, { color: "rule", width: 1 });
      const q = Math.SQRT1_2;
      pc.dots([q], [q], { color: "ink3", r: 7, hollow: true });
      ph.forEach((p, n) => {
        const x = Math.cos(Math.PI / 4 + p), y = Math.sin(Math.PI / 4 + p);
        pc.dots([x], [y], { color: n % 2 ? "c2" : "c1", r: 4 });
        if (n % 3 === 0) pc.text(x * 1.13, y * 1.13, String(n), { align: "center", size: 10, color: "ink3" });
      });
      W.out(`Rotazione della sottoportante $n$: $-2\\pi n e/N + \\theta$. Con $e = ${fmt(v.e)}$ la sottoportante 15 ruota di ${fix((-360 * 15 * v.e) / N + v.th, 0)}°. Il cerchio vuoto è il simbolo trasmesso $(1+j)/\\sqrt2$. Entrambi gli effetti sono un fattore complesso per sottoportante: la stima di canale li assorbe e l'equalizzatore one-tap li corregge.`);
    },
  });

  /* ------------------------------------------------------------------ */
  /* Offset di frequenza                                                */
  /* ------------------------------------------------------------------ */
  NB.widget("#w-cfo", {
    row: true,
    plots: [
      { height: 270, x: [-0.5, 15.5], y: [0, 1.1], title: "|S_f(n)|: una sottoportante accesa (n = 4)", margin: { l: 40, r: 10, t: 12, b: 30 } },
      { height: 270, x: [-1.6, 1.6], y: [-1.6, 1.6], equal: true, title: "tutte accese: simboli ricevuti", margin: { l: 36, r: 10, t: 12, b: 30 } },
    ],
    controls: [
      { key: "eps", label: "Offset $\\Delta fT = m + \\mu$ (in sottoportanti)", min: -2, max: 2, step: 0.05, value: 0.2, fmt: (v) => fix(v, 2) },
    ],
    draw(v, [ps, pc], W) {
      const N = 16;
      const applyCfo = (xr, xi) => { const r = new Float64Array(N), i = new Float64Array(N); for (let k = 0; k < N; k++) { const a = (2 * Math.PI * v.eps * k) / N, c = Math.cos(a), s = Math.sin(a); r[k] = xr[k] * c - xi[k] * s; i[k] = xr[k] * s + xi[k] * c; } return [r, i]; };
      // una sola sottoportante
      const ar = new Float64Array(N), ai = new Float64Array(N); ar[4] = 1;
      let [xr, xi] = dft(ar, ai, true); [xr, xi] = applyCfo(xr, xi);
      const [Sr, Si] = dft(xr, xi, false);
      ps.axes({ xlabel: "sottoportante n", ny: 3, xticks: [0, 2, 4, 6, 8, 10, 12, 14] });
      for (let n = 0; n < N; n++) { const mag = Math.hypot(Sr[n], Si[n]); ps.stem([n], [mag], { color: n === 4 ? "c1" : "c6", r: 3.5 }); }
      const m = Math.round(v.eps), mu = v.eps - m;
      // tutte le sottoportanti
      const r = NB.rng(5), q = Math.SQRT1_2;
      pc.axes({ xlabel: "I", ylabel: "Q", nx: 4, ny: 4 });
      [[q, q], [-q, q], [-q, -q], [q, -q]].forEach((p) => pc.circle(p[0], p[1], 0.06, { color: "ink3", width: 1 }));
      let wrong = 0, tot = 0;
      const ox = [], oy = [];
      for (let s = 0; s < 12; s++) {
        const br = new Float64Array(N), bi = new Float64Array(N);
        for (let n = 0; n < N; n++) { br[n] = r() < 0.5 ? q : -q; bi[n] = r() < 0.5 ? q : -q; }
        let [tr, ti] = dft(br, bi, true); [tr, ti] = applyCfo(tr, ti);
        const [Yr, Yi] = dft(tr, ti, false);
        for (let n = 0; n < N; n++) {
          ox.push(Yr[n]); oy.push(Yi[n]);
          const dr = Yr[n] >= 0 ? q : -q, di = Yi[n] >= 0 ? q : -q;
          if (dr !== br[n] || di !== bi[n]) wrong++;
          tot++;
        }
      }
      pc.dots(ox, oy, { color: "c2", r: 2.6, alpha: 0.75 });
      W.out(`Parte intera $m = ${m}$, parte frazionaria $\\mu = ${fix(mu, 2)}$. ${Math.abs(mu) < 1e-9 ? (m === 0 ? '<span class="good">Nessun offset.</span>' : 'Offset intero: la riga si è spostata pulita sulla sottoportante ' + (((4 + m) % N + N) % N) + ". I punti ricevuti sono puliti, ma ogni simbolo sta sulla sottoportante sbagliata: " + wrong + " decisioni errate su " + tot + ".") : '<span class="bad">Offset frazionario: l\'energia si sparge su tutte le sottoportanti (ICI) e la costellazione ruota e si allarga.</span> Decisioni errate: ' + wrong + " su " + tot + "."}`);
    },
  });

  /* ------------------------------------------------------------------ */
  /* Calcolatore parametri OFDM                                          */
  /* ------------------------------------------------------------------ */
  const RATE_PRE = {
    wifi: { B: 20, N: 64, Nd: 48, G: 16, b: 6, r: 0.75 },
    ex41: { B: 6, N: 16, Nd: 16, G: 4, b: 3, r: 1 },
    ex42: { B: 20, N: 64, Nd: 64, G: 16, b: 2, r: 1 },
  };
  NB.widget("#w-rate", {
    plots: [{ height: 110, x: [0, 5], y: [0, 1], margin: { l: 16, r: 16, t: 10, b: 32 } }],
    controls: [
      { key: "pre", label: "Preset", type: "select", options: [["wifi", "IEEE 802.11 (64-QAM, 3/4)"], ["ex41", "Esercizio 4.1 (6 MHz, 8-PSK)"], ["ex42", "Esercizio 4.2 (WLAN 32 Mbit/s)"], ["free", "libero"]], value: "wifi" },
      { key: "B", label: "Banda $B = 1/T_s$", min: 1, max: 40, step: 1, value: 20, unit: "MHz" },
      { key: "N", label: "Dimensione FFT $N$", type: "select", options: [["16", "16"], ["32", "32"], ["64", "64"], ["128", "128"], ["256", "256"]], value: "64" },
      { key: "Nd", label: "Sottoportanti dati $N_{data}$", min: 1, max: 256, step: 1, value: 48 },
      { key: "G", label: "CP $G$ (campioni)", min: 0, max: 64, step: 1, value: 16 },
      { key: "b", label: "Modulazione", type: "select", options: [["1", "BPSK (1 bit)"], ["2", "QPSK (2 bit)"], ["3", "8-PSK (3 bit)"], ["4", "16-QAM (4 bit)"], ["6", "64-QAM (6 bit)"]], value: "6" },
      { key: "r", label: "Tasso del codice $r$", type: "select", options: [["0.5", "1/2"], ["0.6666666666666666", "2/3"], ["0.75", "3/4"], ["1", "1 (non codificato)"]], value: "0.75" },
    ],
    draw(v, [p], W) {
      if (v.pre !== W.state.pre) {
        W.state.pre = v.pre;
        const P = RATE_PRE[v.pre];
        if (P) { Object.entries(P).forEach(([k, x]) => { W.set(k, k === "r" && x === 1 ? 1 : x); v[k] = x; }); }
      }
      const Nd = Math.min(v.Nd, v.N);
      const Ts = 1 / (v.B * 1e6), Tu = v.N * Ts, Tg = v.G * Ts, Tt = Tu + Tg;
      const R = (Nd * v.b * v.r) / Tt;
      const us = Tt * 1e6;
      p.view(0, us * 1.05, 0, 1);
      p.axes({ xlabel: "t [µs]", yticks: [], noYLabels: true });
      p.rect(0, 0.2, Tg * 1e6, 0.8, { color: "c4", fillAlpha: 0.35 });
      p.rect(Tg * 1e6, 0.2, us, 0.8, { color: "c1", fillAlpha: 0.25 });
      if (v.G > 0) p.text((Tg * 1e6) / 2, 0.5, "CP", { align: "center", size: 11, color: "ink" });
      p.text(Tg * 1e6 + (Tu * 1e6) / 2, 0.5, "parte utile N·T_s = 1/Δf", { align: "center", size: 11, color: "ink" });
      W.out(`<div class="kv">
        <div><span>$T_s = 1/B$</span><b>${si(Ts, "s")}</b></div>
        <div><span>$\\Delta f = B/N$</span><b>${si(v.B * 1e6 / v.N, "Hz", 4)}</b></div>
        <div><span>parte utile $NT_s$</span><b>${si(Tu, "s")}</b></div>
        <div><span>CP $= \\tau_{max}$ tollerato</span><b>${si(Tg, "s")}</b></div>
        <div><span>simbolo totale</span><b>${si(Tt, "s")}</b></div>
        <div><span>efficienza del CP $N/(N+G)$</span><b>${fix((100 * v.N) / (v.N + v.G), 1)} %</b></div>
        <div><span>data rate $R$</span><b>${si(R, "bit/s")}</b></div>
      </div>${v.Nd > v.N ? '<p class="small bad" style="margin:.3rem 0 0">$N_{data}$ non può superare $N$: uso ' + v.N + ".</p>" : ""}`);
    },
  });
})();
