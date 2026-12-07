/* Capitolo 09: architetture di ricevitore */
(function () {
  const { fmt, fix } = NB;
  const lin = (db) => Math.pow(10, db / 10);
  const dB = (x) => 10 * Math.log10(x);
  const sumDb = (...a) => dB(a.reduce((s, x) => s + lin(x), 0));

  /* ---------- selettività a risonatori (Audion) ---------- */
  NB.widget("#w-reso", {
    plots: [{ height: 260, x: [-4, 4], y: [-60, 3] }],
    controls: [
      { key: "band", label: "Servizio", type: "select", options: [["am", "radio AM: 215 kHz, canali ogni 9 kHz"], ["fm", "radio FM: 97 MHz, canali ogni 200 kHz"]], value: "fm" },
      { key: "Q", label: "Fattore di qualità $Q$", min: 10, max: 2000, step: 10, value: 40 },
      { key: "n", label: "Numero di risonatori", min: 1, max: 3, step: 1, value: 2 },
    ],
    draw(v, [p], W) {
      const f0 = v.band === "am" ? 215e3 : 97e6, sp = v.band === "am" ? 9e3 : 200e3;
      const H = (df) => -v.n * dB(1 + Math.pow((2 * v.Q * df) / f0, 2));
      p.axes({ xlabel: "distanza dal canale voluto [canali]", ylabel: "dB", xticks: [-4, -3, -2, -1, 0, 1, 2, 3, 4] });
      p.band(-0.5, 0.5, { color: "c1", alpha: 0.12 });
      p.band(0.5, 1.5, { color: "c2", alpha: 0.08 });
      p.band(-1.5, -0.5, { color: "c2", alpha: 0.08 });
      p.fn((x) => H(x * sp), { color: "c1", width: 2.4 });
      p.text(0, -55, "voluto", { align: "center", size: 11, color: "c1" });
      p.text(1, -55, "adiacente", { align: "center", size: 11, color: "c2" });
      const att = -H(sp);
      const qNeed = (Math.sqrt(Math.pow(10, 3 / v.n) - 1) * f0) / (2 * sp);
      W.out(`Banda a −3 dB di un risonatore: $f_0/Q = ${NB.si(f0 / v.Q, "Hz")}$. Attenuazione sul canale adiacente: <b class="${att >= 30 ? "good" : "bad"}">${fix(att, 1)} dB</b>. Per avere 30 dB con ${v.n} risonator${v.n > 1 ? "i" : "e"} servirebbe $Q \\approx ${fmt(qNeed, 3)}$${v.band === "fm" ? ": impossibile con circuiti LC, da qui la supereterodina." : "."}`);
    },
  });

  /* ---------- pianificatore supereterodina ---------- */
  NB.widget("#w-superhet", {
    plots: [{ height: 280, x: [0, 1], y: [-90, 8] }],
    legend: [["c1", "canale voluto"], ["c4", "LO"], ["c2", "immagine"], ["c6", "spuria a mezza IF"], ["c3", "filtro RF (preselezione/immagine)"]],
    controls: [
      { key: "frf", label: "Canale $f_{RF}$", min: 80, max: 1000, step: 0.1, value: 100, unit: "MHz" },
      { key: "fif", label: "Frequenza intermedia $f_{IF}$", type: "select", options: [[0.455, "455 kHz"], [10.7, "10,7 MHz"], [45, "45 MHz"], [71, "71 MHz"], [200, "200 MHz"]], value: 10.7 },
      { key: "side", label: "Posizione del LO", type: "select", options: [["hi", "sopra il segnale (high-side)"], ["lo", "sotto il segnale (low-side)"]], value: "hi" },
      { key: "B", label: "Banda del filtro RF", min: 0.5, max: 100, step: 0.5, value: 8, unit: "MHz" },
      { key: "ord", label: "Ordine del filtro RF", min: 1, max: 5, step: 1, value: 2 },
    ],
    draw(v, [p], W) {
      const s = v.side === "hi" ? 1 : -1;
      const flo = v.frf + s * v.fif, fim = v.frf + 2 * s * v.fif, fh = (v.frf + flo) / 2;
      const A = (f) => dB(1 + Math.pow(((f / v.frf - v.frf / f) * v.frf) / v.B, 2 * v.ord));
      const lo = Math.min(v.frf, fim) - Math.max(v.fif * 0.7, v.B), hi = Math.max(v.frf, fim) + Math.max(v.fif * 0.7, v.B);
      p.view(Math.max(1, lo), hi, -90, 8);
      p.axes({ xlabel: "f [MHz]", ylabel: "dB" });
      p.fn((f) => -A(f), { color: "c3", width: 1.6, dash: [5, 4] });
      p.stem([v.frf], [0], { color: "c1", base: -90 });
      p.stem([fim], [-A(fim)], { color: "c2", base: -90 });
      p.stem([fh], [-A(fh)], { color: "c6", base: -90 });
      p.path([flo, flo], [-90, 5], { color: "c4", width: 2 });
      p.text(flo, 5, "LO", { align: "center", color: "c4", size: 11, bg: true });
      p.text(fim, Math.max(-84, -A(fim)) + 5, "immagine", { align: "center", color: "c2", size: 11, bg: true });
      W.out(`<div class="kv"><div><span>$f_{LO}$</span><b>${fmt(flo, 5)} MHz</b></div><div><span>$f_{IM}$</span><b>${fmt(fim, 5)} MHz</b></div><div><span>attenuazione immagine</span><b class="${A(fim) > 60 ? "good" : "bad"}">${fix(A(fim), 1)} dB</b></div><div><span>spuria a mezza IF (${fmt(fh, 5)} MHz)</span><b>${fix(A(fh), 1)} dB</b></div></div>
      <p class="small" style="margin:.35rem 0 0">L'immagine dista $2f_{IF} = ${fmt(2 * v.fif, 4)}$ MHz dal canale: con IF alta il filtro RF la elimina facilmente, con IF bassa no. La spuria a mezza IF dista solo $f_{IF}/2$ ed è sempre la più difficile da filtrare in RF.</p>`);
    },
  });

  /* ---------- reciprocal mixing ---------- */
  NB.widget("#w-recip", {
    plots: [{ height: 280, x: [-1, 4], y: [-140, -5] }],
    legend: [["c1", "canale voluto"], ["c4", "bloccante con la gonna di rumore di fase"], ["ink3", "rumore termico"]],
    controls: [
      { key: "Ps", label: "Segnale voluto $P_{sig}$", min: -110, max: -70, step: 1, value: -99, unit: "dBm" },
      { key: "snr", label: "$\\mathrm{SNR}_{\\min}$ richiesto", min: 0, max: 20, step: 1, value: 7, unit: "dB" },
      { key: "Pb", label: "Bloccante $P_{blk}$", min: -60, max: -10, step: 1, value: -43, unit: "dBm" },
      { key: "df", label: "Distanza del bloccante $\\Delta f$", type: "select", options: [[0.4, "400 kHz"], [0.8, "800 kHz"], [1.6, "1,6 MHz"], [3, "3 MHz"]], value: 0.8 },
      { key: "L", label: "Rumore di fase a $\\Delta f$", min: -150, max: -90, step: 1, value: -116, unit: "dBc/Hz" },
      { key: "nf", label: "Cifra di rumore", min: 0, max: 15, step: 0.5, value: 12, unit: "dB" },
      { type: "button", label: "Esercizio: 800 kHz", onClick: (W) => { W.set("df", 0.8); W.set("Pb", -43); W.set("L", -116); } },
      { type: "button", label: "1,6 MHz", onClick: (W) => { W.set("df", 1.6); W.set("Pb", -33); W.set("L", -126); } },
      { type: "button", label: "3 MHz", onClick: (W) => { W.set("df", 3); W.set("Pb", -23); W.set("L", -136); } },
    ],
    draw(v, [p], W) {
      const B = 200e3, bdb = dB(B), th = -174 + bdb + v.nf;
      const Lm = (x) => Math.max(-170, v.L + 20 * Math.log10(v.df / Math.max(x, 0.02)));
      p.axes({ xlabel: "offset dal canale voluto [MHz]", ylabel: "dBm / 200 kHz" });
      p.hline(th, { color: "ink3", dash: [5, 4] });
      p.rect(-0.1, -140, 0.1, v.Ps, { color: "c1", fillAlpha: 0.35 });
      p.rect(v.df - 0.1, -140, v.df + 0.1, v.Pb, { color: "c4", fillAlpha: 0.35 });
      p.fn((f) => (Math.abs(f - v.df) < 0.1 ? NaN : v.Pb + Lm(Math.abs(f - v.df)) + bdb), { color: "c4", width: 2, samples: 800 });
      const recip = v.Pb + v.L + bdb;
      p.dots([0], [recip], { color: "c6", r: 5 });
      p.text(0, recip - 8, "rumore riportato nel canale", { align: "center", size: 11, color: "c6", bg: true });
      const tot = sumDb(recip, th), snr = v.Ps - tot, Lmax = v.Ps - v.snr - v.Pb - bdb;
      W.out(`<div class="kv"><div><span>reciprocal mixing nel canale</span><b>${fix(recip, 1)} dBm</b></div><div><span>rumore termico</span><b>${fix(th, 1)} dBm</b></div><div><span>SNR risultante</span><b class="${snr >= v.snr ? "good" : "bad"}">${fix(snr, 1)} dB</b></div><div><span>$\\mathcal{L}_{\\max} = P_{sig} - \\mathrm{SNR} - P_{blk} - 53$</span><b>${fix(Lmax, 0)} dBc/Hz</b></div></div><p class="small" style="margin:.35rem 0 0">Il requisito ricavato con la formula ignora il rumore termico: se il reciprocal mixing è esattamente al limite, sommando il rumore termico l'SNR scende un po' sotto il minimo. In un progetto reale si lascia margine.</p>`);
    },
  });

  /* ---------- offset DC e filtro passa-alto ---------- */
  NB.widget("#w-dc", {
    plots: [{ height: 260, x: [-400, 400], y: [-50, 5] }],
    controls: [
      { key: "sys", label: "Segnale", type: "select", options: [["gmsk", "GMSK (GSM, 270,8 kbit/s)"], ["ofdm", "OFDM Wi-Fi (Δf = 312,5 kHz, DC vuota)"]], value: "gmsk" },
      { key: "lf", label: "Frequenza d'angolo del passa-alto", min: 1, max: 5.3, step: 0.05, value: 3, fmt: (x) => NB.si(Math.pow(10, x), "Hz") },
    ],
    draw(v, [p], W) {
      const fc = Math.pow(10, v.lf) / 1e3; // kHz
      let psd, span, Tlo, Thi;
      if (v.sys === "gmsk") {
        const s = 0.28 * 270.833;
        psd = (f) => Math.exp(-(f * f) / (2 * s * s));
        span = 400; Tlo = -1500; Thi = 1500;
      } else {
        const d = 312.5;
        psd = (f) => { let a = 0; for (let k = -26; k <= 26; k++) if (k) a += Math.pow(NB.sinc((f - k * d) / d), 2); return a; };
        span = 1600; Tlo = -12000; Thi = 12000;
      }
      const H2 = (f) => (f * f) / (fc * fc + f * f);
      const norm = psd(v.sys === "gmsk" ? 0 : 312.5);
      p.view(-span, span, -50, 5);
      p.axes({ xlabel: "f [kHz]", ylabel: "dB" });
      p.fn((f) => dB(psd(f) / norm + 1e-9), { color: "c1", width: 2, samples: 1200 });
      p.fn((f) => dB(psd(f) * H2(f) / norm + 1e-9), { color: "c3", width: 1.6, dash: [5, 4], samples: 1200 });
      p.fn((f) => dB(H2(f) + 1e-9), { color: "c4", width: 1.2, samples: 1200 });
      p.arrow(0, -40, 0, 2, { color: "c6", width: 2 });
      p.text(0, 3, "offset DC", { align: "center", size: 11, color: "c6", bg: true });
      // potenza totale e potenza rimossa
      let tot = 0; const n = 6000, df = (Thi - Tlo) / n;
      for (let i = 0; i < n; i++) tot += psd(Tlo + (i + 0.5) * df) * df;
      let rem = 0; const m = 4000;
      for (let i = 0; i < m; i++) { const u = -Math.PI / 2 + ((i + 0.5) * Math.PI) / m; rem += psd(fc * Math.tan(u)) * fc * (Math.PI / m); }
      const frac = rem / tot;
      W.out(`Il passa-alto (ambra) con angolo a ${NB.si(fc * 1e3, "Hz")} toglie l'offset ma anche <b class="${frac < 0.01 ? "good" : "bad"}">${fix(frac * 100, 2)} %</b> della potenza del segnale (tratteggiato verde: dopo il filtro). ${v.sys === "gmsk" ? "Nel GMSK l'energia è massima proprio a 0 Hz: l'angolo deve stare molto in basso, con transitori lenti." : "Nell'OFDM la sottoportante centrale è vuota: si può alzare l'angolo fino a decine di kHz perdendo pochissimo."}`);
    },
  });

  /* ---------- calcolatore IIP2 ---------- */
  NB.widget("#w-iip2", {
    plots: [{ height: 280, x: [-40, 80], y: [-120, 80] }],
    legend: [["c1", "segnale (pendenza 1)"], ["c2", "prodotto del 2° ordine (pendenza 2)"]],
    controls: [
      { key: "Pw", label: "Segnale voluto all'antenna", min: -110, max: -70, step: 1, value: -100, unit: "dBm" },
      { key: "Pi", label: "Interferente all'antenna", min: -50, max: -10, step: 1, value: -30, unit: "dBm" },
      { key: "G", label: "Guadagno LNA", min: 0, max: 30, step: 1, value: 20, unit: "dB" },
      { key: "m", label: "Margine sotto il segnale", min: 0, max: 20, step: 1, value: 10, unit: "dB" },
    ],
    draw(v, [p], W) {
      const Pim = v.Pi + v.G, Pwm = v.Pw + v.G, P2 = Pwm - v.m, IIP2 = 2 * Pim - P2;
      const x1 = Math.max(IIP2 + 15, Pim + 20);
      p.view(Pim - 30, x1, P2 - 20, x1);
      p.axes({ xlabel: "potenza all'ingresso del mixer [dBm]", ylabel: "uscita riferita all'ingresso [dBm]" });
      p.fn((x) => x, { color: "c1", width: 2 });
      p.fn((x) => 2 * x - IIP2, { color: "c2", width: 2 });
      p.vline(Pim, { color: "c4" });
      p.hline(P2, { color: "c4" });
      p.dots([Pim], [P2], { color: "c4", r: 5 });
      p.dots([IIP2], [IIP2], { color: "c6", r: 6 });
      p.text(IIP2, IIP2, "  IIP2", { size: 12, color: "c6", bold: true, bg: true });
      p.text(Pim, P2 - 6, "interferente → IM2", { align: "center", size: 11, color: "c4", bg: true });
      W.out(`All'ingresso del mixer: interferente ${fix(Pim, 0)} dBm, segnale ${fix(Pwm, 0)} dBm, IM2 ammesso ${fix(P2, 0)} dBm. $\\mathrm{IIP2}_{mixer} \\ge 2P_{int} - P_{IM2} = $ <b>${fix(IIP2, 0)} dBm</b>; riferito all'ingresso LNA: <b>${fix(IIP2 - v.G, 0)} dBm</b>. Il segnale voluto resta fisso mentre il prodotto cresce con pendenza 2: ogni dB in più di interferente chiede 2 dB in più di IIP2.`);
    },
  });

  /* ---------- squilibrio I/Q ---------- */
  NB.widget("#w-iq", {
    row: true,
    plots: [{ height: 320, x: [-1.4, 1.4], y: [-1.4, 1.4], equal: true, margin: { l: 34, r: 12, t: 12, b: 28 } }],
    controls: [
      { key: "mod", label: "Costellazione", type: "select", options: [["qpsk", "QPSK"], ["qam", "16-QAM"]], value: "qam" },
      { key: "D", label: "Errore di ampiezza $\\Delta$", min: 0, max: 30, step: 0.5, value: 10, unit: "%" },
      { key: "ph", label: "Errore di fase $\\phi$", min: 0, max: 20, step: 0.5, value: 8, fmt: (x) => fix(x, 1) + "°" },
    ],
    draw(v, [p], W) {
      p.view(-1.4, 1.4, -1.4, 1.4);
      let pts = [];
      if (v.mod === "qpsk") pts = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [a / Math.SQRT2, b / Math.SQRT2]);
      else for (const a of [-3, -1, 1, 3]) for (const b of [-3, -1, 1, 3]) pts.push([a / Math.sqrt(10), b / Math.sqrt(10)]);
      const ph = (v.ph * Math.PI) / 180, D = v.D / 100;
      const rx = pts.map(([I, Q]) => [I, (1 + D) * (Q * Math.cos(ph) - I * Math.sin(ph))]);
      p.axes({ xlabel: "I", ylabel: "Q", nx: 4, ny: 4 });
      for (let i = 0; i < pts.length; i++) p.path([pts[i][0], rx[i][0]], [pts[i][1], rx[i][1]], { color: "ink3", width: 1 });
      p.dots(pts.map((x) => x[0]), pts.map((x) => x[1]), { color: "c3", r: 6, hollow: true, width: 1.6 });
      p.dots(rx.map((x) => x[0]), rx.map((x) => x[1]), { color: "c2", r: 4 });
      let e = 0, s = 0;
      for (let i = 0; i < pts.length; i++) { e += (rx[i][0] - pts[i][0]) ** 2 + (rx[i][1] - pts[i][1]) ** 2; s += pts[i][0] ** 2 + pts[i][1] ** 2; }
      const evm = Math.sqrt(e / s) * 100, a = 1 + D;
      const irr = dB((1 + a * a + 2 * a * Math.cos(ph)) / (1 + a * a - 2 * a * Math.cos(ph)));
      W.out(`EVM dovuta allo squilibrio: <b>${fix(evm, 1)} %</b> &nbsp;·&nbsp; reiezione d'immagine: <b>${isFinite(irr) ? fix(irr, 1) + " dB" : "infinita (I/Q perfetti)"}</b>. Con errori di qualche percento e qualche grado l'IRR resta sui 25–40 dB: per la 16-QAM, e ancor più per la 64-QAM, serve calibrazione.`);
    },
  });

  /* ---------- full duplex FDD ---------- */
  NB.widget("#w-fdd", {
    plots: [{ height: 300, x: [1450, 2250], y: [-120, 30] }],
    legend: [["c6", "TX all'ingresso LNA"], ["c4", "bloccante"], ["c1", "segnale voluto"], ["c2", "prodotti IM3"], ["ink3", "rumore termico"]],
    controls: [
      { key: "Pa", label: "TX all'antenna", min: 15, max: 26, step: 0.5, value: 20, unit: "dBm" },
      { key: "iso", label: "Isolamento del circolatore", min: 20, max: 70, step: 1, value: 60, unit: "dB" },
      { key: "r", label: "Riflessione d'antenna $r_{Ant}$", min: -50, max: -10, step: 1, value: -35, unit: "dB" },
      { key: "Pb", label: "Bloccante a 1740 MHz", min: -40, max: -5, step: 1, value: -15, unit: "dBm" },
      { key: "ip", label: "IIP3 effettivo dell'LNA", min: -10, max: 40, step: 1, value: 26, unit: "dBm" },
      { key: "dup", label: "Duplexer davanti all'LNA (TX −50 dB, bloccante −40 dB)", type: "check", value: false },
    ],
    draw(v, [p], W) {
      const ppa = v.Pa + 2;
      let ptx = sumDb(ppa - v.iso, v.Pa + v.r), pb = v.Pb;
      if (v.dup) { ptx -= 50; pb -= 40; }
      const im1 = 2 * ptx + pb - 2 * v.ip, im2 = 2 * pb + ptx - 2 * v.ip;
      const req = (2 * ptx + pb + 97) / 2;
      p.axes({ xlabel: "f [MHz]", ylabel: "dBm all'ingresso LNA" });
      p.hline(-108, { color: "ink3", dash: [5, 4] });
      p.hline(-97, { color: "c2", dash: [2, 4], width: 1 });
      p.stem([1950], [ptx], { color: "c6", base: -120 });
      p.stem([1740], [pb], { color: "c4", base: -120 });
      p.stem([2160], [-96], { color: "c1", base: -120, width: 3 });
      p.stem([2160 + 8, 1530], [im1, im2], { color: "c2", base: -120 });
      p.text(1950, ptx + 6, "TX " + fix(ptx, 1), { align: "center", size: 11, color: "c6", bg: true });
      p.text(1740, pb + 6, "bloccante", { align: "center", size: 11, color: "c4", bg: true });
      p.text(2160, Math.max(-96, im1) + 8, "RX: −96 / IM3 " + fix(im1, 0), { align: "center", size: 11, color: "c2", bg: true });
      p.text(1530, im2 + 6, "2f_blk − f_TX", { align: "center", size: 10, color: "ink3", bg: true });
      const ok = im1 <= -97;
      W.out(`TX all'ingresso LNA: <b>${fix(ptx, 1)} dBm</b> (via circolatore ${fix(ppa - v.iso, 0)} dBm, via riflessione ${fix(v.Pa + v.r, 0)} dBm${v.dup ? ", poi −50 dB di duplexer" : ""}). IM3 a 2160 MHz: <b class="${ok ? "good" : "bad"}">${fix(im1, 1)} dBm</b>. IIP3 richiesto per IM3 ≤ −97 dBm: $\\frac{2P_{TX}+P_{blk}+97}{2} =$ <b>${fix(req, 1)} dBm</b>.`);
    },
  });
})();
