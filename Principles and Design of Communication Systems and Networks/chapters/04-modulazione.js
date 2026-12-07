/* Capitolo 04: modulazione, trasmissione, ricezione — widget */
(function () {
  const { fmt, fix } = NB;
  const PI = Math.PI;

  /* ------------------------------------------------------------ */
  /* Helper locali                                                 */
  /* ------------------------------------------------------------ */
  // spettro raised cosine (T = 1): 1 nella banda piatta, raccordo a coseno, 0 oltre
  function Prc(f, a) {
    const x = Math.abs(f), f1 = (1 - a) / 2, f2 = (1 + a) / 2;
    if (x <= f1) return 1;
    if (x > f2) return 0;
    return 0.5 * (1 + Math.cos((PI / a) * (x - f1)));
  }
  // impulso raised cosine in forma chiusa (t in unità di T)
  function rc(t, a) {
    if (Math.abs(t) < 1e-9) return 1;
    if (a > 0 && Math.abs(Math.abs(2 * a * t) - 1) < 1e-7) return (PI / 4) * NB.sinc(1 / (2 * a));
    return (NB.sinc(t) * Math.cos(PI * a * t)) / (1 - (2 * a * t) ** 2);
  }
  // impulso da uno spettro reale e pari G(f): g(t) = 2 ∫_0^fmax G(f) cos(2π f t) df
  const pulseCache = {};
  function pulseTable(type, a) {
    const key = type + ":" + a.toFixed(3);
    if (pulseCache[key]) return pulseCache[key];
    const OS = 32, L = 8; // campioni per simbolo, semi-durata in simboli
    const n = 2 * L * OS + 1, tab = new Float64Array(n);
    let G;
    if (type === "rc") G = (f) => Prc(f, Math.max(a, 1e-3));
    else if (type === "rrc") G = (f) => Math.sqrt(Prc(f, Math.max(a, 1e-3)));
    else if (type === "rcrc") G = (f) => Prc(f, Math.max(a, 1e-3)) ** 2;
    if (type === "tri") {
      for (let i = 0; i < n; i++) { const t = (i - L * OS) / OS; tab[i] = Math.max(0, 1 - Math.abs(t)); }
    } else {
      const fmax = (1 + Math.max(a, 1e-3)) / 2, K = 500, df = fmax / K;
      const Gs = []; for (let j = 0; j < K; j++) Gs.push(G((j + 0.5) * df));
      for (let i = 0; i < n; i++) {
        const t = (i - L * OS) / OS;
        let s = 0;
        for (let j = 0; j < K; j++) s += Gs[j] * Math.cos(2 * PI * (j + 0.5) * df * t);
        tab[i] = 2 * s * df;
      }
      if (type === "rcrc") { const g0 = tab[L * OS]; for (let i = 0; i < n; i++) tab[i] /= g0; }
    }
    const obj = { OS, L, tab, at: (t) => { const x = t * OS + L * OS; if (x < 0 || x > n - 1) return 0; const i = Math.floor(x), fr = x - i; return i + 1 < n ? tab[i] * (1 - fr) + tab[i + 1] * fr : tab[i]; } };
    pulseCache[key] = obj;
    return obj;
  }
  const gray = (i) => i ^ (i >> 1);
  const bin = (x, n) => x.toString(2).padStart(n, "0");
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));

  /* ------------------------------------------------------------ */
  /* Spettro banda base → banda passante                           */
  /* ------------------------------------------------------------ */
  NB.widget("#w-spectrum", {
    plots: [
      { height: 170, x: [-12, 12], y: [0, 1.7], title: "|S(f)|: inviluppo complesso (banda base)" },
      { height: 190, x: [-12, 12], y: [0, 1.7], title: "|S_BP(f)|: segnale reale trasmesso" },
    ],
    legend: [["c1", "copia a +f₀: S(f − f₀)"], ["c2", "copia a −f₀: S*(−f − f₀)"]],
    controls: [
      { key: "f0", label: "Frequenza portante $f_0$", min: 3, max: 9, step: 0.5, value: 6, unit: "Hz (scala arbitraria)" },
      { key: "W", label: "Larghezza di banda $W$", min: 1, max: 5, step: 0.25, value: 3 },
      { key: "as", label: "Asimmetria dello spettro di $s(t)$", min: -0.8, max: 0.8, step: 0.05, value: 0.5 },
    ],
    draw(v, [pb, pp], W) {
      const S = (f) => {
        if (Math.abs(f) > v.W / 2) return 0;
        const win = Math.cos((PI * f) / v.W) ** 0.6;
        return win * (1 + (v.as * f) / (v.W / 2));
      };
      pb.axes({ xlabel: "f" });
      pb.band(-v.W / 2, v.W / 2, { color: "c4", alpha: 0.08 });
      pb.fn(S, { color: "c1", width: 2.2, fillTo: 0, fillAlpha: 0.15, samples: 800 });
      pb.text(-v.W / 2, 1.55, "−W/2", { align: "center", size: 11, color: "ink3" });
      pb.text(v.W / 2, 1.55, "W/2", { align: "center", size: 11, color: "ink3" });
      pp.axes({ xlabel: "f" });
      const k = 1 / Math.SQRT2;
      pp.fn((f) => k * S(f - v.f0), { color: "c1", width: 2.2, fillTo: 0, fillAlpha: 0.15, samples: 900 });
      pp.fn((f) => k * S(-f - v.f0), { color: "c2", width: 2.2, fillTo: 0, fillAlpha: 0.15, samples: 900 });
      pp.vline(v.f0); pp.vline(-v.f0);
      pp.text(v.f0, 1.55, "+f₀", { align: "center", color: "c1", size: 12, bg: true });
      pp.text(-v.f0, 1.55, "−f₀", { align: "center", color: "c2", size: 12, bg: true });
      const overlap = v.f0 < v.W / 2;
      W.out(`Le due copie hanno altezza $1/\\sqrt2$ volte quella in banda base. La copia a $-f_0$ è lo specchio di quella a $+f_0$: è il prezzo per avere un segnale fisico reale.${overlap ? ' <span class="bad">Con $f_0 &lt; W/2$ le copie si sovrappongono: il segnale non è più "passa-banda" e l\'inviluppo complesso non si ricostruisce.</span>' : ""}`);
    },
  });

  /* ------------------------------------------------------------ */
  /* Il fattore √2                                                 */
  /* ------------------------------------------------------------ */
  NB.widget("#w-sqrt2", {
    plots: [{ height: 220, x: [-1, 1], y: [-1.6, 1.6] }],
    legend: [["ink3", "inviluppo ±x(t)"], ["c1", "segnale modulato y(t)"]],
    controls: [
      { key: "fc", label: "Frequenza portante $f_c$", min: 0.5, max: 25, step: 0.5, value: 10, unit: "cicli per unità di tempo" },
      { key: "sc", label: "Portante scalata ($\\sqrt2\\cos$)", type: "check", value: false },
    ],
    draw(v, [p], W) {
      const s = 0.28, x = (t) => Math.exp(-((t / s) ** 2));
      const k = v.sc ? Math.SQRT2 : 1;
      const y = (t) => k * x(t) * Math.cos(2 * PI * v.fc * t);
      p.axes({ xlabel: "t", ny: 4 });
      p.fn(x, { color: "ink3", width: 1, dash: [4, 4] });
      p.fn((t) => -x(t), { color: "ink3", width: 1, dash: [4, 4] });
      p.fn(y, { color: "c1", width: 1.8, samples: 2000 });
      let Ex = 0, Ey = 0, I2 = 0; const N = 6000, a = -2.5, b = 2.5, dt = (b - a) / N;
      for (let i = 0; i < N; i++) { const t = a + (i + 0.5) * dt, xx = x(t); Ex += xx * xx * dt; Ey += y(t) ** 2 * dt; I2 += xx * xx * Math.cos(4 * PI * v.fc * t) * dt; }
      const half = (k * k) / 2;
      W.out(`<div class="kv"><div><span>$E_x$</span><b>${fmt(Ex, 4)}</b></div><div><span>$E_y$</span><b>${fmt(Ey, 4)}</b></div><div><span>$E_y/E_x$</span><b>${fmt(Ey / Ex, 4)}</b></div><div><span>termine a $2f_c$</span><b>${fmt(half * I2, 3)}</b></div></div>
      <p class="small" style="margin:.4rem 0 0">${v.sc ? "Con $\\sqrt2\\cos$ l'energia si conserva: $E_y \\approx E_x$." : "Con $\\cos$ semplice l'energia si dimezza: $E_y \\approx E_x/2$."} Il termine a $2f_c$ è trascurabile finché la portante fa molti cicli dentro l'impulso.</p>`);
    },
  });

  /* ------------------------------------------------------------ */
  /* Modulatore IQ                                                 */
  /* ------------------------------------------------------------ */
  const qam16lvl = { "00": -3, "01": -1, "11": 1, "10": 3 };
  NB.widget("#w-iqmod", {
    plots: [
      { height: 190, x: [0, 8], y: [-3.8, 3.8], title: "componenti in banda base" },
      { height: 200, x: [0, 8], y: [-5.6, 5.6], title: "segnale trasmesso u_BP(t)" },
    ],
    legend: [["c1", "u_I(t)"], ["c2", "u_Q(t)"], ["c3", "u_BP(t) = √2 [u_I cos − u_Q sin]"]],
    controls: [
      { key: "bits", label: "Bit da trasmettere", type: "text", value: "0011100100101101" },
      { key: "mod", label: "Modulazione", type: "select", options: [["qpsk", "QPSK (2 bit/simbolo)"], ["qam16", "16-QAM (4 bit/simbolo)"]], value: "qpsk" },
      { key: "pulse", label: "Impulso $g_T$", type: "select", options: [["rect", "rettangolare"], ["rc", "raised cosine, α = 0,5"]], value: "rect" },
      { key: "cyc", label: "Cicli di portante per simbolo", min: 1, max: 8, step: 1, value: 3 },
    ],
    draw(v, [pb, pp], W) {
      const bits = (v.bits || "").replace(/[^01]/g, "");
      const bps = v.mod === "qpsk" ? 2 : 4;
      const syms = [];
      for (let i = 0; i < bits.length && syms.length < 12; i += bps) {
        const g = bits.slice(i, i + bps).padEnd(bps, "0");
        if (v.mod === "qpsk") syms.push({ b: g, I: g[0] === "0" ? 1 : -1, Q: g[1] === "0" ? 1 : -1 });
        else syms.push({ b: g, I: qam16lvl[g.slice(0, 2)], Q: qam16lvl[g.slice(2, 4)] });
      }
      const N = Math.max(1, syms.length);
      pb.view(0, N); pp.view(0, N);
      const u = (t, key) => {
        if (v.pulse === "rect") { const k = Math.floor(t); return k >= 0 && k < N ? syms[k][key] : 0; }
        let s = 0; for (let k = 0; k < N; k++) s += syms[k][key] * rc(t - k - 0.5, 0.5); return s;
      };
      pb.axes({ xlabel: "t / T", nx: N, ny: 4 });
      pp.axes({ xlabel: "t / T", nx: N, ny: 4 });
      for (let k = 0; k <= N; k++) { pb.vline(k, { color: "rule", dash: [2, 3] }); pp.vline(k, { color: "rule", dash: [2, 3] }); }
      syms.forEach((s, k) => pb.text(k + 0.5, 3.35, s.b, { align: "center", font: "mono", size: 11, color: "ink2" }));
      pb.fn((t) => u(t, "I"), { color: "c1", width: 2.2, samples: 1600 });
      pb.fn((t) => u(t, "Q"), { color: "c2", width: 2.2, samples: 1600 });
      const c = v.cyc;
      pp.fn((t) => Math.SQRT2 * (u(t, "I") * Math.cos(2 * PI * c * t) - u(t, "Q") * Math.sin(2 * PI * c * t)), { color: "c3", width: 1.6, samples: 3000 });
      if (v.pulse === "rect") pp.fn((t) => Math.SQRT2 * Math.hypot(u(t, "I"), u(t, "Q")), { color: "ink3", width: 1, dash: [4, 4], samples: 1600 });
      W.out(`Simboli: ${syms.map((s) => `$${s.I}${s.Q >= 0 ? "+" : "-"}${Math.abs(s.Q)}j$`).join(", ")}. ${v.mod === "qpsk" && v.pulse === "rect" ? "Con impulso rettangolare la QPSK ha inviluppo costante (tratteggio): cambia solo la fase, con salti netti ai confini dei simboli." : v.pulse === "rc" ? "Con il raised cosine i salti spariscono, ma l'ampiezza oscilla anche per la QPSK: l'inviluppo non è più costante." : "Nella 16-QAM cambiano sia l'ampiezza sia la fase da un simbolo all'altro."}`);
    },
  });

  /* ------------------------------------------------------------ */
  /* Esploratore di costellazioni                                  */
  /* ------------------------------------------------------------ */
  function constellation(name) {
    const pts = [], lab = [];
    const square = (M) => {
      const L = Math.sqrt(M), nb = Math.log2(L);
      for (let i = 0; i < L; i++) for (let q = 0; q < L; q++) { pts.push([2 * i - (L - 1), 2 * q - (L - 1)]); lab.push(bin(gray(i), nb) + bin(gray(q), nb)); }
    };
    const psk = (M) => {
      const r = 1 / Math.sin(PI / M), nb = Math.log2(M);
      for (let i = 0; i < M; i++) { pts.push([r * Math.cos((2 * PI * i) / M), r * Math.sin((2 * PI * i) / M)]); lab.push(bin(gray(i), nb)); }
    };
    if (name === "bpsk") { pts.push([-1, 0], [1, 0]); lab.push("0", "1"); }
    else if (name === "qpsk") square(4);
    else if (name === "8psk") psk(8);
    else if (name === "16psk") psk(16);
    else if (name === "16qam") square(16);
    else if (name === "64qam") square(64);
    else if (name === "8qamr") { for (let i = 0; i < 4; i++) for (let q = 0; q < 2; q++) { pts.push([2 * i - 3, 2 * q - 1]); lab.push(bin(gray(i), 2) + q); } }
    else if (name === "8qams") {
      const a = Math.SQRT2, b = 1 + Math.sqrt(3); // con distanza minima A = 2
      for (let i = 0; i < 4; i++) { pts.push([a * Math.cos(PI / 4 + (i * PI) / 2), a * Math.sin(PI / 4 + (i * PI) / 2)]); lab.push(bin(i, 3)); }
      for (let i = 0; i < 4; i++) { pts.push([b * Math.cos((i * PI) / 2), b * Math.sin((i * PI) / 2)]); lab.push(bin(4 + i, 3)); }
    }
    return { pts, lab };
  }
  const nearest = (pts, x, y) => { let bi = 0, bd = Infinity; for (let i = 0; i < pts.length; i++) { const d = (pts[i][0] - x) ** 2 + (pts[i][1] - y) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; };

  NB.widget("#w-const", {
    plots: [{ height: 400, x: [-4, 4], y: [-4, 4], equal: true, margin: { l: 40, r: 12, t: 12, b: 30 } }],
    legend: [["c1", "simboli dell'alfabeto"], ["c3", "ricevuti, decisi bene"], ["c6", "ricevuti, decisi male"]],
    controls: [
      { key: "mod", label: "Costellazione", type: "select", value: "16qam", options: [
        ["bpsk", "BPSK (M = 2)"], ["qpsk", "QPSK = 4-QAM"], ["8psk", "8-PSK"], ["8qams", "8-QAM a stella (esercitazione 3)"], ["8qamr", "8-QAM rettangolare (tabella slide)"],
        ["16psk", "16-PSK"], ["16qam", "16-QAM"], ["64qam", "64-QAM"]] },
      { key: "esn0", label: "$E_s/N_0$", min: 0, max: 30, step: 0.5, value: 16, unit: "dB" },
      { key: "lab", label: "Mostra le etichette binarie", type: "check", value: true },
      { type: "button", label: "Nuovo rumore", onClick: (W) => { W.state.seed = (W.state.seed || 1) + 1; } },
    ],
    draw(v, [p], W) {
      const { pts, lab } = constellation(v.mod);
      const M = pts.length;
      const Es = pts.reduce((s, q) => s + q[0] * q[0] + q[1] * q[1], 0) / M;
      let dmin = Infinity; for (let i = 0; i < M; i++) for (let j = i + 1; j < M; j++) dmin = Math.min(dmin, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]));
      const ext = Math.max(...pts.map((q) => Math.max(Math.abs(q[0]), Math.abs(q[1])))) + 1.6;
      p.view(-ext, ext, -ext, ext);
      p.axes({ xlabel: "I", ylabel: "Q", nx: 6, ny: 6 });
      // confini di decisione
      const c = p.ctx, step = 3;
      c.save(); c.fillStyle = NB.alpha(NB.color("ink3"), 0.55);
      const cols = Math.floor(p.pw / step), rows = Math.floor(p.ph / step);
      let prevRow = null;
      for (let r = 0; r < rows; r++) {
        const row = new Int16Array(cols);
        for (let q = 0; q < cols; q++) {
          const px = p.m.l + q * step, py = p.m.t + r * step;
          row[q] = nearest(pts, p.invX(px), p.invY(py));
          if ((q > 0 && row[q] !== row[q - 1]) || (prevRow && prevRow[q] !== row[q])) c.fillRect(px, py, 1.3, 1.3);
        }
        prevRow = row;
      }
      c.restore();
      // simulazione
      const rnd = NB.rng(1000 + (W.state.seed || 1));
      const N0 = Es / NB.undb(v.esn0), sd = Math.sqrt(N0 / 2);
      const Ns = 2000; let err = 0;
      const okx = [], oky = [], bx = [], by = [];
      for (let i = 0; i < Ns; i++) {
        const k = Math.floor(rnd() * M) % M;
        const x = pts[k][0] + sd * rnd.n(), y = pts[k][1] + sd * rnd.n();
        const d = nearest(pts, x, y);
        if (d !== k) { err++; bx.push(x); by.push(y); } else if (i < 1200) { okx.push(x); oky.push(y); }
      }
      p.dots(okx, oky, { color: "c3", r: 1.5, alpha: 0.45 });
      p.dots(bx, by, { color: "c6", r: 2, alpha: 0.85 });
      p.dots(pts.map((q) => q[0]), pts.map((q) => q[1]), { color: "c1", r: 4.5 });
      if (v.lab && M <= 16) pts.forEach((q, i) => p.text(q[0], q[1], lab[i], { align: "center", base: "bottom", dy: -6, font: "mono", size: 10.5, color: "ink", bg: true }));
      const ser = err / Ns;
      W.out(`<div class="kv">
        <div><span>$M$</span><b>${M} (${Math.log2(M)} bit/simbolo)</b></div>
        <div><span>$\\sigma_A^2 = E_s$</span><b>${fmt(Es, 4)} (${fix(NB.db(Es), 2)} dB)</b></div>
        <div><span>$d_{\\min}$</span><b>${fmt(dmin, 3)}</b></div>
        <div><span>$d_{\\min}^2/E_s$</span><b>${fmt((dmin * dmin) / Es, 3)}</b></div>
        <div><span>SER simulato</span><b>${err === 0 ? "&lt; " + fmt(1 / Ns, 2) : fmt(ser, 3)}</b></div>
      </div><p class="small" style="margin:.4rem 0 0">$d_{\\min}^2/E_s$ misura l'efficienza in potenza: più è grande, più i simboli sono distanti a parità di energia, meno errori a parità di $E_s/N_0$. ${v.mod === "8qams" ? "8-QAM a stella: $E_s = 1{,}183\\,A^2$ con $A=2$ → 4,73. La 8-PSK ha 6,83: 1,6 dB in più." : v.mod === "8psk" ? "8-PSK: $E_s = A^2/(2-\\sqrt2) = 1{,}707A^2$ → 6,83 con $A = 2$. Confronta con la 8-QAM a stella." : ""}</p>`);
    },
  });

  /* ------------------------------------------------------------ */
  /* Energia dell'alfabeto in funzione dei bit per simbolo         */
  /* ------------------------------------------------------------ */
  const sigTab = [[1, 1], [2, 2], [3, 6], [4, 10], [5, 20], [6, 42], [7, 82], [8, 170]];
  NB.widget("#w-alpha", {
    plots: [{ height: 230, x: [0.4, 8.6], y: [-1, 24] }],
    controls: [{ key: "n", label: "Bit per simbolo $n$", min: 1, max: 8, step: 1, value: 4 }],
    draw(v, [p], W) {
      p.axes({ xlabel: "bit per simbolo n", ylabel: "σ_A² [dB]", xticks: [1, 2, 3, 4, 5, 6, 7, 8] });
      sigTab.forEach(([n, s]) => p.rect(n - 0.32, 0, n + 0.32, NB.db(s), { color: n === v.n ? "c2" : "c1", fillAlpha: n === v.n ? 0.55 : 0.25 }));
      p.fn((n) => NB.db((2 / 3) * (2 ** n - 1)), { color: "ink3", width: 1.2, dash: [4, 4], from: 1, to: 8.4 });
      p.text(5.6, 21, "tratteggio: 2(M−1)/3", { size: 11, color: "ink3" });
      const s = sigTab[v.n - 1][1];
      W.out(`$n = ${v.n}$, $M = ${2 ** v.n}$: $\\sigma_A^2 = ${s}$ = ${fix(NB.db(s), 1)} dB. Rispetto alla QPSK (2 bit/simbolo) porti ${fix(v.n / 2, 1)}× i bit nella stessa banda, ma servono ${fix(NB.db(s / 2), 1)} dB (×${fmt(s / 2, 3)}) di potenza in più per la stessa distanza minima.`);
    },
  });

  /* ------------------------------------------------------------ */
  /* M-PAM: probabilità di errore                                  */
  /* ------------------------------------------------------------ */
  const PeP = (M, snrdb) => ((2 * (M - 1)) / M) * NB.Q(Math.sqrt((3 * NB.undb(snrdb)) / (M * M - 1)));
  NB.widget("#w-pam", {
    plots: [{ height: 260, x: [0, 32], y: [1e-7, 1], ylog: true }],
    legend: [["c1", "M = 2"], ["c2", "M = 4"], ["c3", "M = 8"], ["c4", "M = 16"]],
    controls: [
      { key: "snr", label: "SNR $E_s/\\sigma_n^2$", min: 0, max: 32, step: 0.5, value: 14, unit: "dB" },
      { key: "M", label: "M evidenziato", type: "select", options: [[2, "2"], [4, "4"], [8, "8"], [16, "16"]], value: 4 },
    ],
    draw(v, [p], W) {
      p.axes({ xlabel: "SNR [dB]", ylabel: "P_e" });
      [[2, "c1"], [4, "c2"], [8, "c3"], [16, "c4"]].forEach(([M, c]) => p.fn((s) => PeP(M, s), { color: c, width: M === v.M ? 2.8 : 1.4 }));
      const pe = PeP(v.M, v.snr);
      p.vline(v.snr);
      if (pe > 1e-7) p.dots([v.snr], [pe], { color: "ink", r: 5 });
      const d2s = Math.sqrt((3 * NB.undb(v.snr)) / (v.M * v.M - 1));
      W.out(`$M = ${v.M}$: $\\dfrac{d}{2\\sigma_n} = \\sqrt{\\dfrac{3\\,\\mathrm{SNR}}{M^2-1}} = ${fix(d2s, 2)}$, $\\;P_e = ${fix((2 * (v.M - 1)) / v.M, 3)}\\cdot Q(${fix(d2s, 2)}) = ${fmt(pe, 3)}$. Ogni raddoppio di $M$ sposta la curva a destra di circa 6 dB.`);
    },
  });

  /* ------------------------------------------------------------ */
  /* Impulsi di Nyquist                                            */
  /* ------------------------------------------------------------ */
  NB.widget("#w-nyq", {
    plots: [
      { height: 240, x: [-4, 6], y: [-1.5, 1.6], title: "tempo (in unità di T)" },
      { height: 170, x: [-1.2, 1.2], y: [0, 1.25], title: "spettro (frequenza × T)" },
    ],
    legend: [["c1", "impulso simbolo 0 (+1)"], ["c2", "simbolo 1 (−1)"], ["c3", "simbolo 2 (+1)"], ["ink", "somma (segnale)"]],
    controls: [
      { key: "a", label: "Roll-off $\\alpha$", min: 0, max: 1, step: 0.05, value: 0.35 },
      { key: "type", label: "Impulso", type: "select", options: [["rc", "raised cosine (di Nyquist)"], ["rrc", "root raised cosine (da solo NON di Nyquist)"]], value: "rc" },
    ],
    draw(v, [pt, pf], W) {
      const g = v.type === "rc" ? (t) => rc(t, v.a) : (() => { const tb = pulseTable("rrc", v.a); const g0 = tb.at(0); return (t) => tb.at(t) / g0; })();
      const syms = [1, -1, 1];
      pt.axes({ ny: 4 });
      for (let k = -4; k <= 6; k++) pt.vline(k, { color: "rule", dash: [2, 3] });
      syms.forEach((s, k) => pt.fn((t) => s * g(t - k), { color: ["c1", "c2", "c3"][k], width: 1.4, samples: 900 }));
      pt.fn((t) => syms.reduce((acc, s, k) => acc + s * g(t - k), 0), { color: "ink", width: 2.4, samples: 900 });
      pt.dots([0, 1, 2], syms.map((s, k) => syms.reduce((acc, s2, j) => acc + s2 * g(k - j), 0)), { color: "c4", r: 5 });
      // ISI residua
      let isi = 0; for (let k = 1; k <= 8; k++) isi = Math.max(isi, Math.abs(g(k)));
      pf.axes({ xticks: [-1, -0.5, 0, 0.5, 1] });
      const P = v.type === "rc" ? (f) => Prc(f, Math.max(v.a, 1e-4)) : (f) => Math.sqrt(Prc(f, Math.max(v.a, 1e-4)));
      pf.fn(P, { color: "c1", width: 2.2, fillTo: 0, fillAlpha: 0.15, samples: 900 });
      const f1 = (1 - v.a) / 2, f2 = (1 + v.a) / 2;
      [f1, -f1].forEach((x) => pf.vline(x, { color: "c3" }));
      [f2, -f2].forEach((x) => pf.vline(x, { color: "c2" }));
      pf.text(f2, 1.15, "(1+α)/2T", { align: "center", color: "c2", size: 11, bg: true });
      if (v.a > 0.08) pf.text(-f1, 1.15, "(1−α)/2T", { align: "center", color: "c3", size: 11, bg: true });
      W.out(`Banda occupata: $B = (1+\\alpha)/2T = ${fix(f2, 3)}/T$, cioè ${Math.round(v.a * 100)}% in più del minimo $1/2T$. Massimo valore dell'impulso negli altri istanti $kT$: <b>${fmt(isi, 2)}</b> ${isi < 1e-3 ? '<span class="good">(zero: niente ISI)</span>' : '<span class="bad">(non zero: ISI se si campiona direttamente)</span>'}.`);
    },
  });

  /* ------------------------------------------------------------ */
  /* Diagramma a occhio                                            */
  /* ------------------------------------------------------------ */
  NB.widget("#w-eye", {
    row: true,
    plots: [
      { height: 300, x: [-1, 1], y: [-2, 2], title: "occhio (2 simboli)" },
      { height: 300, x: [0, 100], y: [-2, 2], title: "valori campionati in τ" },
    ],
    controls: [
      { key: "flt", label: "Filtraggio complessivo", type: "select", value: "rc", options: [
        ["rc", "RRC in TX + RRC in RX = raised cosine"], ["rcrc", "RC in TX + RC in RX (errore dell'eserc. 5)"], ["tri", "rettangolo + filtro adattato (triangolo)"]] },
      { key: "a", label: "Roll-off $\\alpha$", min: 0.05, max: 1, step: 0.05, value: 0.35 },
      { key: "snr", label: "SNR", min: 5, max: 40, step: 1, value: 30, unit: "dB" },
      { key: "lv", label: "Livelli", type: "select", options: [[2, "2 (±1)"], [4, "4 (±1, ±3)"]], value: 2 },
      { key: "tau", label: "Istante di campionamento $\\tau$", min: -0.5, max: 0.5, step: 0.02, value: 0, fmt: (x) => fix(x, 2) + " T" },
      { type: "button", label: "Nuovi simboli", onClick: (W) => { W.state.seed = (W.state.seed || 3) + 1; } },
    ],
    draw(v, [pe, ps], W) {
      const tb = pulseTable(v.flt, v.flt === "tri" ? 0 : v.a), OS = tb.OS, L = tb.L;
      const rnd = NB.rng(50 + (W.state.seed || 3));
      const Ns = 116, lv = +v.lv;
      const a = Array.from({ length: Ns }, () => (lv === 2 ? (rnd() < 0.5 ? -1 : 1) : [-3, -1, 1, 3][Math.floor(rnd() * 4) % 4]));
      const amp = lv === 2 ? 1 : 3;
      const n = Ns * OS, y = new Float64Array(n);
      for (let k = 0; k < Ns; k++) {
        const c = k * OS;
        for (let i = -L * OS; i <= L * OS; i++) { const j = c + i; if (j >= 0 && j < n) y[j] += a[k] * tb.tab[i + L * OS]; }
      }
      // rumore filtrato con lo stesso impulso, a mezzo simbolo
      const sd = Math.sqrt(1 / NB.undb(v.snr)) * 0.8;
      for (let m = 0; m < 2 * Ns; m++) {
        const w = sd * rnd.n(), c = (m * OS) / 2;
        for (let i = -L * OS; i <= L * OS; i += 1) { const j = c + i; if (j >= 0 && j < n) y[j] += w * tb.tab[i + L * OS] * 0.7; }
      }
      const yr = amp + 1.2;
      pe.view(-1, 1, -yr, yr); ps.view(0, Ns - 2 * L, -yr, yr);
      pe.axes({ xlabel: "t / T", nx: 4, ny: lv === 2 ? 4 : 6 });
      const ctx = pe.ctx;
      for (let k = L; k < Ns - L; k++) {
        const xs = [], ys = [];
        for (let i = -OS; i <= OS; i++) { xs.push(i / OS); ys.push(y[k * OS + i]); }
        pe.path(xs, ys, { color: "c1", width: 1, alpha: 0.28 });
      }
      pe.vline(v.tau, { color: "c2", dash: [], width: 1.8 });
      const thr = lv === 2 ? [0] : [-2, 0, 2];
      thr.forEach((t) => { pe.hline(t, { color: "ink3" }); ps.hline(t, { color: "ink3" }); });
      // campionamento in tau (interpolazione lineare)
      const at = (t) => { const x = t * OS; const i = Math.floor(x), f = x - i; return y[i] * (1 - f) + y[i + 1] * f; };
      const levels = lv === 2 ? [-1, 1] : [-3, -1, 1, 3];
      let errs = 0, open = Infinity; const okx = [], oky = [], bx = [], by = [];
      for (let k = L; k < Ns - L; k++) {
        const s = at(k + v.tau);
        let best = levels[0]; levels.forEach((l) => { if (Math.abs(s - l) < Math.abs(s - best)) best = l; });
        // distanza (con segno) dalla soglia più vicina dalla parte giusta
        const lo = a[k] - 1, hi = a[k] + 1;
        const m = Math.min(a[k] === levels[0] ? Infinity : s - lo, a[k] === levels[levels.length - 1] ? Infinity : hi - s);
        open = Math.min(open, m);
        if (best !== a[k]) { errs++; bx.push(k - L); by.push(s); } else { okx.push(k - L); oky.push(s); }
      }
      ps.axes({ xlabel: "indice del simbolo", ny: lv === 2 ? 4 : 6 });
      ps.dots(okx, oky, { color: "c3", r: 2.6 });
      ps.dots(bx, by, { color: "c6", r: 3.5 });
      W.out(`Apertura verticale dell'occhio in $\\tau$: <b>${open > 0 ? fix(open * 100, 0) + "% del valore ideale" : "chiuso"}</b> &nbsp;·&nbsp; errori: <b class="${errs ? "bad" : "good"}">${errs}</b> su ${Ns - 2 * L} simboli. ${v.flt === "rcrc" ? "RC·RC non è di Nyquist: anche a SNR altissimo e $\\tau=0$ l'occhio resta in parte chiuso." : v.flt === "rc" && v.a < 0.2 ? "Con roll-off piccolo l'occhio è stretto: spostando $\\tau$ di poco si chiude subito." : ""}`);
    },
  });

  /* ------------------------------------------------------------ */
  /* Errore di fase e di frequenza su QPSK                         */
  /* ------------------------------------------------------------ */
  NB.widget("#w-offset", {
    plots: [{ height: 360, x: [-1.8, 1.8], y: [-1.8, 1.8], equal: true, margin: { l: 40, r: 12, t: 12, b: 30 } }],
    controls: [
      { key: "snr", label: "SNR", min: 5, max: 35, step: 1, value: 20, unit: "dB" },
      { key: "ph", label: "Errore di fase $\\theta_0$", min: -60, max: 60, step: 1, value: 20, fmt: (x) => x + "°" },
      { key: "df", label: "Errore di frequenza $\\Delta f\\cdot T$", min: 0, max: 0.004, step: 0.0001, value: 0, fmt: (x) => fmt(x, 2) + " cicli/simbolo" },
      { key: "N", label: "Simboli mostrati", min: 50, max: 600, step: 10, value: 300 },
      { key: "comp", label: "Compensa: moltiplica per $e^{-j\\phi(kT)}$", type: "check", value: false },
    ],
    draw(v, [p], W) {
      p.axes({ xlabel: "Re", ylabel: "Im", nx: 6, ny: 6 });
      const rnd = NB.rng(321), sd = Math.sqrt(1 / NB.undb(v.snr) / 2);
      let errs = 0;
      const ideal = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => [x / Math.SQRT2, y / Math.SQRT2]);
      p.dots(ideal.map((q) => q[0]), ideal.map((q) => q[1]), { color: "ink3", r: 6, hollow: true, width: 1.5 });
      for (let k = 0; k < v.N; k++) {
        const s = ideal[Math.floor(rnd() * 4) % 4];
        const phi = (v.ph * PI) / 180 + 2 * PI * v.df * k;
        let x = s[0] * Math.cos(phi) - s[1] * Math.sin(phi) + sd * rnd.n();
        let y = s[0] * Math.sin(phi) + s[1] * Math.cos(phi) + sd * rnd.n();
        if (v.comp) { const xr = x * Math.cos(-phi) - y * Math.sin(-phi), yr = x * Math.sin(-phi) + y * Math.cos(-phi); x = xr; y = yr; }
        const bad = Math.sign(x) !== Math.sign(s[0]) || Math.sign(y) !== Math.sign(s[1]);
        if (bad) errs++;
        p.dots([x], [y], { color: bad ? "c6" : "c1", r: 2, alpha: 0.15 + 0.85 * (k / v.N) });
      }
      const tot = v.ph + 360 * v.df * (v.N - 1);
      W.out(`Rotazione totale dall'inizio alla fine: ${fix(tot, 1)}°. Errori di decisione (soglie sugli assi): <b class="${errs ? "bad" : "good"}">${errs}</b> su ${v.N}. ${v.comp ? "Con la fase nota la derotazione rimette i punti al loro posto: il rumore resta lo stesso (è invariante per rotazione)." : v.df > 0 ? "L'errore di frequenza fa crescere la fase nel tempo: i gruppi diventano archi." : "Un errore di fase costante ruota rigidamente la costellazione; oltre 45° la QPSK sbaglia tutto."}`);
    },
  });

  /* ------------------------------------------------------------ */
  /* Filtro adattato (integra e scarica)                           */
  /* ------------------------------------------------------------ */
  NB.widget("#w-mf", {
    plots: [
      { height: 190, x: [0, 16], y: [-5, 5], title: "ricevuto r(t), un campione ogni T/40" },
      { height: 190, x: [0, 16], y: [-2.2, 2.2], title: "uscita del filtro adattato" },
    ],
    controls: [
      { key: "snr", label: "SNR del singolo campione", min: -10, max: 15, step: 0.5, value: -3, unit: "dB" },
      { type: "button", label: "Nuovo rumore", onClick: (W) => { W.state.seed = (W.state.seed || 9) + 1; } },
    ],
    draw(v, [pr, pm], W) {
      const L = 40, Ns = 16, rnd = NB.rng(700 + (W.state.seed || 9));
      const sd = Math.sqrt(1 / NB.undb(v.snr));
      const a = Array.from({ length: Ns }, () => (rnd() < 0.5 ? -1 : 1));
      const xs = [], r = [];
      for (let k = 0; k < Ns; k++) for (let i = 0; i < L; i++) { xs.push(k + (i + 0.5) / L); r.push(a[k] + sd * rnd.n()); }
      const yr = Math.max(2, 1 + 3 * sd);
      pr.view(0, Ns, -yr, yr);
      pr.axes({ xlabel: "t / T", ny: 4 });
      pr.path(xs, r, { color: "c3", width: 0.9, alpha: 0.8 });
      pr.path([0, ...Array.from({ length: Ns }, (_, k) => k + 1)], [a[0], ...a], { color: "ink", width: 1.6, step: true, dash: [5, 4] });
      pm.axes({ xlabel: "t / T", ny: 4 });
      pm.hline(0, { color: "ink3" });
      const mx = [], my = [], dx = [], dy = [], ex = [], ey = [];
      let errMF = 0, errRaw = 0;
      for (let k = 0; k < Ns; k++) {
        let s = 0;
        for (let i = 0; i < L; i++) { s += r[k * L + i]; mx.push(k + (i + 1) / L); my.push(s / L); }
        mx.push(k + 1); my.push(NaN);
        const z = s / L;
        if (Math.sign(z) !== a[k]) { errMF++; ex.push(k + 1); ey.push(z); } else { dx.push(k + 1); dy.push(z); }
        if (Math.sign(r[k * L + L / 2]) !== a[k]) errRaw++;
      }
      pm.path(mx, my, { color: "c1", width: 1.8 });
      pm.dots(dx, dy, { color: "c3", r: 4.5 });
      pm.dots(ex, ey, { color: "c6", r: 5 });
      for (let k = 1; k <= Ns; k++) pm.vline(k, { color: "rule", dash: [2, 3] });
      W.out(`Decidendo su un solo campione a metà simbolo: <b class="${errRaw ? "bad" : "good"}">${errRaw}</b> errori su ${Ns}. Con il filtro adattato (somma di tutti i ${L} campioni del simbolo, campionata in $kT$): <b class="${errMF ? "bad" : "good"}">${errMF}</b> errori. Il guadagno in SNR è $10\\log_{10}${L} = ${fix(NB.db(L), 1)}$ dB: l'SNR all'istante di campionamento passa da ${fix(v.snr, 1)} a ${fix(v.snr + NB.db(L), 1)} dB.`);
    },
  });

  /* ------------------------------------------------------------ */
  /* PLL giocattolo                                                */
  /* ------------------------------------------------------------ */
  NB.widget("#w-pll", {
    plots: [
      { height: 220, x: [0, 300], y: [-180, 180], title: "errore di fase φ = θ_T − θ_R [gradi]" },
      { height: 150, x: [0, 300], y: [-0.5, 20], title: "frequenza stimata dal PLL [×10⁻³ cicli/simbolo]" },
    ],
    controls: [
      { key: "kp", label: "Guadagno proporzionale $K_p$", min: 0, max: 1, step: 0.01, value: 0.12 },
      { key: "ki", label: "Guadagno integrale $K_i$", min: 0, max: 0.05, step: 0.001, value: 0.006 },
      { key: "ph0", label: "Errore di fase iniziale", min: -170, max: 170, step: 5, value: 120, fmt: (x) => x + "°" },
      { key: "df", label: "Errore di frequenza", min: 0, max: 15, step: 0.5, value: 6, fmt: (x) => fmt(x, 2) + "·10⁻³ cicli/simbolo" },
      { key: "snr", label: "SNR (rumore sulla misura di fase)", min: 5, max: 40, step: 1, value: 25, unit: "dB" },
    ],
    draw(v, [pe, pf], W) {
      const N = 300, rnd = NB.rng(77), sdph = Math.sqrt(1 / NB.undb(v.snr) / 2);
      let thR = 0, integ = 0;
      const ks = [], es = [], fs = [];
      let lockAt = -1;
      for (let k = 0; k < N; k++) {
        const thT = (v.ph0 * PI) / 180 + 2 * PI * (v.df / 1000) * k;
        const e = wrap(thT - thR);
        const meas = Math.sin(e) + sdph * rnd.n(); // rivelatore di fase sinusoidale rumoroso
        integ += v.ki * meas;
        thR += v.kp * meas + integ;
        ks.push(k); es.push((e * 180) / PI); fs.push((integ / (2 * PI)) * 1000);
      }
      for (let k = N - 1; k >= 0; k--) { if (Math.abs(es[k]) > 10) { lockAt = k + 1; break; } }
      pe.axes({ xlabel: "simbolo k", yticks: [-180, -90, 0, 90, 180] });
      pe.hband(-10, 10, { color: "c3", alpha: 0.1 });
      pe.path(ks, es, { color: "c1", width: 1.6 });
      pf.axes({ xlabel: "simbolo k", ny: 3 });
      pf.hline(v.df, { color: "c2", dash: [5, 4], width: 1.4 });
      pf.path(ks, fs, { color: "c3", width: 1.8 });
      const locked = lockAt >= 0 && lockAt < N - 20;
      W.out(locked ? `<span class="good">Agganciato</span>: dopo il simbolo ${lockAt} l'errore resta entro ±10° (fascia verde). Il termine integrale ha imparato l'errore di frequenza (linea tratteggiata), per questo l'errore di fase non continua a crescere.` : `<span class="bad">Non agganciato</span> nei 300 simboli. ${v.ki === 0 && v.df > 0 ? "Senza termine integrale il PLL insegue un errore di frequenza con un errore di fase residuo (o non ce la fa)." : "Prova ad aumentare i guadagni."}`);
    },
  });

  /* ------------------------------------------------------------ */
  /* Interpolazione e decimazione                                  */
  /* ------------------------------------------------------------ */
  NB.widget("#w-interp", {
    plots: [{ height: 250, x: [0, 8], y: [-1.8, 1.8] }],
    legend: [["ink3", "segnale continuo dopo il filtro adattato"], ["c1", "campioni dell'ADC (clock libero)"], ["c2", "istanti ottimi kT + εT"], ["c3", "valori interpolati"]],
    controls: [
      { key: "ratio", label: "Campioni per simbolo $T/T_S$", min: 1.2, max: 4, step: 0.05, value: 2.3 },
      { key: "eps", label: "Ritardo $\\epsilon$", min: 0, max: 0.95, step: 0.05, value: 0.35, fmt: (x) => fix(x, 2) + " T" },
    ],
    draw(v, [p], W) {
      const syms = [1, -1, -1, 1, 1, -1, 1, 1, -1, 1, -1, -1];
      const sig = (t) => syms.reduce((s, a, k) => s + a * rc(t - v.eps - (k - 1), 0.5), 0);
      p.axes({ xlabel: "t / T", ny: 4 });
      p.fn(sig, { color: "ink3", width: 1.6, samples: 1200 });
      const Ts = 1 / v.ratio, xs = [], ys = [];
      for (let t = 0.13; t <= 8; t += Ts) { xs.push(t); ys.push(sig(t)); }
      p.stem(xs, ys, { color: "c1", r: 3, width: 1 });
      const ix = [], iy = [];
      for (let k = 0; k + v.eps <= 8; k++) {
        const t = k + v.eps;
        p.vline(t, { color: "c2", dash: [3, 3] });
        // interpolazione lineare tra i due campioni ADC vicini
        let j = 0; while (j < xs.length - 1 && xs[j + 1] < t) j++;
        if (j < xs.length - 1 && xs[j] <= t) { const f = (t - xs[j]) / (xs[j + 1] - xs[j]); ix.push(t); iy.push(ys[j] * (1 - f) + ys[j + 1] * f); }
      }
      p.dots(ix, iy, { color: "c3", r: 5 });
      W.out(`L'ADC produce ${fmt(v.ratio, 3)} campioni per simbolo, quasi mai negli istanti giusti. Il ricevitore calcola (qui per interpolazione lineare, nei ricevitori veri con filtri interpolatori migliori) il valore negli istanti $kT+\\epsilon T$ e tiene solo quelli: da ${xs.length} campioni a ${ix.length} valori utili (decimazione).`);
    },
  });
})();
