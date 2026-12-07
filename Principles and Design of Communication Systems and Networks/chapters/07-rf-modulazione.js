/* Capitolo 07: modulazione vista dall'RF — widget */
(function () {
  const { fmt, fix, si, db, undb } = NB;
  const TAU = 2 * Math.PI;
  const deg = (r) => (r * 180) / Math.PI;
  const rad = (d) => (d * Math.PI) / 180;

  /* ---------------- helper locali ---------------- */
  // impulso a coseno rialzato (Ts = 1)
  function rcTime(t, a) {
    const d = 1 - 4 * a * a * t * t;
    if (a > 0 && Math.abs(d) < 1e-8) return (Math.PI / 4) * NB.sinc(1 / (2 * a));
    return (NB.sinc(t) * Math.cos(Math.PI * a * t)) / d;
  }
  // spettro coseno rialzato normalizzato a 1 (Ts = 1)
  function rcFreq(f, a) {
    const x = Math.abs(f), f1 = (1 - a) / 2, f2 = (1 + a) / 2;
    if (x <= f1) return 1;
    if (x > f2) return 0;
    return 0.5 * (1 + Math.cos((Math.PI / a) * (x - f1)));
  }
  // kernel gaussiano campionato, sp campioni per bit, area 1
  function gaussKernel(BT, sp) {
    const sigma = Math.sqrt(Math.LN2) / (TAU * BT); // in bit
    const L = Math.ceil(4 * sigma) + 1;
    const k = [];
    let s = 0;
    for (let i = -L * sp; i <= L * sp; i++) {
      const t = i / sp;
      const v = BT * Math.sqrt(TAU / Math.LN2) * Math.exp((-2 / Math.LN2) * Math.pow(Math.PI * BT * t, 2));
      k.push(v); s += v;
    }
    return k.map((v) => v / s);
  }
  // frequenza istantanea normalizzata (±1) di MSK (BT = Infinity) o GMSK
  function freqSignal(bits, BT, sp) {
    const nrz = [];
    bits.forEach((b) => { for (let i = 0; i < sp; i++) nrz.push(b); });
    if (!isFinite(BT)) return nrz;
    const k = gaussKernel(BT, sp), h = (k.length - 1) / 2, out = new Array(nrz.length).fill(0);
    for (let n = 0; n < nrz.length; n++) {
      let s = 0;
      for (let j = 0; j < k.length; j++) {
        let idx = n - j + h;
        idx = idx < 0 ? 0 : idx >= nrz.length ? nrz.length - 1 : idx; // estende i bordi
        s += k[j] * nrz[idx];
      }
      out[n] = s;
    }
    return out;
  }
  // fase: indice 0,5 -> ±pi/2 per bit
  function phaseOf(fr, sp) {
    const ph = new Array(fr.length);
    let acc = 0;
    for (let i = 0; i < fr.length; i++) { acc += (fr[i] * Math.PI) / 2 / sp; ph[i] = acc; }
    return ph;
  }
  // densità spettrale con metodo di Welch (finestra di Hann), fs = sp per bit
  function welch(re, im, nfft, sp) {
    const nseg = Math.floor(re.length / nfft);
    const acc = new Float64Array(nfft);
    const w = Array.from({ length: nfft }, (_, i) => 0.5 - 0.5 * Math.cos((TAU * i) / nfft));
    for (let s = 0; s < nseg; s++) {
      const r = new Array(nfft), m = new Array(nfft);
      for (let i = 0; i < nfft; i++) { r[i] = re[s * nfft + i] * w[i]; m[i] = im[s * nfft + i] * w[i]; }
      NB.fft(r, m);
      for (let i = 0; i < nfft; i++) acc[i] += r[i] * r[i] + m[i] * m[i];
    }
    const f = [], p = [];
    let mx = 0;
    for (let i = 0; i < nfft; i++) mx = Math.max(mx, acc[i]);
    for (let k = 0; k < nfft; k++) {
      const i = (k + nfft / 2) % nfft;
      f.push(((k - nfft / 2) * sp) / nfft);
      p.push(10 * Math.log10(acc[i] / mx + 1e-14));
    }
    return { f, p };
  }
  const psdCache = {};
  function gmskPSD(BT) {
    const key = isFinite(BT) ? BT.toFixed(2) : "msk";
    if (psdCache[key]) return psdCache[key];
    const rnd = NB.rng(99), sp = 8, nb = 8192;
    const bits = Array.from({ length: nb }, () => (rnd() > 0.5 ? 1 : -1));
    const ph = phaseOf(freqSignal(bits, BT, sp), sp);
    const re = ph.map(Math.cos), im = ph.map(Math.sin);
    return (psdCache[key] = welch(re, im, 1024, sp));
  }
  function interp(xs, ys, x) {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
    let lo = 0, hi = xs.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
    const t = (x - xs[lo]) / (xs[hi] - xs[lo]);
    return ys[lo] + t * (ys[hi] - ys[lo]);
  }
  function unitCircle(p, r = 1) { p.circle(0, 0, r, { color: "ink3", width: 1, dash: [3, 4] }); }

  /* ---------------- banda a x dB ---------------- */
  const spectra = {
    rect: { name: "impulsi rettangolari", S: (f) => Math.pow(NB.sinc(f), 2), tot: 60 },
    msk: {
      name: "MSK",
      S: (f) => {
        let x = f; if (Math.abs(1 - 16 * x * x) < 1e-6) x += 1e-4;
        return Math.pow(Math.cos(TAU * x) / (1 - 16 * x * x), 2);
      }, tot: 60,
    },
    rrc: { name: "coseno rialzato α = 0,35", S: (f) => rcFreq(f, 0.35), tot: 1 },
    gmsk: { name: "GMSK BT = 0,3", S: null, tot: 4 },
  };
  NB.widget("#w-bw", {
    plots: [{ height: 270, x: [-4, 4], y: [-110, 5] }],
    controls: [
      { key: "sig", label: "Segnale", type: "select", options: [["rect", "impulsi rettangolari (PSK non filtrata)"], ["msk", "MSK"], ["gmsk", "GMSK, BT = 0,3"], ["rrc", "coseno rialzato, α = 0,35"]], value: "rect" },
      { key: "L", label: "Livello di misura", min: 1, max: 100, step: 1, value: 20, fmt: (v) => v + " dB" },
    ],
    draw(v, [p], W) {
      const sp = spectra[v.sig];
      let Sdb;
      if (v.sig === "gmsk") { const g = gmskPSD(0.3); Sdb = (f) => interp(g.f, g.p, f); }
      else Sdb = (f) => 10 * Math.log10(sp.S(f) + 1e-13);
      p.axes({ xlabel: "(f − f_c)·T_s", ylabel: "dB rispetto al picco", yticks: [-100, -80, -60, -40, -20, 0] });
      p.fn(Sdb, { color: "c1", width: 1.8, samples: 1600 });
      p.hline(-v.L, { color: "c4", dash: [6, 4], width: 1.4 });
      // banda: frequenza più esterna con S >= -L
      let fL = 0;
      for (let f = 3.999; f >= 0; f -= 0.0005) if (Sdb(f) >= -v.L) { fL = f; break; }
      const sat = fL > 3.99;
      p.band(-fL, fL, { color: "c4", alpha: 0.1 });
      p.vline(-fL, { color: "c4", dash: [], width: 1.4 });
      p.vline(fL, { color: "c4", dash: [], width: 1.4 });
      p.text(0, -v.L + 4, "BW" + v.L + " = " + (sat ? "> 8" : fix(2 * fL, 2)) + " / T_s", { align: "center", color: "c4", size: 12, bold: true, bg: true });
      // potenza contenuta
      let inside = 0, total = 0;
      if (v.sig === "gmsk") {
        const g = gmskPSD(0.3);
        g.f.forEach((f, i) => { const s = Math.pow(10, g.p[i] / 10); total += s; if (Math.abs(f) <= fL) inside += s; });
      } else {
        const X = sp.tot, h = X > 10 ? 0.004 : 0.0005;
        for (let f = -X; f <= X; f += h) { const s = sp.S(f); total += s; if (Math.abs(f) <= fL) inside += s; }
      }
      W.out(`<div class="kv"><div><span>Segnale</span><b>${sp.name}</b></div><div><span>Banda a ${v.L} dB</span><b>${sat ? "oltre 8/T_s (fuori grafico)" : fix(2 * fL, 3) + " / T_s"}</b></div><div><span>Potenza contenuta</span><b>${fix((100 * inside) / total, 2)} %</b></div></div>
      <p class="small" style="margin:.35rem 0 0">Esempio: con $T_s = 1/270{,}8$ kHz (GSM) una banda di $1/T_s$ vale 270,8 kHz. Lo spettro GMSK è stimato numericamente (FFT), quindi sotto circa −90 dB vedi il limite della stima.</p>`);
    },
  });

  /* ---------------- crest factor ---------------- */
  NB.widget("#w-crest", {
    plots: [{ height: 230, x: [0, 2], y: [-1.2, 1.2] }],
    controls: [
      { key: "w", label: "Forma d'onda", type: "select", options: [["dc", "continua"], ["sin", "sinusoide"], ["full", "sinusoide raddrizzata (doppia semionda)"], ["half", "sinusoide raddrizzata (singola semionda)"], ["tri", "triangolare"], ["sq", "quadra"], ["ofdm", "OFDM (somma di N sinusoidi)"]], value: "sin" },
      { key: "N", label: "Sottoportanti OFDM $N$", min: 2, max: 256, step: 1, value: 16 },
      { type: "button", label: "Nuovi dati OFDM", onClick: (W) => { W.state.seed = (W.state.seed || 1) + 1; } },
    ],
    init(W) { W.state.seed = 1; },
    draw(v, [p], W) {
      const n = 2400, xs = [], ys = [];
      let ofdm = null;
      if (v.w === "ofdm") {
        const r = NB.rng(W.state.seed * 7919 + v.N);
        ofdm = Array.from({ length: v.N }, (_, k) => ({ f: k - Math.floor(v.N / 2) + (k >= Math.floor(v.N / 2) ? 1 : 0), ph: (Math.floor(r() * 4) * Math.PI) / 2 + Math.PI / 4 }));
      }
      for (let i = 0; i < n; i++) {
        const t = (2 * i) / (n - 1), s = Math.sin(TAU * t);
        let y;
        switch (v.w) {
          case "dc": y = 1; break;
          case "sin": y = s; break;
          case "full": y = Math.abs(s); break;
          case "half": y = Math.max(0, s); break;
          case "tri": { const u = ((t % 1) + 1) % 1; y = u < 0.25 ? 4 * u : u < 0.75 ? 2 - 4 * u : 4 * u - 4; break; }
          case "sq": y = s >= 0 ? 1 : -1; break;
          default: { // un simbolo OFDM per periodo (t in [0,1) poi si ripete)
            const u = t % 1; y = 0;
            ofdm.forEach((c) => (y += Math.cos(TAU * c.f * u + c.ph)));
          }
        }
        xs.push(t); ys.push(y);
      }
      let pk = 0, ms = 0, ma = 0;
      ys.forEach((y) => { pk = Math.max(pk, Math.abs(y)); ms += y * y; ma += Math.abs(y); });
      ms /= n; ma /= n;
      const rms = Math.sqrt(ms);
      const sc = v.w === "ofdm" ? 1 / pk : 1; // normalizza a picco 1 per il grafico
      p.axes({ xlabel: v.w === "ofdm" ? "t [simboli OFDM]" : "t [periodi]", ny: 4 });
      p.path(xs, ys.map((y) => y * sc), { color: "c1", width: 1.6 });
      [[pk, "c6", "picco"], [rms, "c3", "rms"], [ma, "c4", "media |x|"]].forEach(([val, c, lab]) => {
        p.hline(val * sc, { color: c, dash: [6, 4], width: 1.4 });
        p.text(2, val * sc, lab, { align: "right", base: "bottom", color: c, size: 11, dy: -2, bg: true });
      });
      const C = pk / rms;
      W.out(`<div class="kv"><div><span>Picco</span><b>${fix(pk, 3)}</b></div><div><span>RMS</span><b>${fix(rms, 3)}</b></div><div><span>Media del modulo</span><b>${fix(ma, 3)}</b></div><div><span>Crest factor</span><b>${fix(C, 3)} = ${fix(20 * Math.log10(C), 2)} dB</b></div></div>${v.w === "ofdm" ? `<p class="small" style="margin:.35rem 0 0">Con $N=${v.N}$ sinusoidi di ampiezza 1 il picco massimo possibile è $N$ e l'rms è $\\sqrt{N/2}=${fix(Math.sqrt(v.N / 2), 2)}$: crest factor massimo $\\sqrt{2N}$ = ${fix(10 * Math.log10(2 * v.N), 1)} dB. Con dati casuali di solito si sta molto sotto. Il grafico è normalizzato al picco.</p>` : ""}`);
    },
  });

  /* ---------------- AM / FM / PM ---------------- */
  NB.widget("#w-amfmpm", {
    plots: [{ height: 240, x: [0, 2], y: [-2.1, 2.1] }],
    legend: [["ink3", "messaggio m(t)"], ["c1", "segnale modulato v(t)"]],
    controls: [
      { key: "mode", label: "Modulazione", type: "select", options: [["am", "AM: varia A(t)"], ["fm", "FM: varia ω(t)"], ["pm", "PM: varia φ(t)"]], value: "fm" },
      { key: "m", label: "Indice di modulazione", min: 0, max: 1, step: 0.05, value: 0.6 },
    ],
    draw(v, [p], W) {
      const fc = 10, msg = (t) => Math.sin(Math.PI * t);
      p.axes({ xlabel: "t", ny: 4 });
      p.fn(msg, { color: "ink3", width: 1.4, dash: [5, 4] });
      let f;
      if (v.mode === "am") f = (t) => (1 + v.m * msg(t)) * Math.cos(TAU * fc * t);
      else if (v.mode === "fm") f = (t) => Math.cos(TAU * fc * t - 6 * v.m * (Math.cos(Math.PI * t) - 1) * 1.0);
      else f = (t) => Math.cos(TAU * fc * t + Math.PI * v.m * msg(t));
      p.fn(f, { color: "c1", width: 1.5, samples: 2400 });
      if (v.mode === "am") { p.fn((t) => 1 + v.m * msg(t), { color: "c2", width: 1, alpha: 0.7 }); p.fn((t) => -(1 + v.m * msg(t)), { color: "c2", width: 1, alpha: 0.7 }); }
      const txt = {
        am: "L'inviluppo (magenta) ricalca il messaggio: $A(t) = 1 + m\\cdot m(t)$. Frequenza e fase costanti.",
        fm: "Frequenza istantanea $f_c + \\Delta f\\, m(t)$: oscillazioni più fitte dove il messaggio è positivo, più rade dove è negativo. Ampiezza costante.",
        pm: "Fase $\\varphi(t) = \\pi m\\cdot m(t)$: l'onda si sposta in avanti o indietro. La frequenza istantanea è la derivata della fase, quindi le oscillazioni si infittiscono dove il messaggio <em>cresce</em>.",
      };
      W.out(txt[v.mode]);
    },
  });

  /* ---------------- ENB ---------------- */
  NB.widget("#w-enb", {
    plots: [{ height: 250, x: [0, 3.5], y: [0, 1.12] }],
    controls: [
      { key: "type", label: "Filtro", type: "select", options: [["butter", "Butterworth di ordine n"], ["gauss", "gaussiano"], ["rect", "ideale (rettangolo)"]], value: "butter" },
      { key: "n", label: "Ordine $n$ (Butterworth)", min: 1, max: 8, step: 1, value: 1 },
    ],
    draw(v, [p], W) {
      let S, enb;
      if (v.type === "butter") { S = (f) => 1 / (1 + Math.pow(f, 2 * v.n)); const x = Math.PI / (2 * v.n); enb = x / Math.sin(x); }
      else if (v.type === "gauss") { S = (f) => Math.exp(-Math.LN2 * f * f); enb = 0.5 * Math.sqrt(Math.PI / Math.LN2); }
      else { S = (f) => (f <= 1 ? 1 : 0); enb = 1; }
      p.axes({ xlabel: "f / B_3dB", ylabel: "|H(f)|²", ny: 4 });
      p.fn(S, { color: "c1", width: 2.2, fillTo: 0, fillAlpha: 0.18, samples: 900 });
      p.rect(0, 0, enb, 1, { color: "c2", width: 1.6, dash: [6, 4] });
      p.hline(0.5, { color: "ink3" });
      p.vline(1, { color: "ink3" });
      p.text(1, 0.5, " −3 dB", { color: "ink3", size: 11, base: "bottom", dy: -2 });
      p.text(enb, 1.05, "ENB = " + fix(enb, 3) + " · B_3dB", { align: "center", color: "c2", size: 12, bold: true, bg: true });
      W.out(`Banda equivalente di rumore: <b>${fix(enb, 3)} · B<sub>3dB</sub></b> (${fix(10 * Math.log10(enb), 2)} dB di rumore in più rispetto a un filtro ideale con la stessa banda a 3 dB). ${v.type === "butter" && v.n === 1 ? "Un filtro RC del primo ordine raccoglie il 57 % di rumore in più del previsto: le sue code scendono piano." : ""} Valori delle slide: Chebyshev 4° ordine 1,07; Bessel 8° ordine 1,46.`);
    },
  });

  /* ---------------- SNR <-> Eb/N0 ---------------- */
  NB.widget("#w-ebn0", {
    plots: [{ height: 200, x: [0.5, 3], y: [-10, 40] }],
    controls: [
      { key: "snr", label: "SNR misurato", min: -5, max: 30, step: 0.5, value: 10, unit: "dB" },
      { key: "fs", label: "Symbol rate $f_s$", type: "select", options: [["270.833", "270,833 ksimboli/s (GSM)"], ["1000", "1 Msimbolo/s (Bluetooth)"], ["3840", "3,84 Msimboli/s (UMTS)"], ["20000", "20 Msimboli/s"]], value: "270.833" },
      { key: "k", label: "Bit per simbolo $k$", min: 1, max: 8, step: 1, value: 1 },
      { key: "r", label: "$ENB/f_s$", min: 0.8, max: 3, step: 0.01, value: 1.1 },
    ],
    draw(v, [p], W) {
      const ebn0 = (r) => v.snr + 10 * Math.log10(r / v.k);
      const e = ebn0(v.r);
      p.view(0.5, 3, Math.min(-10, e - 15), Math.max(40, e + 10));
      p.axes({ xlabel: "ENB / f_s", ylabel: "dB", ny: 5 });
      p.hline(v.snr, { color: "c2", dash: [5, 4] });
      p.text(0.55, v.snr, "SNR", { color: "c2", base: "bottom", size: 11, dy: -2 });
      p.fn(ebn0, { color: "c1", width: 2.2 });
      p.dots([v.r], [e], { color: "c1", r: 5 });
      const fs = +v.fs * 1e3, enb = v.r * fs, Rb = v.k * fs;
      W.out(`<div class="kv"><div><span>ENB</span><b>${si(enb, "Hz")}</b></div><div><span>Bit rate $R_b = k f_s$</span><b>${si(Rb, "bit/s")}</b></div><div><span>$E_b/N_0$</span><b>${fix(e, 2)} dB</b></div></div><p class="small" style="margin:.35rem 0 0">$E_b/N_0 = SNR + 10\\log_{10}\\!\\left(\\frac{ENB}{k f_s}\\right) = ${fix(v.snr, 1)} ${10 * Math.log10(v.r / v.k) >= 0 ? "+" : "−"} ${fix(Math.abs(10 * Math.log10(v.r / v.k)), 2)}$ dB. Con $k=1$ e $ENB > f_s$ risulta $snr &lt; E_b/N_0$, come dice la slide. Con più bit per simbolo l'energia del simbolo si divide tra $k$ bit.</p>`);
    },
  });

  /* ---------------- PSK con rumore e offset ---------------- */
  NB.widget("#w-psk", {
    plots: [{ height: 340, x: [-1.8, 1.8], y: [-1.8, 1.8], equal: true }],
    controls: [
      { key: "M", label: "Modulazione", type: "select", options: [["2", "BPSK (M = 2)"], ["4", "QPSK (M = 4)"], ["8", "8-PSK (M = 8)"]], value: "8" },
      { key: "es", label: "$E_s/N_0$", min: 0, max: 30, step: 0.5, value: 18, unit: "dB" },
      { key: "df", label: "Errore di frequenza (rotazione per simbolo)", min: 0, max: 3, step: 0.05, value: 0, fmt: (v) => fix(v, 2) + "°" },
      { type: "button", label: "Nuovo rumore", onClick: (W) => { W.state.seed++; } },
    ],
    init(W) { W.state.seed = 3; },
    draw(v, [p], W) {
      const M = v.M, off = M === 4 ? Math.PI / 4 : 0, K = 500;
      p.view(-1.8, 1.8, -1.8, 1.8);
      const r = NB.rng(W.state.seed);
      const sig = Math.sqrt(1 / (2 * undb(v.es)));
      p.axes({ xlabel: "I", ylabel: "Q", nx: 4, ny: 4 });
      // regioni di decisione
      for (let n = 0; n < M; n++) {
        const a = off + (TAU * n) / M + Math.PI / M;
        p.path([0, 2.6 * Math.cos(a)], [0, 2.6 * Math.sin(a)], { color: "ink3", width: 1, dash: [4, 4] });
      }
      unitCircle(p);
      let err = 0;
      const xs = [], ys = [], ex = [], ey = [];
      for (let k = 0; k < K; k++) {
        const n = Math.floor(r() * M);
        const a = off + (TAU * n) / M + rad(v.df) * k;
        const x = Math.cos(a) + sig * r.n(), y = Math.sin(a) + sig * r.n();
        // decisione: settore più vicino
        let ang = Math.atan2(y, x) - off;
        const dec = ((Math.round((ang * M) / TAU) % M) + M) % M;
        if (dec !== n) { err++; ex.push(x); ey.push(y); } else { xs.push(x); ys.push(y); }
      }
      p.dots(xs, ys, { color: "c1", r: 2, alpha: 0.55 });
      p.dots(ex, ey, { color: "c6", r: 2.6, alpha: 0.9 });
      const ideal = Array.from({ length: M }, (_, n) => off + (TAU * n) / M);
      p.dots(ideal.map(Math.cos), ideal.map(Math.sin), { color: "ink", r: 5 });
      const g = Math.sqrt(2 * undb(v.es));
      const th = M === 2 ? NB.Q(g) : 2 * NB.Q(g * Math.sin(Math.PI / M));
      W.out(`<div class="kv"><div><span>Errori simulati</span><b>${err} su ${K} (${fix((100 * err) / K, 1)} %)</b></div><div><span>SER teorica senza offset</span><b>${fmt(th, 3)}</b></div><div><span>Rotazione dopo ${K} simboli</span><b>${fix((v.df * K) % 360, 0)}°</b></div></div><p class="small" style="margin:.35rem 0 0">Teoria (approssimazione per $M\\ge4$): $P_s \\approx 2Q\\big(\\sqrt{2E_s/N_0}\\,\\sin(\\pi/M)\\big)$. Più punti sul cerchio, più stretti i settori: a parità di $E_s/N_0$ l'8-PSK sbaglia molto più della QPSK. Con un errore di frequenza la nube ruota e prima o poi esce dal settore: serve la sincronizzazione di portante.</p>`);
    },
  });

  /* ---------------- QPSK vs DQPSK ---------------- */
  const qpskPh = { 0: 45, 1: 135, 2: 225, 3: 315 };
  const dqpskTr = { 0: 45, 1: 135, 2: -135, 3: -45 };
  NB.widget("#w-dqpsk", {
    row: true,
    plots: [
      { height: 300, x: [-1.45, 1.45], y: [-1.45, 1.45], equal: true, title: "QPSK (fase assoluta)", margin: { l: 30, r: 10, t: 14, b: 26 } },
      { height: 300, x: [-1.45, 1.45], y: [-1.45, 1.45], equal: true, title: "DQPSK (fase cumulativa)", margin: { l: 30, r: 10, t: 14, b: 26 } },
    ],
    controls: [
      { key: "seq", label: "Simboli (0–3)", type: "text", value: "0 3 1 0 1 0" },
      { type: "button", label: "Sequenza casuale", onClick: (W) => { const s = Array.from({ length: 14 }, () => Math.floor(Math.random() * 4)).join(" "); W.set("seq", s); } },
    ],
    draw(v, [pq, pd], W) {
      const syms = (v.seq.match(/[0-3]/g) || []).map(Number);
      const q = [0], d = [0];
      syms.forEach((s) => { q.push(qpskPh[s]); d.push(d[d.length - 1] + dqpskTr[s]); });
      const chordMin = (arr) => {
        let mn = 1;
        for (let i = 2; i < arr.length; i++) { // la prima transizione parte dal riferimento 0°
          let dd = Math.abs(((arr[i] - arr[i - 1]) % 360 + 540) % 360 - 180);
          mn = Math.min(mn, Math.cos(rad(dd) / 2));
        }
        return mn;
      };
      const drawSeq = (p, arr, grid) => {
        p.view(-1.45, 1.45, -1.45, 1.45); // riparte dai limiti originali (aspetto 1:1)
        p.axes({ nx: 4, ny: 4, noXLabels: true, noYLabels: true });
        unitCircle(p);
        grid.forEach((g) => p.dots([Math.cos(rad(g))], [Math.sin(rad(g))], { color: "ink3", r: 3, hollow: true }));
        for (let i = 1; i < arr.length; i++) {
          const a = rad(arr[i - 1]), b = rad(arr[i]);
          const dd = Math.abs(((arr[i] - arr[i - 1]) % 360 + 540) % 360 - 180);
          const thru = dd > 179.9 && i > 1;
          p.path([Math.cos(a), Math.cos(b)], [Math.sin(a), Math.sin(b)], { color: thru ? "c6" : i === 1 ? "ink3" : "c1", width: thru ? 2.4 : 1.5, dash: i === 1 ? [3, 3] : [] });
        }
        arr.forEach((ph, i) => {
          const x = Math.cos(rad(ph)), y = Math.sin(rad(ph));
          p.dots([x], [y], { color: i === 0 ? "ink3" : "c2", r: 4.5 });
          p.text(x * 1.22, y * 1.22, String(i), { align: "center", size: 11, color: "ink2" });
        });
        p.dots([0], [0], { color: "ink", r: 2 });
      };
      drawSeq(pq, q, [45, 135, 225, 315]);
      drawSeq(pd, d, [0, 45, 90, 135, 180, 225, 270, 315]);
      const norm = (x) => ((x % 360) + 360) % 360;
      const rows = syms.map((s, i) => `<tr><td>${s}</td><td>${["00", "01", "10", "11"][s]}</td><td class="num">${q[i + 1]}°</td><td class="num">${dqpskTr[s] > 0 ? "+" : ""}${dqpskTr[s]}°</td><td class="num">${norm(d[i + 1])}°</td></tr>`).join("");
      const mq = chordMin(q), md = chordMin(d);
      W.out(`<div class="kv"><div><span>Inviluppo minimo durante le transizioni, QPSK</span><b class="${mq < 0.05 ? "bad" : ""}">${fix(mq, 2)}</b></div><div><span>DQPSK</span><b class="good">${fix(md, 2)}</b></div></div>
      <div class="table-wrap"><table style="margin:.5rem 0 0"><thead><tr><th>Simbolo</th><th>Bit</th><th class="num">Fase QPSK</th><th class="num">Transizione DQPSK</th><th class="num">Fase DQPSK</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="small" style="margin:.35rem 0 0">Le transizioni in rosso passano per l'origine (salto di 180°): l'inviluppo si annulla. Nella DQPSK il salto massimo è 135°, l'inviluppo resta sopra $\\cos(67{,}5^\\circ)\\approx 0{,}38$. Il punto 0 è la fase di riferimento iniziale.</p>`);
    },
  });

  /* ---------------- MSK / GMSK ---------------- */
  NB.widget("#w-msk", {
    plots: [
      { height: 210, x: [0, 16], y: [-4, 4], title: "fase φ(t) in unità di π/2" },
      { height: 180, x: [0, 2], y: [-1.25, 1.25], title: "occhio della frequenza istantanea (GMSK)" },
      { height: 240, x: [-3, 3], y: [-90, 3], title: "densità spettrale di potenza" },
    ],
    legend: [["ink3", "MSK"], ["c1", "GMSK con il BT scelto"]],
    controls: [
      { key: "bits", label: "Bit", type: "text", value: "1011001110100101" },
      { key: "BT", label: "Prodotto $BT$ del filtro gaussiano", min: 0.15, max: 1, step: 0.05, value: 0.3, fmt: (v) => fix(v, 2) },
    ],
    draw(v, [pp, pe, ps], W) {
      const sp = 24;
      const bits = (v.bits.match(/[01]/g) || ["1"]).map((b) => (b === "1" ? 1 : -1));
      const nb = bits.length;
      const fm = freqSignal(bits, Infinity, sp), fg = freqSignal(bits, v.BT, sp);
      const pm = phaseOf(fm, sp), pg = phaseOf(fg, sp);
      const t = pm.map((_, i) => (i + 1) / sp);
      const scale = 2 / Math.PI;
      const all = pm.concat(pg).map((x) => x * scale);
      const mn = Math.min(0, ...all), mx = Math.max(0, ...all);
      pp.view(0, nb, mn - 0.9, mx + 0.9);
      pp.axes({ xlabel: "t / T_b", ny: 5, xticks: Array.from({ length: nb + 1 }, (_, i) => i).filter((i) => nb <= 20 || i % 2 === 0) });
      bits.forEach((b, i) => pp.text(i + 0.5, mn - 0.55, b > 0 ? "1" : "0", { align: "center", size: 11, color: "ink3", font: "mono" }));
      pp.path([0].concat(t), [0].concat(pm.map((x) => x * scale)), { color: "ink3", width: 1.4, dash: [5, 4] });
      pp.path([0].concat(t), [0].concat(pg.map((x) => x * scale)), { color: "c1", width: 2.2 });
      // occhio della frequenza istantanea su bit casuali
      const r = NB.rng(5), rb = Array.from({ length: 160 }, () => (r() > 0.5 ? 1 : -1));
      const fe = freqSignal(rb, v.BT, sp);
      pe.axes({ xlabel: "t / T_b (2 bit)", ny: 4, xticks: [0, 0.5, 1, 1.5, 2] });
      for (let k = 4; k < 150; k++) {
        const xs = [], ys = [];
        for (let i = 0; i <= 2 * sp; i++) { xs.push(i / sp); ys.push(fe[k * sp - sp / 2 + i]); }
        pe.path(xs, ys, { color: "c1", width: 1, alpha: 0.18 });
      }
      pe.vline(1, { color: "c4" }); pe.text(1, 1.15, "centro del bit", { align: "center", color: "c4", size: 11, bg: true });
      // apertura dell'occhio al centro del bit
      let open = 2;
      for (let k = 2; k < 158; k++) { const val = fe[k * sp + sp / 2] * rb[k]; open = Math.min(open, val); }
      // spettro
      const msk = gmskPSD(Infinity), g = gmskPSD(Math.round(v.BT * 20) / 20);
      ps.axes({ xlabel: "(f − f_c)·T_b", ylabel: "dB", yticks: [-80, -60, -40, -20, 0] });
      ps.path(msk.f, msk.p, { color: "ink3", width: 1.3, dash: [5, 4] });
      ps.path(g.f, g.p, { color: "c1", width: 2 });
      const f300 = 300 / 270.833;
      ps.vline(f300, { color: "c4" });
      ps.text(f300, -8, " +300 kHz (GSM)", { color: "c4", size: 11 });
      const am = interp(msk.f, msk.p, f300), ag = interp(g.f, g.p, f300);
      W.out(`<div class="kv"><div><span>Apertura minima dell'occhio (frequenza, 1 = nessuna ISI)</span><b>${fix(open, 2)}</b></div><div><span>Densità a +300 kHz dalla portante GSM, MSK</span><b>${fix(am, 1)} dB</b></div><div><span>GMSK BT = ${fix(v.BT, 2)}</span><b>${fix(ag, 1)} dB</b></div></div><p class="small" style="margin:.35rem 0 0">La fase MSK sale o scende di esattamente π/2 per bit lungo spezzate; la GMSK arrotonda gli angoli. Più $BT$ è piccolo, più la frequenza istantanea non fa in tempo a raggiungere ±1 in un bit isolato (ISI) e più lo spettro si stringe. Le slide misurano a +300 kHz 23,2 dB (MSK) e 37,5 dB (GMSK, BT = 0,3) con un analizzatore a 1 kHz di RBW: i numeri non sono direttamente confrontabili con questa densità normalizzata, ma la tendenza sì.</p>`);
    },
  });

  /* ---------------- coseno rialzato e Nyquist ---------------- */
  NB.widget("#w-rc", {
    plots: [
      { height: 220, x: [-6, 6], y: [-0.3, 1.15], title: "p(t)" },
      { height: 210, x: [-1.6, 1.6], y: [0, 1.25], title: "P(f) e spettro ripiegato" },
    ],
    legend: [["c1", "coseno rialzato"], ["ink3", "sinc (α = 0) / copie spostate"], ["c3", "somma delle copie"]],
    controls: [
      { key: "a", label: "Roll-off $\\alpha$", min: 0, max: 1, step: 0.05, value: 0.35, fmt: (v) => fix(v, 2) },
      { key: "cp", label: "Mostra copie e somma (criterio di Nyquist)", type: "check", value: true },
    ],
    draw(v, [pt, pf], W) {
      pt.axes({ xlabel: "t / T_s", xticks: [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6], ny: 4 });
      pt.fn((t) => NB.sinc(t), { color: "ink3", width: 1, dash: [4, 4], samples: 1200 });
      pt.fn((t) => rcTime(t, v.a), { color: "c1", width: 2.2, samples: 1200 });
      const ks = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
      pt.dots(ks, ks.map((k) => rcTime(k, v.a)), { color: "c2", r: 4 });
      pf.axes({ xlabel: "f · T_s", xticks: [-1.5, -1, -0.5, 0, 0.5, 1, 1.5], ny: 4 });
      if (v.cp) {
        [-1, 1].forEach((m) => pf.fn((f) => rcFreq(f - m, v.a), { color: "ink3", width: 1.2, dash: [5, 4], samples: 900 }));
        pf.fn((f) => rcFreq(f, v.a) + rcFreq(f - 1, v.a) + rcFreq(f + 1, v.a), { color: "c3", width: 2.4, samples: 900 });
      }
      pf.fn((f) => rcFreq(f, v.a), { color: "c1", width: 2.2, samples: 900, fillTo: 0, fillAlpha: 0.1 });
      pf.vline((1 - v.a) / 2, { color: "c4" }); pf.vline((1 + v.a) / 2, { color: "c4" });
      let isi = 0; for (let k = 1; k <= 30; k++) isi += 2 * Math.abs(rcTime(k, v.a));
      let tail = 0; for (let t = 3; t < 3.5; t += 0.01) tail = Math.max(tail, Math.abs(rcTime(t, v.a)));
      W.out(`Banda in banda base $B = \\frac{1+\\alpha}{2T_s} = ${fix((1 + v.a) / 2, 3)}/T_s$, a RF $${fix(1 + v.a, 2)}/T_s$. Somma dei campioni ai multipli di $T_s$ (esclusa l'origine): ${fix(isi, 4)} → nessuna ISI. Ampiezza delle code dopo 3 simboli: ${fix(tail, 3)} (${v.a < 0.1 ? "code lunghe: un piccolo errore di temporizzazione raccoglie molti contributi" : "code corte: robusto agli errori di temporizzazione"}).`);
    },
  });

  /* ---------------- costruzione OFDM ---------------- */
  NB.widget("#w-ofdm", {
    plots: [
      { height: 240, x: [0, 1], y: [-4.2, 4.2], title: "un simbolo OFDM nel tempo" },
      { height: 210, x: [-4, 4], y: [-0.25, 1.1], title: "spettri delle sottoportanti" },
    ],
    controls: [
      { key: "orth", label: "Spaziatura", type: "select", options: [["1", "Δf = 1/T_S (ortogonale)"], ["0.8", "Δf = 0,8/T_S"], ["1.25", "Δf = 1,25/T_S"]], value: "1" },
      { type: "button", label: "Nuovi simboli QPSK", onClick: (W) => { W.state.seed++; } },
    ],
    init(W) { W.state.seed = 4; },
    draw(v, [pt, pf], W) {
      const sp = +v.orth, idx = [-2, -1, 1, 2], cols = ["c1", "c2", "c3", "c4"];
      const r = NB.rng(W.state.seed);
      const sym = idx.map(() => { const q = Math.floor(r() * 4); return { a: Math.SQRT2, ph: Math.PI / 4 + (q * Math.PI) / 2, q }; });
      pt.axes({ xlabel: "t / T_S", ny: 4 });
      const subs = idx.map((k, i) => (t) => sym[i].a * Math.cos(TAU * k * sp * t + sym[i].ph));
      subs.forEach((f, i) => pt.fn(f, { color: cols[i], width: 1.1, alpha: 0.55, samples: 800 }));
      pt.fn((t) => subs.reduce((s, f) => s + f(t), 0), { color: "ink", width: 2.2, samples: 800 });
      pf.axes({ xlabel: "f · T_S (rispetto al centro)", ny: 4, xticks: [-4, -3, -2, -1, 0, 1, 2, 3, 4] });
      idx.forEach((k, i) => pf.fn((f) => NB.sinc(f - k * sp), { color: cols[i], width: 1.6, samples: 900 }));
      idx.forEach((k, i) => pf.vline(k * sp, { color: cols[i], dash: [2, 3], width: 1 }));
      // diafonia massima: valore delle altre sinc nei centri
      let xt = 0;
      idx.forEach((k, i) => idx.forEach((l, j) => { if (i !== j) xt = Math.max(xt, Math.abs(NB.sinc((k - l) * sp))); }));
      const cyc = idx.map((k) => fix(k * sp, 2)).join(", ");
      W.out(`<div class="kv"><div><span>Cicli per simbolo ($f\\cdot T_S$)</span><b>${cyc}</b></div><div><span>Diafonia massima tra sottoportanti</span><b class="${xt < 1e-6 ? "good" : "bad"}">${xt < 1e-6 ? "0 (ortogonali)" : fix(xt, 3) + " = " + fix(20 * Math.log10(xt), 1) + " dB"}</b></div><div><span>Simboli QPSK</span><b>${sym.map((s) => ["00", "01", "11", "10"][s.q]).join(" ")}</b></div></div><p class="small" style="margin:.35rem 0 0">Nel tempo le sottoportanti sono disegnate come cosinusoidi reali (le frequenze negative ruotano nel verso opposto, ma la parte reale non lo mostra). Con 4 sottoportanti QPSK un simbolo OFDM porta 8 bit e ha $4^4 = 256$ forme d'onda possibili. Con la spaziatura giusta ogni picco cade esattamente sugli zeri delle altre sinc.</p>`);
    },
  });

  /* ---------------- PAPR Monte Carlo ---------------- */
  function nextPow2(n) { let p = 1; while (p < n) p <<= 1; return p; }
  function papr(N) {
    const L = 4, nfft = nextPow2(N * L);
    const K = Math.max(400, Math.min(6000, Math.floor(1.2e6 / nfft)));
    const thr = NB.linspace(0, 16, 161), cnt = new Array(161).fill(0), hist = new Array(161).fill(0);
    let total = 0;
    const r = NB.rng(1234 + N);
    for (let s = 0; s < K; s++) {
      const re = new Array(nfft).fill(0), im = new Array(nfft).fill(0);
      for (let k = 0; k < N; k++) {
        const bin = k - Math.floor(N / 2); const idx = (bin + nfft) % nfft;
        re[idx] = r() > 0.5 ? 1 : -1; im[idx] = r() > 0.5 ? 1 : -1;
      }
      NB.fft(re, im, true);
      // Parseval: potenza media del simbolo = somma |a_k|^2 = 2N
      for (let i = 0; i < nfft; i++) {
        const x = 10 * Math.log10((re[i] * re[i] + im[i] * im[i]) / (2 * N) + 1e-15);
        const j = Math.floor(x * 10);
        if (j >= 0) hist[Math.min(160, j)]++;
        total++;
      }
    }
    // CCDF: P(x >= soglia) = somma dell'istogramma dalla soglia in su
    for (let q = 160; q >= 0; q--) cnt[q] = hist[q] + (q < 160 ? cnt[q + 1] : 0);
    return { thr, ccdf: cnt.map((c) => c / total) };
  }
  NB.widget("#w-papr", {
    plots: [{ height: 280, x: [0, 16], y: [1e-5, 1], ylog: true }],
    controls: [
      { key: "N", label: "Sottoportanti $N$", type: "select", options: [["4", "4"], ["16", "16"], ["52", "52 (Wi-Fi)"], ["256", "256"], ["1024", "1024"]], value: "52" },
    ],
    init(W) { W.state.curves = {}; },
    draw(v, [p], W) {
      const N = v.N;
      if (!W.state.curves[N]) W.state.curves[N] = papr(N);
      p.axes({ xlabel: "potenza istantanea sopra la media [dB]", ylabel: "probabilità di superare" });
      p.hline(1e-4, { color: "c4" });
      p.text(15.8, 1e-4, "10⁻⁴", { align: "right", base: "bottom", color: "c4", size: 11, dy: -2 });
      Object.keys(W.state.curves).forEach((k) => {
        const c = W.state.curves[k];
        const cur = +k === N;
        p.path(c.thr, c.ccdf.map((y) => (y > 0 ? y : null)), { color: cur ? "c1" : "ink3", width: cur ? 2.4 : 1.2, alpha: cur ? 1 : 0.7 });
        if (!cur) { const i = c.ccdf.findIndex((y) => y < 3e-4); if (i > 0) p.text(c.thr[i], 3e-4, "N=" + k, { size: 10, color: "ink3", dy: -8 }); }
      });
      const c = W.state.curves[N];
      let at = null;
      for (let i = 0; i < c.thr.length; i++) if (c.ccdf[i] < 1e-4) { at = c.thr[i]; break; }
      if (at != null) p.dots([at], [1e-4], { color: "c6", r: 5 });
      const bb = 10 * Math.log10(N), rf = 10 * Math.log10(2 * N);
      if (bb < 16) p.vline(bb, { color: "c6" });
      W.out(`<div class="kv"><div><span>PAPR al livello 10⁻⁴ (simulato, inviluppo)</span><b>${at == null ? "> 16 dB" : "≈ " + fix(at, 1) + " dB"}</b></div><div><span>Limite teorico inviluppo $10\\log_{10}N$</span><b>${fix(bb, 1)} dB</b></div><div><span>Limite della slide (segnale RF) $10\\log_{10}2N$</span><b>${fix(rf, 1)} dB</b></div></div><p class="small" style="margin:.35rem 0 0">Le curve grigie sono le simulazioni precedenti: confrontale. Con poche sottoportanti il limite teorico (linea rossa) è vicino; con molte la curva cresce lentamente e resta attorno a 9–12 dB sull'inviluppo, cioè circa 12–15 dB sul segnale RF: è il "circa 12 dB, raramente oltre 15 dB" della slide.</p>`);
    },
  });

  /* ---------------- PA back-off ---------------- */
  NB.widget("#w-pa", {
    plots: [{ height: 230, x: [0, 20], y: [0, 80] }],
    legend: [["c1", "classe A: η = 50 % · 10^(−OBO/10)"], ["c2", "classe B: η = 78,5 % · 10^(−OBO/20)"]],
    controls: [
      { key: "papr", label: "PAPR del segnale (= back-off necessario)", min: 0, max: 16, step: 0.5, value: 15, unit: "dB" },
      { key: "p", label: "Potenza media da trasmettere", min: 0, max: 33, step: 1, value: 20, fmt: (v) => v + " dBm = " + si(NB.dbm2w(v), "W") },
      { key: "cl", label: "Classe dell'amplificatore", type: "select", options: [["A", "A (lineare)"], ["B", "B"]], value: "A" },
    ],
    draw(v, [p], W) {
      const ea = (o) => 50 * Math.pow(10, -o / 10), eb = (o) => 78.5 * Math.pow(10, -o / 20);
      p.axes({ xlabel: "back-off dalla saturazione [dB]", ylabel: "efficienza [%]", ny: 4 });
      p.fn(ea, { color: "c1", width: 2 });
      p.fn(eb, { color: "c2", width: 2 });
      const eta = v.cl === "A" ? ea(v.papr) : eb(v.papr);
      p.dots([v.papr], [eta], { color: v.cl === "A" ? "c1" : "c2", r: 5 });
      p.vline(v.papr, { color: "ink3" });
      const pav = NB.dbm2w(v.p), psat = pav * undb(v.papr), pdc = pav / (eta / 100);
      W.out(`<div class="kv"><div><span>Potenza di saturazione necessaria</span><b>${si(psat, "W")} (${fix(v.p + v.papr, 1)} dBm)</b></div><div><span>Efficienza</span><b>${fix(eta, 1)} %</b></div><div><span>Potenza assorbita dall'alimentazione</span><b>${si(pdc, "W")}</b></div></div><p class="small" style="margin:.35rem 0 0">Modello ideale e semplificato: serve solo a vedere l'ordine di grandezza. Con 0,1 W medi e 15 dB di PAPR serve un PA da circa 3 W, come nella slide; un segnale a inviluppo costante (GMSK, PAPR 0 dB) lavora in saturazione con la massima efficienza.</p>`);
    },
  });

  /* ---------------- Doppler ---------------- */
  NB.widget("#w-doppler", {
    plots: [
      { height: 200, x: [-2.6, 2.6], y: [-0.3, 1.1], title: "sottoportanti spostate e campioni del ricevitore" },
      { height: 220, x: [-0.12, 0.12], y: [-70, 0], title: "interferenza tra sottoportanti" },
    ],
    controls: [
      { key: "v", label: "Velocità", min: 0, max: 500, step: 5, value: 120, unit: "km/h" },
      { key: "fc", label: "Portante $f_c$", min: 0.7, max: 30, step: 0.1, value: 3.5, unit: "GHz" },
      { key: "df", label: "Spaziatura $\\Delta f = 1/T_S$", type: "select", options: [["15", "15 kHz (LTE)"], ["30", "30 kHz (5G)"], ["120", "120 kHz (5G mmWave)"], ["312.5", "312,5 kHz (Wi-Fi)"]], value: "15" },
    ],
    draw(v, [ps, pi], W) {
      const fD = ((v.v / 3.6) * v.fc * 1e9) / NB.c0;
      const eps = fD / (+v.df * 1e3);
      const ici = (e) => { const s = NB.sinc(e) ** 2; return 10 * Math.log10(Math.max(1e-12, (1 - s) / s)); };
      ps.axes({ xlabel: "f · T_S", xticks: [-2, -1, 0, 1, 2], ny: 3 });
      const cols = ["c1", "c2", "c3", "c4", "c5"];
      [-2, -1, 0, 1, 2].forEach((k, i) => ps.fn((f) => NB.sinc(f - k - Math.min(eps, 0.6)), { color: cols[i], width: 1.4, samples: 700 }));
      const ks = [-2, -1, 0, 1, 2];
      ps.stem(ks, ks.map((k) => NB.sinc(-Math.min(eps, 0.6))), { color: "ink", r: 3, width: 1 });
      pi.axes({ xlabel: "f_D · T_S", ylabel: "ICI [dB]", xticks: [-0.1, -0.05, 0, 0.05, 0.1], yticks: [-60, -50, -40, -30, -20, -10, 0] });
      pi.fn(ici, { color: "c1", width: 2.2, samples: 600 });
      pi.hline(-30, { color: "c6" });
      pi.text(-0.115, -30, "EVM −30 dB", { color: "c6", base: "bottom", size: 11, dy: -2 });
      pi.vline(0.05, { color: "c4" }); pi.vline(-0.05, { color: "c4" });
      const e2 = Math.min(eps, 0.12);
      pi.dots([e2], [ici(e2)], { color: "c6", r: 5 });
      const vmaxSlide = (0.05 * +v.df * 1e3 * NB.c0) / (v.fc * 1e9) * 3.6;
      W.out(`<div class="kv"><div><span>Doppler $f_D = v f_c/c$</span><b>${si(fD, "Hz")}</b></div><div><span>$f_D T_S = f_D/\\Delta f$</span><b>${fix(eps * 100, 2)} %</b></div><div><span>ICI (modello semplice)</span><b>${fix(ici(Math.max(eps, 1e-6)), 1)} dB</b></div><div><span>Velocità massima con la regola del 5 %</span><b>${fix(vmaxSlide, 0)} km/h</b></div></div><p class="small" style="margin:.35rem 0 0">Modello: dopo lo spostamento ogni sottoportante conserva $\\mathrm{sinc}^2(f_DT_S)$ della sua potenza e il resto finisce sulle vicine. Con questo modello il livello −30 dB si raggiunge già a circa 1,7 %; la slide indica 5 % (con un criterio di misura diverso). In entrambi i casi la conclusione è la stessa: pochi percento della spaziatura tra sottoportanti, quindi simboli lunghi e portanti alte significano poca mobilità.</p>`);
    },
  });

  /* ---------------- ASK e MSK (esercizio 4.6) ---------------- */
  NB.widget("#w-askmsk", {
    plots: [
      { height: 170, x: [0, 400], y: [-1.3, 1.3], title: "ASK, portante 20 kHz" },
      { height: 170, x: [0, 400], y: [-1.3, 1.3], title: "MSK, f₁ = 20 kHz (bit 0), f₂ = 30 kHz (bit 1)" },
    ],
    controls: [{ key: "bits", label: "Bit", type: "text", value: "11010010" }],
    draw(v, [pa, pm], W) {
      const bits = (v.bits.match(/[01]/g) || ["1"]).map(Number);
      const Ts = 50e-6, nb = bits.length, T = nb * Ts, n = nb * 400, dt = T / n;
      const ta = [], ya = [], ym = [];
      let ph = 0, Ea = 0, Em = 0;
      for (let i = 0; i < n; i++) {
        const t = i * dt, k = Math.min(nb - 1, Math.floor(t / Ts)), b = bits[k];
        const a = b ? Math.cos(TAU * 20e3 * t) : 0;
        const m = Math.cos(ph);
        ph += TAU * (b ? 30e3 : 20e3) * dt;
        ta.push(t * 1e6); ya.push(a); ym.push(m);
        Ea += a * a * dt; Em += m * m * dt;
      }
      [pa, pm].forEach((p) => { p.view(0, T * 1e6, -1.3, 1.3); p.axes({ xlabel: "t [µs]", ny: 2, xticks: Array.from({ length: nb + 1 }, (_, i) => i * 50) }); bits.forEach((b, i) => p.text(i * 50 + 25, 1.18, String(b), { align: "center", size: 11, color: "ink3", font: "mono" })); });
      pa.path(ta, ya, { color: "c1", width: 1.4 });
      pm.path(ta, ym, { color: "c2", width: 1.4 });
      const ones = bits.filter((b) => b).length;
      W.out(`<div class="kv"><div><span>Energia ASK (numerica)</span><b>${fix(Ea * 1e6, 1)} µJ</b></div><div><span>attesa $${ones}\\cdot 25$ µJ</span><b>${ones * 25} µJ</b></div><div><span>Energia MSK (numerica)</span><b>${fix(Em * 1e6, 1)} µJ</b></div><div><span>attesa $${nb}\\cdot 25$ µJ</span><b>${nb * 25} µJ</b></div></div><p class="small" style="margin:.35rem 0 0">La MSK cambia frequenza senza salti di fase: guarda i passaggi tra un bit e l'altro. $R = 1\\,\\Omega$, quindi $E = \\int v^2\\,dt$.</p>`);
    },
  });
})();
