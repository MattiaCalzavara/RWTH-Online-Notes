/* Capitolo 06: Fondamenti RF, widget */
(function () {
  const { fmt, fix, si, db, undb } = NB;
  const lg10 = Math.log10;

  /* ---------- adattamento: massimo trasferimento di potenza ---------- */
  NB.widget("#w-match", {
    plots: [{ height: 230, x: [1, 2500], y: [0, 1.08], xlog: true }],
    controls: [
      { key: "lr", label: "Resistenza del carico $R_L$", min: 0, max: 3.3, step: 0.01, value: 1.0, fmt: (v) => fmt(Math.pow(10, v), 3) + " Ω" },
    ],
    draw(v, [p], W) {
      const RS = 50, RL = Math.pow(10, v.lr);
      const f = (r) => (4 * RS * r) / ((RS + r) * (RS + r));
      p.axes({ xlabel: "R_L [Ω] (scala log)", ylabel: "P_L / P_disponibile", xticks: [1, 10, 50, 100, 1000], xfmt: (x) => String(x) });
      p.vline(RS, { color: "c3" });
      p.text(RS, 1.04, "R_L = R_S = 50 Ω", { align: "center", color: "c3", size: 11, bg: true });
      p.fn(f, { color: "c1", width: 2.4 });
      p.dots([RL], [f(RL)], { color: "c6", r: 5 });
      const r = f(RL);
      W.out(`<div class="kv">
        <div><span>$v_L/\\hat v_S$</span><b>${fix(RL / (RS + RL), 3)}</b></div>
        <div><span>potenza al carico</span><b>${fix(r * 100, 1)}% della disponibile</b></div>
        <div><span>perdita di disadattamento</span><b>${fix(-db(r), 2)} dB</b></div>
      </div><p class="small" style="margin:.35rem 0 0">Con $R_L=R_S$ la tensione sul carico è esattamente metà della tensione a vuoto: è il $\\hat v_{in}=\\hat v_S/2$ delle slide. Nota che la curva è piatta vicino al massimo: un piccolo disadattamento costa poco.</p>`);
    },
  });

  /* ---------- mixer e frequenza immagine ---------- */
  NB.widget("#w-mixer", {
    plots: [
      { height: 220, x: [700, 1050], y: [-90, 12], title: "ingresso del mixer (dopo il filtro RF)" },
      { height: 200, x: [0, 1900], y: [-90, 12], title: "uscita del mixer" },
    ],
    legend: [["c1", "segnale utile"], ["c2", "interferente alla frequenza immagine"], ["ink3", "oscillatore locale"], ["c4", "filtro RF"]],
    controls: [
      { key: "frf", label: "Frequenza utile $f_{RF}$", min: 850, max: 1000, step: 5, value: 950, unit: "MHz" },
      { key: "fif", label: "Frequenza intermedia $f_{IF}$", min: 10, max: 200, step: 5, value: 45, unit: "MHz" },
      { key: "bw", label: "Banda del filtro RF", min: 20, max: 200, step: 5, value: 60, unit: "MHz" },
      { key: "lim", label: "Livello dell'immagine rispetto all'utile", min: -20, max: 40, step: 1, value: 20, unit: "dB" },
    ],
    draw(v, [pi, po], W) {
      const flo = v.frf - v.fif, fim = flo - v.fif;
      const H = (f) => -10 * lg10(1 + Math.pow((f - v.frf) / (v.bw / 2), 6)); // Butterworth 3° ordine, in dB
      const aIm = H(fim);
      pi.view(Math.min(fim, 700) - 40, v.frf + 120, -90, 50);
      pi.axes({ xlabel: "f [MHz]", ylabel: "dB" });
      pi.fn((f) => H(f), { color: "c4", width: 1.5, dash: [6, 4] });
      pi.stem([v.frf], [0], { color: "c1", base: -90 });
      pi.text(v.frf, 6, "f_RF", { align: "center", color: "c1", size: 11, bg: true });
      pi.stem([fim], [v.lim], { color: "c2", base: -90, alpha: 0.25 });
      pi.stem([fim], [v.lim + aIm], { color: "c2", base: -90 });
      pi.text(fim, v.lim + aIm + 6, "f_im", { align: "center", color: "c2", size: 11, bg: true });
      pi.stem([flo], [30], { color: "ink3", base: -90, dash: [3, 3] });
      pi.text(flo, 36, "f_LO", { align: "center", color: "ink3", size: 11, bg: true });
      pi.arrow(flo, -70, v.frf, -70, { color: "ink3", width: 1, head: 6 });
      pi.arrow(flo, -70, fim, -70, { color: "ink3", width: 1, head: 6 });
      pi.text((flo + v.frf) / 2, -78, "f_IF", { align: "center", size: 10, color: "ink3" });
      pi.text((flo + fim) / 2, -78, "f_IF", { align: "center", size: 10, color: "ink3" });

      const sumW = v.frf + flo, sumI = fim + flo;
      po.view(0, sumW + 120, -90, 50);
      po.axes({ xlabel: "f [MHz]", ylabel: "dB" });
      po.stem([v.fif], [-6], { color: "c1", base: -90, width: 3 });
      po.stem([v.fif], [v.lim + aIm - 6], { color: "c2", base: -90, width: 1.4 });
      po.text(v.fif, Math.max(-6, v.lim + aIm - 6) + 8, "IF: utile + immagine", { align: "left", dx: 6, color: "ink", size: 11, bg: true });
      po.stem([sumW], [-6], { color: "c1", base: -90, alpha: 0.5 });
      po.stem([sumI], [v.lim + aIm - 6], { color: "c2", base: -90, alpha: 0.5 });
      po.text(sumW, 6, "somme (da filtrare)", { align: "center", size: 10, color: "ink3", bg: true });
      const ci = -(v.lim + aIm);
      W.out(`<div class="kv">
        <div><span>$f_{LO}=f_{RF}-f_{IF}$</span><b>${fmt(flo, 4)} MHz</b></div>
        <div><span>$f_{im}=f_{LO}-f_{IF}$</span><b>${fmt(fim, 4)} MHz</b></div>
        <div><span>distanza utile-immagine</span><b>${fmt(2 * v.fif, 3)} MHz</b></div>
        <div><span>attenuazione del filtro sull'immagine</span><b>${fix(-aIm, 1)} dB</b></div>
        <div><span>utile/immagine alla IF</span><b class="${ci > 15 ? "good" : "bad"}">${fix(ci, 1)} dB</b></div>
      </div><p class="small" style="margin:.35rem 0 0">Alla IF le due righe cadono esattamente sulla stessa frequenza: lì non si possono più separare. Raddoppiare $f_{IF}$ sposta l'immagine al doppio della distanza; con un filtro di terzo ordine l'attenuazione cresce di circa 18 dB per ogni raddoppio.</p>`);
    },
  });

  /* ---------- image rejection ratio ---------- */
  const IRR = (D, e) => {
    const a = 1 + D, c = Math.cos(e);
    const num = 1 + a * a + 2 * a * c, den = 1 + a * a - 2 * a * c;
    return 10 * lg10(num / Math.max(den, 1e-12));
  };
  NB.widget("#w-irr", {
    row: true,
    plots: [
      { height: 250, x: [0, 3], y: [30, 80], title: "IRR contro errore di ampiezza" },
      { height: 250, x: [0, 3], y: [25, 75], title: "IRR contro errore di fase" },
    ],
    controls: [
      { key: "D", label: "Errore di ampiezza $\\Delta$", min: 0, max: 6, step: 0.1, value: 1, unit: "%" },
      { key: "e", label: "Errore di fase $\\varepsilon$", min: 0, max: 3, step: 0.05, value: 1, fmt: (x) => fix(x, 2) + "°" },
    ],
    draw(v, [pa, pp], W) {
      const rad = Math.PI / 180;
      pa.axes({ xlabel: "Δ [%]", ylabel: "IRR [dB]" });
      [0, 1, 2, 3].forEach((eps, i) => {
        pa.fn((x) => Math.min(80, IRR(x / 100, eps * rad)), { color: ["c1", "c3", "c4", "c2"][i], width: 1.8, from: 0.001 });
        pa.text(2.9, Math.min(79, IRR(0.029, eps * rad)) + 1.5, "ε=" + eps + "°", { align: "right", base: "bottom", size: 10, color: ["c1", "c3", "c4", "c2"][i] });
      });
      pp.axes({ xlabel: "ε [°]", ylabel: "IRR [dB]" });
      [0, 2, 4, 6].forEach((d, i) => {
        pp.fn((x) => Math.min(75, IRR(d / 100, x * rad)), { color: ["c1", "c3", "c4", "c2"][i], width: 1.8, from: 0.001 });
        pp.text(2.9, Math.min(74, IRR(d / 100, 2.9 * rad)) + 1.5, "Δ=" + d + "%", { align: "right", base: "bottom", size: 10, color: ["c1", "c3", "c4", "c2"][i] });
      });
      const val = IRR(v.D / 100, v.e * rad);
      if (v.D <= 3) pa.dots([v.D], [Math.min(80, val)], { color: "c6", r: 5 });
      if (v.e <= 3) pp.dots([v.e], [Math.min(75, val)], { color: "c6", r: 5 });
      const approx = 10 * lg10(4 / ((v.D / 100) ** 2 + (v.e * rad) ** 2));
      W.out(`IRR esatto: <span class="big">${isFinite(val) && val < 200 ? fix(val, 1) + " dB" : "∞ (rami perfetti)"}</span> &nbsp; · &nbsp; approssimazione $10\\log\\frac{4}{\\Delta^2+\\varepsilon^2}$: ${isFinite(approx) ? fix(approx, 1) + " dB" : "∞"}. Con le tolleranze reali dei semiconduttori si arriva tipicamente a 30–40 dB.`);
    },
  });

  /* ---------- kTB ---------- */
  NB.widget("#w-ktb", {
    plots: [{ height: 260, x: [1, 1e9], y: [-180, -60], xlog: true }],
    legend: [["c1", "kTB (sorgente a T)"], ["c2", "kTB + NF (riferito all'ingresso del ricevitore)"]],
    controls: [
      { key: "lb", label: "Banda $B$", min: 0, max: 9, step: 0.05, value: 6, fmt: (x) => si(Math.pow(10, x), "Hz", 3) },
      { key: "nf", label: "Cifra di rumore NF", min: 0, max: 15, step: 0.5, value: 6, unit: "dB" },
      { key: "T", label: "Temperatura $T$", min: 50, max: 400, step: 5, value: 290, unit: "K" },
    ],
    draw(v, [p], W) {
      const kT = NB.w2dbm(NB.k * v.T);
      p.axes({ xlabel: "B [Hz]", ylabel: "potenza di rumore [dBm]", xpow: true });
      p.fn((B) => kT + 10 * lg10(B), { color: "c1", width: 2.2 });
      p.fn((B) => kT + 10 * lg10(B) + v.nf, { color: "c2", width: 1.8, dash: [6, 4] });
      const sys = [["GSM", 2e5], ["Bluetooth", 1e6], ["UMTS", 5e6], ["LTE / Wi-Fi", 2e7], ["Wi-Fi 80 MHz", 8e7]];
      sys.forEach(([n, B], i) => {
        p.dots([B], [kT + 10 * lg10(B)], { color: "ink3", r: 3.5 });
        p.text(B, kT + 10 * lg10(B) + (i % 2 ? -9 : 9), n, { align: "center", size: 10, color: "ink3" });
      });
      const B = Math.pow(10, v.lb), Pn = kT + 10 * lg10(B);
      p.dots([B], [Pn], { color: "c6", r: 5 });
      W.out(`<div class="kv">
        <div><span>$kT$</span><b>${fix(kT, 1)} dBm/Hz</b></div>
        <div><span>$10\\log B$</span><b>${fix(10 * v.lb, 1)} dB</b></div>
        <div><span>$kTB$</span><b>${fix(Pn, 1)} dBm = ${si(NB.k * v.T * B, "W")}</b></div>
        <div><span>con NF</span><b>${fix(Pn + v.nf, 1)} dBm</b></div>
      </div>`);
    },
  });

  /* ---------- calcolatore di catena (Friis, IIP3, sensibilità) ---------- */
  const PRESETS = {
    slide5: [["Preselezione", -2, 2, 100], ["LNA", 15, 2, -12], ["Filtro immagine", -6, 6, 100], ["Mixer", 5, 12, 5], ["Filtro di canale", -5, 5, 100]],
    slide6: [["Preselezione", -2, 2, 100], ["LNA", 15, 2, -12], ["Filtro immagine", -6, 6, 100], ["Mixer", 5, 12, 5], ["Filtro di canale", -5, 5, 100], ["Demodulatore (chip)", 32, 39.3, -14.5]],
    wrong: [["Preselezione", -2, 2, 100], ["Mixer", 5, 12, 5], ["Filtro immagine", -6, 6, 100], ["LNA", 15, 2, -12], ["Filtro di canale", -5, 5, 100]],
    bt: [["Filtro", -2, 2, 100], ["LNA", 15, 2, 100], ["Stadio 3", 10, 10, 100], ["Stadio 4", 10, 12, 100], ["Stadio 5", 0, 0, 100]],
  };
  function cascade(st) {
    // st: [{g, nf, ip}] in dB/dBm -> totali in dB/dBm
    let G = 1, F = 0, invP = 0;
    st.forEach((s, i) => {
      const f = undb(s.nf), gp = undb(s.g), P = undb(s.ip); // P in mW
      F += i === 0 ? f : (f - 1) / G;
      invP += G / P;
      G *= gp;
    });
    return { g: db(G), nf: db(F), ip: -db(invP) };
  }
  NB.widget("#w-friis", {
    html: `<div class="table-wrap"><table class="stages"><thead><tr><th>Stadio</th><th>G [dB]</th><th>NF [dB]</th><th>IIP3 [dBm]</th><th>G cumulato</th><th>NF fino a qui</th><th>IIP3 fino a qui</th><th>NF da qui in poi</th><th>IIP3 da qui in poi</th></tr></thead><tbody></tbody></table></div>`,
    plots: [{ height: 210, x: [0, 5], y: [-10, 40], margin: { l: 50, r: 16, t: 14, b: 40 } }],
    legend: [["c1", "guadagno cumulato [dB]"], ["c2", "cifra di rumore della cascata fino a quello stadio [dB]"]],
    controls: [
      { key: "preset", label: "Preset", type: "select", value: "slide5", options: [["slide5", "Level plan delle slide (5 stadi)"], ["slide6", "Slide + chip demodulatore (6 stadi)"], ["wrong", "Errore: mixer prima dell'LNA"], ["bt", "Esercizio 6: catena Bluetooth"]] },
      { key: "lb", label: "Banda del canale $B$", min: 4, max: 8, step: 0.05, value: 5.3, fmt: (x) => si(Math.pow(10, x), "Hz", 3) },
      { key: "snr", label: "SNR richiesto dal demodulatore", min: 0, max: 30, step: 0.5, value: 9, unit: "dB" },
    ],
    init(W) {
      W.state.build = () => {
        const tb = W.el.querySelector(".stages tbody");
        const st = W.state.st;
        tb.innerHTML = st.map((s, i) => `<tr data-i="${i}"><td>${s.name}</td>
          <td><input type="number" step="0.5" data-f="g" value="${s.g}"></td>
          <td><input type="number" step="0.1" data-f="nf" value="${s.nf}"></td>
          <td><input type="number" step="0.5" data-f="ip" value="${s.ip}"></td>
          <td class="calc" data-c="cg"></td><td class="calc" data-c="cnf"></td><td class="calc" data-c="cip"></td><td class="calc dim" data-c="bnf"></td><td class="calc dim" data-c="bip"></td></tr>`).join("") +
          `<tr class="tot"><td>Catena intera</td><td></td><td></td><td></td><td class="calc" data-c="tg"></td><td class="calc" data-c="tnf"></td><td class="calc" data-c="tip"></td><td></td><td></td></tr>`;
        tb.querySelectorAll("input").forEach((inp) => inp.addEventListener("input", () => {
          const i = +inp.closest("tr").dataset.i, val = parseFloat(inp.value);
          if (isFinite(val)) { W.state.st[i][inp.dataset.f] = val; W.update(); }
        }));
      };
      W.state.load = (k) => {
        W.state.st = PRESETS[k].map(([name, g, nf, ip]) => ({ name, g, nf, ip }));
        W.state.preset = k;
        if (k === "bt") { W.set("lb", 6); W.set("snr", 16); }
        W.state.build();
      };
      W.state.load("slide5");
    },
    draw(v, [p], W) {
      if (W.state.preset !== v.preset) W.state.load(v.preset);
      const st = W.state.st, n = st.length;
      const tb = W.el.querySelector(".stages tbody");
      const cg = [0], cnf = [0];
      st.forEach((s, i) => {
        const fw = cascade(st.slice(0, i + 1)), bw = cascade(st.slice(i));
        const row = tb.querySelector(`tr[data-i="${i}"]`);
        if (!row) return;
        row.querySelector('[data-c="cg"]').textContent = fix(fw.g, 1);
        row.querySelector('[data-c="cnf"]').textContent = fix(fw.nf, 2);
        row.querySelector('[data-c="cip"]').textContent = fw.ip > 60 ? "—" : fix(fw.ip, 1);
        row.querySelector('[data-c="bnf"]').textContent = fix(bw.nf, 1);
        row.querySelector('[data-c="bip"]').textContent = bw.ip > 60 ? "—" : fix(bw.ip, 1);
        cg.push(fw.g); cnf.push(fw.nf);
      });
      const tot = cascade(st);
      tb.querySelector('[data-c="tg"]').textContent = fix(tot.g, 1) + " dB";
      tb.querySelector('[data-c="tnf"]').textContent = fix(tot.nf, 2) + " dB";
      tb.querySelector('[data-c="tip"]').textContent = tot.ip > 60 ? "—" : fix(tot.ip, 1) + " dBm";
      const xs = cg.map((_, i) => i);
      const ymin = Math.min(-5, ...cg, ...cnf) - 3, ymax = Math.max(10, ...cg, ...cnf) + 5;
      p.view(-0.2, n + 0.6, ymin, ymax);
      p.axes({ xlabel: "stadio (0 = antenna)", xticks: xs, xfmt: (x) => String(x) });
      p.path(xs, cg, { color: "c1", width: 2.2 });
      p.dots(xs, cg, { color: "c1", r: 3 });
      p.path(xs, cnf, { color: "c2", width: 2.2 });
      p.dots(xs, cnf, { color: "c2", r: 3 });
      st.forEach((s, i) => p.text(i + 1, ymin + 1.5, s.name, { align: "center", base: "bottom", size: 10, color: "ink3" }));
      const nfl = -174 + 10 * v.lb, sens = nfl + tot.nf + v.snr;
      W.out(`<div class="kv">
        <div><span>guadagno totale</span><b>${fix(tot.g, 1)} dB</b></div>
        <div><span>NF totale (Friis)</span><b>${fix(tot.nf, 2)} dB</b></div>
        <div><span>IIP3 totale</span><b>${tot.ip > 60 ? "—" : fix(tot.ip, 1) + " dBm"}</b></div>
        <div><span>OIP3</span><b>${tot.ip > 60 ? "—" : fix(tot.ip + tot.g, 1) + " dBm"}</b></div>
        <div><span>$kTB$</span><b>${fix(nfl, 1)} dBm</b></div>
        <div><span>sensibilità $-174+10\\log B+NF+SNR$</span><b>${fix(sens, 1)} dBm</b></div>
      </div>`);
    },
  });

  /* ---------- amplificatore non lineare ---------- */
  function nlOut(v, a1, a3) {
    // cubico fino al massimo, poi saturazione (come una tanh)
    const vpk = Math.sqrt(a1 / (3 * a3));
    const ymax = a1 * vpk - a3 * vpk * vpk * vpk;
    if (Math.abs(v) >= vpk) return Math.sign(v) * ymax;
    return a1 * v - a3 * v * v * v;
  }
  function fundamental(A, a1, a3, N = 256) {
    let s = 0, h3 = 0;
    for (let i = 0; i < N; i++) {
      const th = (2 * Math.PI * i) / N, y = nlOut(A * Math.cos(th), a1, a3);
      s += y * Math.cos(th); h3 += y * Math.cos(3 * th);
    }
    return { f: (2 * s) / N, h3: (2 * h3) / N };
  }
  NB.widget("#w-nl", {
    row: true,
    plots: [
      { height: 240, x: [-80, 80], y: [-5, 5], title: "caratteristica v_out(v_in)" },
      { height: 240, x: [0, 80], y: [-6, 1], title: "guadagno alla fondamentale [dB]" },
      { height: 200, x: [0, 2], y: [-5, 5], title: "forme d'onda (due periodi)" },
    ],
    legend: [["ink3", "amplificatore ideale α₁v"], ["c1", "amplificatore reale"], ["c2", "approssimazione del 3° ordine"]],
    controls: [
      { key: "A", label: "Ampiezza in ingresso $\\hat v$", min: 1, max: 80, step: 0.5, value: 20, unit: "mV" },
      { key: "a1", label: "$\\alpha_1$", min: 10, max: 100, step: 1, value: 60 },
      { key: "a3", label: "$|\\alpha_3|$ (con segno negativo)", min: 1000, max: 20000, step: 100, value: 5000, unit: "1/V²" },
    ],
    draw(v, [pc, pg, pt], W) {
      const a1 = v.a1, a3 = v.a3, A = v.A / 1000;
      const ymax = a1 * 0.08 * 1.05;
      pc.view(-80, 80, -ymax, ymax);
      pc.axes({ xlabel: "v_in [mV]", ylabel: "v_out [V]" });
      pc.fn((x) => (a1 * x) / 1000, { color: "ink3", width: 1.2, dash: [5, 4] });
      pc.fn((x) => nlOut(x / 1000, a1, a3), { color: "c1", width: 2.2 });
      pc.band(-v.A, v.A, { color: "c4", alpha: 0.1 });
      const a1dB = Math.sqrt((0.145 * a1) / a3) * 1000;
      pg.axes({ xlabel: "ampiezza v̂ [mV]" });
      pg.hline(-1, { color: "c6" });
      pg.fn((x) => 20 * lg10(Math.max(1e-6, Math.abs(1 - (0.75 * a3 * (x / 1000) ** 2) / a1))), { color: "c2", width: 1.4, dash: [5, 4] });
      pg.fn((x) => 20 * lg10(Math.abs(fundamental(x / 1000, a1, a3, 96).f) / (a1 * x / 1000)), { color: "c1", width: 2.2, from: 0.5, samples: 160 });
      if (a1dB < 80) { pg.vline(a1dB, { color: "c6" }); pg.text(a1dB, 0.5, "1 dB: " + fix(a1dB, 1) + " mV", { align: "center", size: 10, color: "c6", bg: true }); }
      const r = fundamental(A, a1, a3);
      const gdb = 20 * lg10(Math.abs(r.f) / (a1 * A));
      pg.dots([v.A], [gdb], { color: "c6", r: 5 });
      const ym = Math.max(a1 * A, 0.05) * 1.25;
      pt.view(0, 2, -ym, ym);
      pt.axes({ xlabel: "t / T" });
      pt.fn((t) => a1 * A * Math.cos(2 * Math.PI * t), { color: "ink3", width: 1.2, dash: [5, 4] });
      pt.fn((t) => nlOut(A * Math.cos(2 * Math.PI * t), a1, a3), { color: "c1", width: 2.2 });
      const hd3 = 20 * lg10(Math.abs(r.h3) / Math.abs(r.f));
      W.out(`<div class="kv">
        <div><span>guadagno lineare $\\alpha_1$</span><b>${fix(a1, 0)} = ${fix(20 * lg10(a1), 1)} dB</b></div>
        <div><span>guadagno effettivo</span><b>${fix(Math.abs(r.f) / A, 1)} (${fix(gdb, 2)} dB)</b></div>
        <div><span>formula $\\alpha_1+\\frac34\\alpha_3\\hat v^2$</span><b>${fix(a1 - 0.75 * a3 * A * A, 1)}</b></div>
        <div><span>$\\hat v_{in,1dB}=\\sqrt{0{,}145|\\alpha_1/\\alpha_3|}$</span><b>${fix(a1dB, 1)} mV</b></div>
        <div><span>3ª armonica</span><b>${fix(hd3, 1)} dBc</b></div>
      </div><p class="small" style="margin:.35rem 0 0">Il modello cubico, oltre il suo massimo, tornerebbe giù: qui l'uscita viene tenuta costante (saturazione), come farebbe la tanh vera. Per ampiezze piccole formula e simulazione coincidono.</p>`);
    },
  });

  /* ---------- due toni ---------- */
  NB.widget("#w-twotone", {
    plots: [
      { height: 220, x: [0, 3000], y: [-140, 20], title: "spettro di uscita completo" },
      { height: 220, x: [930, 960], y: [-140, 20], title: "zoom attorno ai toni" },
    ],
    legend: [["c1", "fondamentali"], ["c2", "IM3 (2f₁−f₂, 2f₂−f₁)"], ["c3", "prodotti del 2° ordine"], ["ink3", "altri prodotti del 3° ordine"], ["c4", "segnale utile"]],
    controls: [
      { key: "v1", label: "Ampiezza tono 1 $\\hat v_1$", min: 0.1, max: 40, step: 0.1, value: 10, unit: "mV" },
      { key: "v2", label: "Ampiezza tono 2 $\\hat v_2$", min: 0.1, max: 40, step: 0.1, value: 10, unit: "mV" },
      { key: "f1", label: "Frequenza $f_1$", min: 930, max: 950, step: 0.5, value: 942.5, fmt: (x) => NB.fix(x, 1) + " MHz" },
      { key: "f2", label: "Frequenza $f_2$", min: 935, max: 955, step: 0.5, value: 945, fmt: (x) => NB.fix(x, 1) + " MHz" },
      { key: "a2", label: "$\\alpha_2$", min: 0, max: 2000, step: 50, value: 0, unit: "1/V" },
      { key: "a3", label: "$|\\alpha_3|$ (negativo)", min: 0, max: 20000, step: 100, value: 5000, unit: "1/V²" },
      { key: "ws", label: "Segnale utile da 10 µV a $2f_2-f_1$", type: "check", value: true },
    ],
    draw(v, [pf, pz], W) {
      const a1 = 60, a2 = v.a2, a3 = -v.a3, x1 = v.v1 / 1000, x2 = v.v2 / 1000, f1 = v.f1, f2 = v.f2;
      const L = [];
      const add = (f, amp, c, lab) => { if (f >= 0 && Math.abs(amp) > 1e-12) L.push({ f, amp: Math.abs(amp), c, lab }); };
      add(0, (a2 / 2) * (x1 * x1 + x2 * x2), "c3", "DC");
      add(Math.abs(f2 - f1), a2 * x1 * x2, "c3", "f₂−f₁");
      add(2 * f1 - f2, 0.75 * a3 * x1 * x1 * x2, "c2", "2f₁−f₂");
      add(f1, a1 * x1 + 0.75 * a3 * x1 ** 3 + 1.5 * a3 * x1 * x2 * x2, "c1", "f₁");
      add(f2, a1 * x2 + 0.75 * a3 * x2 ** 3 + 1.5 * a3 * x1 * x1 * x2, "c1", "f₂");
      add(2 * f2 - f1, 0.75 * a3 * x1 * x2 * x2, "c2", "2f₂−f₁");
      add(2 * f1, (a2 / 2) * x1 * x1, "c3", "2f₁");
      add(f1 + f2, a2 * x1 * x2, "c3", "f₁+f₂");
      add(2 * f2, (a2 / 2) * x2 * x2, "c3", "2f₂");
      add(3 * f1, 0.25 * a3 * x1 ** 3, "ink3", "3f₁");
      add(2 * f1 + f2, 0.75 * a3 * x1 * x1 * x2, "ink3", "2f₁+f₂");
      add(f1 + 2 * f2, 0.75 * a3 * x1 * x2 * x2, "ink3", "f₁+2f₂");
      add(3 * f2, 0.25 * a3 * x2 ** 3, "ink3", "3f₂");
      const fw = 2 * f2 - f1, sig = a1 * 10e-6;
      const dBV = (a) => 20 * lg10(a);
      const draw = (p, labels) => {
        p.axes({ xlabel: "f [MHz]", ylabel: "dBV" });
        if (v.ws) p.stem([fw], [dBV(sig)], { color: "c4", width: 5, base: -140, noDot: true, alpha: 0.6 });
        L.forEach((l) => p.stem([l.f], [dBV(l.amp)], { color: l.c, base: -140, r: 2.5 }));
        if (labels) L.forEach((l) => { if (l.f > p.x0 && l.f < p.x1) p.text(l.f, dBV(l.amp) + 8, l.lab, { align: "center", size: 10, color: l.c === "ink3" ? "ink3" : l.c, bg: true }); });
      };
      const fmax = Math.max(3 * f2 + 100, 400);
      pf.view(0, fmax, -140, 20); draw(pf, false);
      const cx = (f1 + f2) / 2, span = Math.max(4 * Math.abs(f2 - f1), 8);
      pz.view(cx - span, cx + span, -140, 20); draw(pz, true);
      if (v.ws) pz.text(fw, dBV(sig) - 10, "utile", { align: "center", size: 10, color: "c4", bg: true });
      const im = 0.75 * Math.abs(a3) * x1 * x2 * x2;
      const g1 = a1 + 1.5 * a3 * x2 * x2;
      W.out(`<div class="kv">
        <div><span>IM3 a $2f_2-f_1$ = ${fmt(fw, 5)} MHz</span><b>${fmt(im * 1000, 3)} mV (${fix(dBV(im), 1)} dBV)</b></div>
        <div><span>segnale utile in uscita $60\\cdot10\\,\\mu$V</span><b>${fmt(sig * 1000, 3)} mV</b></div>
        <div><span>utile/IM3</span><b class="${dBV(sig / im) > 10 ? "good" : "bad"}">${fix(dBV(sig / im), 1)} dB</b></div>
        <div><span>guadagno al tono 1 (desens.)</span><b>${fix(g1, 1)} (${fix(20 * lg10(Math.abs(g1) / a1), 2)} dB)</b></div>
      </div><p class="small" style="margin:.35rem 0 0">Prova a dimezzare $\\hat v_2$: l'IM3 a $2f_2-f_1$ scende di 12 dB (va con $\\hat v_2^2$), quello a $2f_1-f_2$ di 6 dB. Con $\\alpha_2\\neq0$ compaiono anche i prodotti del secondo ordine, lontani dal canale.</p>`);
    },
  });

  /* ---------- compressione contro desensibilizzazione ---------- */
  NB.widget("#w-desens", {
    plots: [{ height: 250, x: [-30, -4], y: [-4, 0.5] }],
    legend: [["c1", "compressione (un tono)"], ["c2", "desensibilizzazione (segnale debole + bloccante)"]],
    controls: [
      { key: "ip", label: "IIP3 del blocco", min: -30, max: 20, step: 1, value: -10, unit: "dBm" },
      { key: "pb", label: "Potenza del segnale forte", min: -40, max: 16, step: 0.5, value: -26, unit: "dBm" },
    ],
    draw(v, [p], W) {
      const r = (P) => undb(P - v.ip); // P/P_IP3
      p.view(v.ip - 30, v.ip - 4, -4, 0.5);
      p.axes({ xlabel: "potenza in ingresso del segnale forte [dBm]", ylabel: "variazione di guadagno [dB]" });
      p.hline(-1, { color: "c6" });
      p.fn((P) => 20 * lg10(Math.max(1e-6, 1 - r(P))), { color: "c1", width: 2.2 });
      p.fn((P) => 20 * lg10(Math.max(1e-6, 1 - 2 * r(P))), { color: "c2", width: 2.2 });
      const p1 = v.ip - 9.64, pd = p1 - 3.01;
      p.vline(p1, { color: "c1" }); p.vline(pd, { color: "c2" });
      p.text(p1, 0.3, "P1dB", { align: "center", color: "c1", size: 11, bg: true });
      p.text(pd, 0.3, "P1dB − 3 dB", { align: "center", color: "c2", size: 11, bg: true });
      const gc = 20 * lg10(Math.max(1e-6, 1 - r(v.pb))), gd = 20 * lg10(Math.max(1e-6, 1 - 2 * r(v.pb)));
      if (v.pb > p.x0 && v.pb < p.x1) { p.dots([v.pb], [gc], { color: "c1", r: 4 }); p.dots([v.pb], [gd], { color: "c2", r: 4 }); }
      W.out(`P1dB = IIP3 − 9,6 dB = <b>${fix(p1, 1)} dBm</b>; punto di desensibilizzazione a 1 dB = <b>${fix(pd, 1)} dBm</b>. Con il segnale forte a ${fix(v.pb, 1)} dBm: compressione ${fix(gc, 2)} dB, guadagno visto dal segnale debole ${fix(gd, 2)} dB.`);
    },
  });

  /* ---------- Pout contro Pin, IP3 ---------- */
  NB.widget("#w-ip3", {
    plots: [{ height: 320, x: [-70, 20], y: [-130, 50] }],
    legend: [["c1", "fondamentale (pendenza 1)"], ["c2", "IM3 per tono (pendenza 3)"], ["ink3", "estrapolazioni"]],
    controls: [
      { key: "g", label: "Guadagno $G$", min: 0, max: 30, step: 1, value: 15, unit: "dB" },
      { key: "ip", label: "IIP3", min: -30, max: 15, step: 0.5, value: -10, unit: "dBm" },
      { key: "pin", label: "Potenza di prova per tono", min: -70, max: 10, step: 0.5, value: -40, unit: "dBm" },
    ],
    draw(v, [p], W) {
      const G = v.g, ip = v.ip;
      p.view(ip - 70, ip + 25, ip + G - 120, ip + G + 25);
      p.axes({ xlabel: "P_in [dBm]", ylabel: "P_out [dBm]" });
      const nf = ip + G - 110;
      p.hband(p.y0, nf, { color: "ink3", alpha: 0.08 });
      p.text(p.x0 + 2, nf - 4, "rumore dell'analizzatore", { size: 10, color: "ink3" });
      p.fn((P) => P + G, { color: "ink3", width: 1.2, dash: [6, 4] });
      p.fn((P) => 3 * P - 2 * ip + G, { color: "ink3", width: 1.2, dash: [6, 4] });
      // fondamentale con compressione (modello cubico, saturato oltre il massimo)
      const xsat = ip - 10 * lg10(3);
      const fund = (P) => { const x = undb(Math.min(P, xsat) - ip); return Math.min(P, xsat) + G + 20 * lg10(1 - x); };
      p.fn(fund, { color: "c1", width: 2.4 });
      p.fn((P) => Math.max(3 * P - 2 * ip + G, nf), { color: "c2", width: 2.4, to: ip });
      p.dots([ip], [ip + G], { color: "c6", r: 5 });
      p.text(ip, ip + G + 7, "IP3", { align: "right", dx: -6, color: "c6", bold: true, bg: true });
      const p1 = ip - 9.64;
      p.dots([p1], [fund(p1)], { color: "c4", r: 4 });
      p.text(p1, fund(p1) - 8, "P1dB", { align: "left", dx: 6, color: "c4", size: 11, bg: true });
      p.vline(ip, { color: "c6", dash: [2, 4] });
      p.hline(ip + G, { color: "c6", dash: [2, 4] });
      const pf = fund(v.pin), pim = 3 * v.pin - 2 * ip + G;
      p.dots([v.pin, v.pin], [pf, Math.max(pim, nf)], { color: "ink", r: 4 });
      p.path([v.pin, v.pin], [Math.max(pim, nf), pf], { color: "ink", width: 1.2 });
      const dP = pf - pim;
      W.out(`<div class="kv">
        <div><span>fondamentale in uscita</span><b>${fix(pf, 1)} dBm</b></div>
        <div><span>IM3 in uscita</span><b>${fix(pim, 1)} dBm${pim < nf ? " (sotto il rumore: non misurabile)" : ""}</b></div>
        <div><span>distanza $\\mathrm{dB}(P_{\\omega_1})-\\mathrm{dB}(P_{2\\omega_1-\\omega_2})$</span><b>${fix(dP, 1)} dB</b></div>
        <div><span>IIP3 stimato $=P_{in}+\\text{distanza}/2$</span><b>${fix(v.pin + dP / 2, 1)} dBm</b></div>
        <div><span>OIP3 = IIP3 + G</span><b>${fix(ip + G, 1)} dBm</b></div>
        <div><span>P1dB ≈ IIP3 − 9,6</span><b>${fix(p1, 1)} dBm</b></div>
      </div><p class="small" style="margin:.35rem 0 0">La misura è corretta solo nella zona lineare: se alzi troppo la potenza di prova la fondamentale si comprime e la stima dell'IIP3 sbaglia; se la abbassi troppo l'IM3 sparisce sotto il rumore dello strumento.</p>`);
    },
  });
})();
