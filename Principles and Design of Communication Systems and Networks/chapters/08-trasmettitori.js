/* Capitolo 08: architetture di trasmettitore */
(function () {
  const { fmt, fix, si } = NB;
  const TAU = 2 * Math.PI;

  /* ---------- utilità locali ---------- */
  // impulso raised cosine (t in unità di simbolo)
  function rc(t, a) {
    const s = NB.sinc(t);
    const d = 1 - 4 * a * a * t * t;
    if (Math.abs(d) < 1e-6) return (Math.PI / 4) * NB.sinc(1 / (2 * a));
    return (s * Math.cos(Math.PI * a * t)) / d;
  }
  // risposta di un PLL tipo II del 2° ordine: H(jw) complesso
  function Hpll(f, fn, z) {
    const w = TAU * f, wn = TAU * fn;
    const nr = wn * wn, ni = 2 * z * wn * w;
    const dr = wn * wn - w * w, di = 2 * z * wn * w;
    const den = dr * dr + di * di;
    return [(nr * dr + ni * di) / den, (ni * dr - nr * di) / den];
  }
  const mag = (c) => Math.hypot(c[0], c[1]);
  // FFT -> densità in dB (finestra di Hann), ritorna array lunghezza n/2
  function psdDb(x) {
    const n = x.length, re = new Array(n), im = new Array(n).fill(0);
    for (let i = 0; i < n; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos((TAU * i) / (n - 1)));
    NB.fft(re, im);
    const out = [];
    for (let k = 0; k < n / 2; k++) out.push(10 * Math.log10((re[k] * re[k] + im[k] * im[k]) / n + 1e-14));
    return out;
  }

  /* ---------- traiettorie I/Q e trasmettitore polare ---------- */
  NB.widget("#w-polar", {
    row: true,
    plots: [
      { height: 300, x: [-1.6, 1.6], y: [-1.6, 1.6], equal: true, title: "piano I/Q", margin: { l: 34, r: 10, t: 12, b: 28 } },
      { height: 300, x: [0, 12], y: [0, 1.7], title: "inviluppo A(t)", margin: { l: 38, r: 10, t: 12, b: 28 } },
      { height: 300, x: [0, 12], y: [-200, 200], title: "fase φ(t) [°]", margin: { l: 44, r: 10, t: 12, b: 28 } },
    ],
    controls: [
      { key: "mod", label: "Modulazione", type: "select", options: [["qpsk", "QPSK filtrata (roll-off 0,35)"], ["dq", "π/4-DQPSK filtrata"], ["gmsk", "GMSK (BT = 0,3)"]], value: "qpsk" },
      { type: "button", label: "Nuovi simboli", onClick: (W) => { W.state.seed++; } },
    ],
    init(W) { W.state.seed = 3; },
    draw(v, [pc, pa, pp], W) {
      const os = 16, Ns = 40, r = NB.rng(W.state.seed), Lw = 6;
      const n = Ns * os;
      const I = new Array(n).fill(0), Q = new Array(n).fill(0);
      if (v.mod === "gmsk") {
        const bits = Array.from({ length: Ns }, () => (r() > 0.5 ? 1 : -1));
        const BT = 0.3, h = [];
        for (let k = -3 * os; k <= 3 * os; k++) { const t = k / os; h.push(BT * Math.sqrt(TAU / Math.LN2) * Math.exp((-2 / Math.LN2) * (Math.PI * BT * t) ** 2)); }
        const hs = h.reduce((a, b) => a + b, 0);
        let ph = 0;
        for (let i = 0; i < n; i++) {
          let f = 0;
          for (let k = 0; k < h.length; k++) { const j = i - k + 3 * os; const b = bits[Math.floor(j / os)]; if (b !== undefined && j >= 0) f += (h[k] / hs) * b; }
          ph += (Math.PI / 2) * f / os;
          I[i] = Math.cos(ph); Q[i] = Math.sin(ph);
        }
      } else {
        const sym = [];
        let acc = Math.PI / 4;
        for (let k = 0; k < Ns; k++) {
          if (v.mod === "qpsk") { const a = r() > 0.5 ? 1 : -1, b = r() > 0.5 ? 1 : -1; sym.push([a / Math.SQRT2, b / Math.SQRT2]); }
          else { const d = [Math.PI / 4, (3 * Math.PI) / 4, -Math.PI / 4, (-3 * Math.PI) / 4][Math.floor(r() * 4)]; acc += d; sym.push([Math.cos(acc), Math.sin(acc)]); }
        }
        for (let i = 0; i < n; i++) {
          const t = i / os;
          for (let k = Math.max(0, Math.floor(t) - Lw); k <= Math.min(Ns - 1, Math.floor(t) + Lw); k++) { const p = rc(t - k, 0.35); I[i] += sym[k][0] * p; Q[i] += sym[k][1] * p; }
        }
      }
      // finestra di visualizzazione: simboli 14..26
      const s0 = 14 * os, s1 = 26 * os;
      const xs = [], ys = [], ts = [], As = [], Ps = [];
      let minA = 9, maxJump = 0, prev = null;
      for (let i = s0; i <= s1; i++) {
        xs.push(I[i]); ys.push(Q[i]);
        const A = Math.hypot(I[i], Q[i]), p = (Math.atan2(Q[i], I[i]) * 180) / Math.PI;
        ts.push((i - s0) / os); As.push(A);
        if (prev !== null) {
          let dj = Math.abs(p - prev); if (dj > 180) dj = 360 - dj;
          maxJump = Math.max(maxJump, dj);
          if (Math.abs(p - prev) > 180) Ps.push(null);
        }
        Ps.push(p); prev = p; minA = Math.min(minA, A);
      }
      // ts per Ps include null: ricostruisco asse
      const tsP = []; let ti = 0;
      for (let i = 0; i < Ps.length; i++) { if (Ps[i] === null) tsP.push(ts[ti]); else { tsP.push(ts[ti]); ti++; } }
      pc.view(-1.6, 1.6, -1.6, 1.6);
      pc.axes({ xlabel: "I", ylabel: "Q", nx: 4, ny: 4 });
      pc.circle(0, 0, 1, { color: "ink3", width: 1, dash: [3, 4] });
      pc.path(xs, ys, { color: "c1", width: 1.6 });
      const sx = [], sy = [];
      for (let k = 14; k <= 26; k++) { sx.push(I[k * os]); sy.push(Q[k * os]); }
      pc.dots(sx, sy, { color: "c2", r: 3.5 });
      pa.axes({ xlabel: "t / T", ny: 4 });
      pa.path(ts, As, { color: "c3", width: 2 });
      pp.axes({ xlabel: "t / T", yticks: [-180, -90, 0, 90, 180] });
      pp.path(tsP, Ps, { color: "c2", width: 2 });
      W.out(`<div class="kv"><div><span>inviluppo minimo</span><b>${fix(minA, 2)}</b></div><div><span>salto di fase massimo in 1/16 di simbolo</span><b>${fix(maxJump, 0)}°</b></div></div>
      <p class="small" style="margin:.35rem 0 0">${v.mod === "gmsk" ? "GMSK: inviluppo costante, la traiettoria sta sul cerchio. Basta un VCO/PLL e un PA saturo." : v.mod === "qpsk" ? "QPSK filtrata: la traiettoria taglia dentro il cerchio e può passare vicino all'origine. L'inviluppo crolla e la fase salta: per un trasmettitore polare significa segnali di ampiezza e fase a banda larghissima." : "π/4-DQPSK: i salti di 180° sono vietati, la traiettoria evita l'origine. L'inviluppo varia ancora, ma meno."}</p>`);
    },
  });

  /* ---------- calcolatore PLL integer-N ---------- */
  NB.widget("#w-pll", {
    plots: [{ height: 150, x: [860, 900], y: [0, 1], margin: { l: 16, r: 16, t: 14, b: 34 } }],
    controls: [
      { key: "fr", label: "Riferimento $f_{ref}$", type: "select", options: [[0.2, "200 kHz"], [1, "1 MHz"], [13, "13 MHz"], [26, "26 MHz"]], value: 0.2 },
      { key: "ft", label: "Frequenza desiderata", min: 860, max: 900, step: 0.05, value: 881.2, fmt: (v) => v.toFixed(2).replace(".", ",") + " MHz" },
      { type: "button", label: "Preset esercizio GSM850", onClick: (W) => { W.set("fr", 0.2); W.set("ft", 869); } },
    ],
    draw(v, [p], W) {
      const fr = v.fr, N = Math.round(v.ft / fr), fo = N * fr;
      p.axes({ yticks: [], noYLabels: true, xlabel: "MHz", xticks: [860, 865, 869, 875, 880, 885, 890, 894, 900] });
      p.band(869, 894, { color: "c3", alpha: 0.13 });
      p.text(881.5, 0.88, "GSM850 downlink", { align: "center", color: "c3", size: 11 });
      const n0 = Math.ceil(860 / fr), n1 = Math.floor(900 / fr);
      for (let n = n0; n <= n1; n++) p.path([n * fr, n * fr], [0, n1 - n0 > 100 ? 0.18 : 0.35], { color: "ink3", width: 1 });
      p.arrow(fo, 0.75, fo, 0.05, { color: "c2", width: 2 });
      p.text(fo, 0.82, "f_VCO", { align: "center", color: "c2", size: 11, bg: true });
      const Na = Math.ceil(869 / fr - 1e-9), Nb = Math.floor(894 / fr + 1e-9);
      W.out(`<div class="kv"><div><span>$N$</span><b>${N}</b></div><div><span>$f_{VCO} = N f_{ref}$</span><b>${fmt(fo, 7)} MHz</b></div><div><span>errore rispetto al desiderato</span><b>${fmt((fo - v.ft) * 1000, 3)} kHz</b></div><div><span>$N$ per 869–894 MHz</span><b>${Na} … ${Nb} (${Nb - Na + 1} valori)</b></div></div>
      <p class="small" style="margin:.35rem 0 0">${fr >= 1 ? "Con un riferimento alto i canali sintetizzabili sono rari: per una griglia di 200 kHz serve il fractional-N." : "Con $f_{ref}$ = 200 kHz ogni canale GSM è un valore intero di $N$, ma l'anello deve essere lento."}</p>`);
    },
  });

  /* ---------- aggancio e modulazione a due punti ---------- */
  NB.widget("#w-lock", {
    plots: [{ height: 260, x: [0, 1], y: [-1.6, 1.6] }],
    legend: [["ink3", "frequenza desiderata (comando su N)"], ["c1", "uscita via divisore (passa-basso)"], ["c3", "uscita con modulazione a due punti"]],
    controls: [
      { key: "mode", label: "Scenario", type: "select", options: [["step", "salto di canale (gradino su N)"], ["data", "dati sul divisore"]], value: "data" },
      { key: "fn", label: "Banda d'anello $f_n$", min: 5, max: 200, step: 1, value: 40, unit: "kHz" },
      { key: "z", label: "Smorzamento $\\zeta$", min: 0.3, max: 1.5, step: 0.05, value: 0.7 },
      { key: "rb", label: "Bit rate dei dati", min: 20, max: 1000, step: 10, value: 270, unit: "kbit/s" },
      { key: "two", label: "Modulazione a due punti", type: "check", value: false },
      { key: "g", label: "Guadagno percorso VCO $g$", min: 0.6, max: 1.4, step: 0.02, value: 1 },
    ],
    draw(v, [p], W) {
      const wn = TAU * v.fn * 1e3, z = v.z;
      let T, x;
      if (v.mode === "step") {
        T = 8 / (v.fn * 1e3);
        x = (t) => (t > 0.08 * T ? 1 : 0);
      } else {
        const bits = [1, -1, -1, 1, 1, 1, -1, 1, -1, -1, 1, -1, 1, 1, -1, -1];
        T = bits.length / (v.rb * 1e3);
        x = (t) => bits[Math.min(bits.length - 1, Math.floor((t / T) * bits.length))];
      }
      const n = 3000, dt = T / n;
      const ts = [], xs = [], ys = [], y2 = [];
      let y = 0, I = 0;
      if (v.mode === "data") { y = x(0); I = 0; }
      let settle = null;
      for (let i = 0; i <= n; i++) {
        const t = i * dt, xi = x(t);
        ts.push(t * 1e6); xs.push(xi); ys.push(y); y2.push(y + v.g * (xi - y));
        const e = xi - y;
        I += e * dt;
        y += (2 * z * wn * e + wn * wn * I) * dt;
        if (v.mode === "step" && t > 0.08 * T && Math.abs(y - 1) > 0.01) settle = t - 0.08 * T;
      }
      p.view(0, T * 1e6, v.mode === "step" ? -0.3 : -1.8, v.mode === "step" ? 1.7 : 1.8);
      p.axes({ xlabel: "t [µs]", ny: 5 });
      p.path(ts, xs, { color: "ink3", width: 1.4, dash: [5, 4] });
      p.path(ts, ys, { color: "c1", width: 2.2 });
      if (v.two) p.path(ts, y2, { color: "c3", width: 2 });
      let err = 0, err2 = 0;
      for (let i = 0; i < ts.length; i++) { err += (ys[i] - xs[i]) ** 2; err2 += (y2[i] - xs[i]) ** 2; }
      err = Math.sqrt(err / ts.length); err2 = Math.sqrt(err2 / ts.length);
      W.out(v.mode === "step"
        ? `Tempo di assestamento all'1 %: <b>${settle ? fmt(settle * 1e6, 3) + " µs" : "—"}</b>. Più larga la banda d'anello, più rapido l'aggancio. Con $\\zeta$ basso l'uscita oscilla attorno al valore finale.`
        : `Rapporto bit rate / banda d'anello: <b>${fix(v.rb / v.fn, 1)}</b>. Errore RMS di frequenza via divisore: <b>${fix(err * 100, 0)} %</b>${v.two ? `; con due punti: <b class="${err2 < 0.05 ? "good" : "bad"}">${fix(err2 * 100, 0)} %</b>` : ""}. ${v.rb / v.fn > 3 ? "Il PLL è troppo lento per seguire i dati: i fronti vengono arrotondati, è il passa-basso dell'anello." : "Dati lenti rispetto all'anello: il PLL li segue bene."}${v.two && Math.abs(v.g - 1) > 0.03 ? " Il percorso VCO non è bilanciato ($g \\ne 1$): i fronti hanno sovraelongazione o sottoelongazione." : ""}`);
    },
  });

  /* ---------- dithering fractional-N ---------- */
  function divSeq(mode, a, n, seed) {
    const r = NB.rng(seed), out = [];
    if (mode === "per") {
      let acc = 0;
      for (let i = 0; i < n; i++) { acc += a; const c = Math.floor(acc); acc -= c; out.push(c); }
    } else if (mode === "rnd") {
      for (let i = 0; i < n; i++) out.push(r() < a ? 1 : 0);
    } else {
      let a1 = r() * 0.01, a2 = r() * 0.01, a3 = r() * 0.01, c2p = 0, c3p = 0, c3pp = 0;
      for (let i = 0; i < n; i++) {
        a1 += a; const c1 = Math.floor(a1); a1 -= c1;
        a2 += a1; const c2 = Math.floor(a2); a2 -= c2;
        a3 += a2; const c3 = Math.floor(a3); a3 -= c3;
        out.push(c1 + (c2 - c2p) + (c3 - 2 * c3p + c3pp));
        c2p = c2; c3pp = c3p; c3p = c3;
      }
    }
    return out;
  }
  NB.widget("#w-dither", {
    plots: [
      { height: 200, x: [0, 64], y: [-2.5, 3.5], title: "N_k − N e media corrente" },
      { height: 220, x: [0, 0.5], y: [-90, 10], title: "spettro dell'errore [dB]" },
    ],
    controls: [
      { key: "a", label: "Parte frazionaria $\\alpha$", min: 0.01, max: 0.99, step: 0.01, value: 0.25 },
      { key: "mode", label: "Strategia", type: "select", options: [["per", "standard (periodica)"], ["rnd", "casuale"], ["sd", "ΣΔ (MASH del 3° ordine)"]], value: "per" },
    ],
    draw(v, [pt, pf], W) {
      const seq = divSeq(v.mode, v.a + 0.0003, 2048, 11);
      const ks = [], avg = []; let s = 0;
      for (let i = 0; i < 64; i++) { ks.push(i + 0.5); s += seq[i]; avg.push(s / (i + 1)); }
      pt.axes({ xlabel: "ciclo di riferimento k", yticks: [-2, -1, 0, 1, 2, 3] });
      pt.stem(ks, seq.slice(0, 64), { color: "c1", r: 2.5 });
      pt.hline(v.a, { color: "c2", dash: [5, 4], width: 1.2 });
      pt.path(ks, avg, { color: "c3", width: 2 });
      const err = seq.map((x) => x - v.a);
      const P = psdDb(err), fx = P.map((_, k) => k / err.length);
      pf.axes({ xlabel: "f / f_ref", ny: 5 });
      pf.path(fx, P, { color: v.mode === "per" ? "c6" : v.mode === "rnd" ? "c4" : "c1", width: 1.2 });
      pf.band(0, 0.04, { color: "c3", alpha: 0.12 });
      pf.text(0.02, 2, "banda PLL", { align: "center", size: 10, color: "c3" });
      const mean = seq.reduce((x, y) => x + y, 0) / seq.length;
      W.out(`Media su 2048 cicli: $\\bar N - N = ${fix(mean, 4)}$ (desiderato ${fix(v.a, 2)}). Valori usati: ${[...new Set(seq)].sort((x, y) => x - y).map((x) => "N" + (x >= 0 ? "+" : "") + x).join(", ")}. ${v.mode === "per" ? "Errore periodico → righe (spurie) nello spettro, anche dentro la banda dell'anello." : v.mode === "rnd" ? "Errore casuale → niente righe ma un pavimento alto e piatto, anche vicino alla portante." : "Errore spinto ad alta frequenza: dentro la banda dell'anello (fascia verde) quasi nulla, il filtro d'anello toglie il resto."}`);
    },
  });

  /* ---------- simulatore sigma-delta ---------- */
  NB.widget("#w-sd", {
    plots: [
      { height: 200, x: [0, 128], y: [-1.4, 1.4], title: "uscita a 1 bit, media mobile, ingresso" },
      { height: 200, x: [0, 0.5], y: [-80, 30], title: "spettro dell'uscita [dB]" },
      { height: 200, x: [0, 0.5], y: [0, 8.5], title: "|H_k(f)| teorico" },
    ],
    controls: [
      { key: "inp", label: "Ingresso", type: "select", options: [["dc", "costante"], ["sin", "sinusoide lenta"]], value: "sin" },
      { key: "x", label: "Ampiezza ingresso", min: 0.05, max: 0.9, step: 0.01, value: 0.5 },
      { key: "ord", label: "Ordine del modulatore simulato", type: "select", options: [[1, "1° ordine"], [2, "2° ordine"]], value: 1 },
    ],
    draw(v, [pt, pf, ph], W) {
      const n = 2048, f0 = 3 / 256;
      const xin = (k) => (v.inp === "dc" ? v.x : v.x * Math.sin(TAU * f0 * k));
      const y = [];
      let b1 = 0, b2 = 0, yp = 0;
      for (let k = 0; k < n; k++) {
        if (v.ord === 1) { b1 += xin(k - 1) - yp; yp = b1 >= 0 ? 1 : -1; }
        else { b1 += xin(k) - yp; b2 += b1 - yp; yp = b2 >= 0 ? 1 : -1; }
        y.push(yp);
      }
      const ks = [], ma = [], xi = [];
      for (let k = 0; k < 128; k++) {
        ks.push(k); xi.push(xin(k));
        let s = 0, c = 0; for (let j = Math.max(0, k - 7); j <= Math.min(n - 1, k + 8); j++) { s += y[j]; c++; }
        ma.push(s / c);
      }
      pt.axes({ xlabel: "campione k", ny: 4 });
      pt.path(ks, y.slice(0, 128), { color: "ink3", width: 1, step: true });
      pt.path(ks, xi, { color: "c2", width: 1.6, dash: [5, 4] });
      pt.path(ks, ma, { color: "c1", width: 2.2 });
      const P = psdDb(y), fx = P.map((_, k) => k / n);
      pf.axes({ xlabel: "f / f_s", ny: 5 });
      pf.path(fx, P, { color: "c1", width: 1 });
      pf.vline(1 / 6, { color: "c4" });
      ph.axes({ xlabel: "f / f_s", xticks: [0, 0.1, 1 / 6, 0.3, 0.4, 0.5], xfmt: (x) => (Math.abs(x - 1 / 6) < 1e-6 ? "1/6" : fmt(x, 2)) });
      ph.hline(1, { color: "ink3" });
      [["c1", 1], ["c2", 2], ["c3", 3]].forEach(([c, k]) => ph.fn((f) => Math.pow(2 * Math.sin(Math.PI * f), k), { color: c, width: 2 }));
      ph.text(0.49, 2.2, "k=1", { align: "right", color: "c1", size: 11 });
      ph.text(0.49, 4.3, "k=2", { align: "right", color: "c2", size: 11 });
      ph.text(0.49, 7.6, "k=3", { align: "right", color: "c3", size: 11 });
      ph.vline(1 / 6, { color: "c4" });
      W.out(`L'uscita vale solo ±1, ma la sua media mobile (blu) segue l'ingresso. Nello spettro: la riga del segnale ${v.inp === "sin" ? "a $f/f_s \\approx " + fix(f0, 3) + "$" : "a $f=0$"}, e il rumore di quantizzazione che cresce verso $f_s/2$, ${v.ord === 2 ? "più ripido (40 dB/decade) con il 2° ordine" : "con pendenza 20 dB/decade nel 1° ordine"}. La linea ambra è $f_s/6$, dove $|H_k| = 1$ per ogni ordine.`);
    },
  });

  /* ---------- divisore multi-modulo ---------- */
  NB.widget("#w-mmd", {
    html: `<div class="bits" id="mmd-bits"></div>`,
    controls: [{ key: "fv", label: "Frequenza VCO", min: 1, max: 4, step: 0.05, value: 3.6, unit: "GHz" }],
    init(W) {
      W.state.b = [0, 1, 0, 1, 0, 0]; // b0..b5
      const box = W.el.querySelector("#mmd-bits");
      for (let i = 5; i >= 0; i--) {
        const b = document.createElement("button");
        b.className = "bit"; b.type = "button";
        b.addEventListener("click", () => { W.state.b[i] ^= 1; W.update(); });
        b.dataset.i = i;
        box.appendChild(b);
      }
    },
    draw(v, P, W) {
      const bs = W.state.b;
      W.el.querySelectorAll("#mmd-bits .bit").forEach((el) => { const i = +el.dataset.i; el.textContent = bs[i]; el.classList.toggle("p", bs[i] === 1); el.title = "b" + i + " (peso " + (1 << i) + ")"; });
      const N = 64 + bs.reduce((s, b, i) => s + b * (1 << i), 0);
      const terms = bs.map((b, i) => (b ? (1 << i) : null)).filter((x) => x !== null).reverse();
      W.out(`$N = 2^6 + ${terms.length ? terms.join(" + ") : "0"} = ${N}$ &nbsp;·&nbsp; $f_{div} = f_{VCO}/N = ${fmt((v.fv * 1e3) / N, 4)}$ MHz. Lo stadio d'ingresso lavora a ${fmt(v.fv, 3)} GHz, il secondo a circa ${fmt(v.fv / 2, 3)} GHz, l'ultimo a circa ${fmt((v.fv * 1e3) / 32, 3)} MHz: ecco il risparmio di potenza.`);
    },
  });

  /* ---------- predistorsione in frequenza ---------- */
  NB.widget("#w-pre", {
    plots: [{ height: 260, x: [1e3, 1e7], y: [-40, 30], xlog: true }],
    legend: [["c1", "PLL |H(f)|"], ["c2", "predistorsione |P(f)|"], ["c3", "prodotto |H·P|"]],
    controls: [
      { key: "fn", label: "Banda del PLL $f_n$", min: 10, max: 200, step: 1, value: 40, unit: "kHz" },
      { key: "m", label: "Disallineamento della predistorsione", min: 0.5, max: 2, step: 0.02, value: 1, fmt: (x) => "×" + fix(x, 2) },
      { key: "L", label: "Guadagno massimo del passa-alto", min: 10, max: 46, step: 1, value: 36, unit: "dB" },
    ],
    draw(v, [p], W) {
      const fn = v.fn * 1e3, z = 0.707, fn2 = fn * v.m, fp = fn2 * Math.pow(10, v.L / 40);
      const H = (f) => Hpll(f, fn, z);
      const Pm = (f) => { const h = Hpll(f, fn2, z); const hm = mag(h); const pole = 1 + (f / fp) ** 2; return 1 / hm / pole; };
      p.axes({ xlabel: "f [Hz]", ylabel: "dB" });
      p.hline(0, { color: "ink3" });
      p.hline(-3, { color: "ink3", dash: [2, 4] });
      p.fn((f) => 20 * Math.log10(mag(H(f))), { color: "c1", width: 2 });
      p.fn((f) => 20 * Math.log10(Pm(f)), { color: "c2", width: 2 });
      p.fn((f) => 20 * Math.log10(mag(H(f)) * Pm(f)), { color: "c3", width: 2.4 });
      const bw = (g) => { for (let e = 3; e <= 7; e += 0.002) { const f = Math.pow(10, e); if (20 * Math.log10(g(f)) < -3) return f; } return 1e7; };
      const b1 = bw((f) => mag(H(f))), b2 = bw((f) => mag(H(f)) * Pm(f));
      let ripple = 0; for (let e = 3; e <= Math.log10(b2); e += 0.01) { const f = Math.pow(10, e); ripple = Math.max(ripple, Math.abs(20 * Math.log10(mag(H(f)) * Pm(f)))); }
      W.out(`Banda a −3 dB del PLL: <b>${si(b1, "Hz")}</b>; con predistorsione: <b>${si(b2, "Hz")}</b> (×${fix(b2 / b1, 1)}). Scostamento massimo dalla piattezza: <b class="${ripple < 1 ? "good" : "bad"}">${fix(ripple, 1)} dB</b>. ${Math.abs(v.m - 1) > 0.05 ? "Il filtro non combacia con il PLL: il prodotto ha una gobba o un buco attorno alla banda d'anello." : "Filtro allineato: risposta piatta fino a dove il passa-alto smette di crescere."}`);
    },
  });

  /* ---------- rumore del PLL ---------- */
  NB.widget("#w-pllnoise", {
    plots: [{ height: 300, x: [1e3, 1e7], y: [-170, -60], xlog: true }],
    legend: [["c4", "riferimento/PFD/CP (passa-basso)"], ["c2", "VCO (passa-alto)"], ["c1", "ΣΔ 3° ordine (passa-basso)"], ["ink", "totale"], ["c6", "maschera indicativa"]],
    controls: [
      { key: "lb", label: "Banda d'anello", min: 10, max: 500, step: 5, value: 60, unit: "kHz" },
      { key: "fr", label: "Riferimento / clock ΣΔ", type: "select", options: [[13, "13 MHz"], [26, "26 MHz"]], value: 13 },
      { key: "vco", label: "Rumore VCO libero a 1 MHz", min: -145, max: -115, step: 1, value: -130, unit: "dBc/Hz" },
    ],
    draw(v, [p], W) {
      const fn = (v.lb * 1e3) / 2, z = 0.707, fr = v.fr * 1e6, N = 925e6 / fr;
      const H2 = (f) => { const h = Hpll(f, fn, z); return h[0] * h[0] + h[1] * h[1]; };
      const E2 = (f) => { const h = Hpll(f, fn, z); return (1 - h[0]) ** 2 + h[1] ** 2; };
      const db = (x) => 10 * Math.log10(x);
      const Lref = (f) => -150 + 20 * Math.log10(N) + db(H2(f)); // pavimento in banda moltiplicato per N
      const Lvco = (f) => v.vco + 20 * Math.log10(1e6 / f) + db(E2(f));
      const Lsd = (f) => db(((TAU * TAU) / (12 * fr)) * Math.pow(2 * Math.sin((Math.PI * f) / fr), 4) / 2) + db(H2(f));
      const Ltot = (f) => db(Math.pow(10, Lref(f) / 10) + Math.pow(10, Lvco(f) / 10) + Math.pow(10, Lsd(f) / 10));
      p.axes({ xlabel: "offset dalla portante [Hz]", ylabel: "dBc/Hz" });
      p.fn(Lref, { color: "c4", width: 1.6 });
      p.fn(Lvco, { color: "c2", width: 1.6 });
      p.fn(Lsd, { color: "c1", width: 1.6 });
      p.fn(Ltot, { color: "ink", width: 2.4 });
      const mx = [1e3, 1e5, 1e5, 4e5, 4e5, 1.8e6, 1.8e6, 1e7], my = [-80, -80, -100, -100, -118, -118, -130, -130];
      p.path(mx, my, { color: "c6", width: 1.4, dash: [6, 4] });
      p.vline(2e6, { color: "c6", dash: [2, 4] });
      p.text(2e6, -64, "2 MHz", { align: "center", size: 10, color: "c6", bg: true });
      const at = (f) => Ltot(f);
      W.out(`Rumore totale: a 100 kHz <b>${fix(at(1e5), 0)} dBc/Hz</b>, a 400 kHz <b>${fix(at(4e5), 0)}</b>, a 2 MHz <b>${fix(at(2e6), 0)}</b>. $N = f_{VCO}/f_{ref} \\approx ${fix(N, 1)}$: il rumore di riferimento in banda è alzato di $20\\log_{10}N = ${fix(20 * Math.log10(N), 1)}$ dB. Modelli e maschera sono illustrativi, non i valori esatti delle slide.`);
    },
  });

  /* ---------- spettro TX eterodina / omodina ---------- */
  function irr(D, eDeg) {
    const e = (eDeg * Math.PI) / 180, a = 1 + D;
    return 10 * Math.log10((1 + a * a + 2 * a * Math.cos(e)) / (1 + a * a - 2 * a * Math.cos(e)));
  }
  NB.widget("#w-txspec", {
    plots: [{ height: 260, x: [0, 1], y: [-100, 8] }],
    controls: [
      { key: "arch", label: "Architettura", type: "select", options: [["het", "eterodina (IF = 200 MHz)"], ["hom", "omodina"]], value: "hom" },
      { key: "fm", label: "Tono di test $f_m$", min: 50, max: 400, step: 10, value: 200, unit: "kHz" },
      { key: "D", label: "Errore di ampiezza I/Q $\\Delta$", min: 0, max: 10, step: 0.1, value: 2, unit: "%" },
      { key: "e", label: "Errore di fase $\\varepsilon$", min: 0, max: 5, step: 0.1, value: 1, unit: "°" },
      { key: "lo", label: "Fuga del LO (feedthrough)", min: -60, max: -10, step: 1, value: -35, unit: "dBc" },
      { key: "ord", label: "Ordine del filtro RF (eterodina)", min: 1, max: 6, step: 1, value: 3 },
    ],
    draw(v, [p], W) {
      const R = irr(v.D / 100, v.e);
      if (v.arch === "hom") {
        const fm = v.fm;
        p.view(-1300, 1300, -100, 8);
        p.axes({ xlabel: "offset da f_LO [kHz]", ylabel: "dBc" });
        const xs = [fm, -fm, 0, -3 * fm], ys = [0, -R, v.lo, -45];
        p.stem(xs, ys, { color: "c1", base: -100 });
        p.text(fm, 4, "segnale", { align: "center", size: 11, color: "c1" });
        p.text(-fm, -R + 5, "immagine", { align: "center", size: 11, color: "c2", bg: true });
        p.text(0, v.lo + 5, "LO", { align: "center", size: 11, color: "c4", bg: true });
        p.text(-3 * fm, -40, "f_LO − 3f_m", { align: "center", size: 10, color: "ink3" });
        W.out(`Reiezione d'immagine con $\\Delta = ${fix(v.D, 1)}\\,\\%$, $\\varepsilon = ${fix(v.e, 1)}^\\circ$: <b>${fix(R, 1)} dB</b>. L'immagine è a soli ${2 * fm} kHz dal segnale (o, con un segnale vero a banda larga, sovrapposta al canale speculare): nessun filtro RF può toglierla, si migliora solo con la precisione del circuito o con la calibrazione digitale. Valori tipici di un circuito integrato: 30–40 dB.`);
      } else {
        const fLO = 700, fIF = 200, frf = fLO + fIF, fim = fLO - fIF, B = 60;
        const att = (f) => 10 * Math.log10(1 + Math.pow(((f / frf - frf / f) * frf) / B, 2 * v.ord));
        p.view(400, 1000, -100, 8);
        p.axes({ xlabel: "f [MHz]", ylabel: "dBc" });
        p.fn((f) => -att(f), { color: "c3", width: 1.4, dash: [5, 4] });
        const xs = [frf, fim, fLO], ys = [0, -att(fim), v.lo - att(fLO)];
        p.stem(xs, ys, { color: "c1", base: -100 });
        p.text(frf, 4, "f_RF = f_LO + f_IF", { align: "center", size: 11, color: "c1", bg: true });
        p.text(fim, Math.max(-92, -att(fim)) + 6, "immagine", { align: "center", size: 11, color: "c2", bg: true });
        p.text(fLO, Math.max(-92, v.lo - att(fLO)) + 6, "LO", { align: "center", size: 11, color: "c4", bg: true });
        W.out(`Il mixer IF→RF crea l'immagine a $f_{LO}-f_{IF} = ${fim}$ MHz con la stessa ampiezza del segnale. Il filtro RF (tratteggiato, ordine ${v.ord}) la attenua di <b>${fix(att(fim), 0)} dB</b>; il LO a ${fLO} MHz scende a <b>${fix(v.lo - att(fLO), 0)} dBc</b>. L'immagine dovuta agli errori I/Q del modulatore a IF (${fix(R, 0)} dB sotto) cade invece dentro il canale e non è filtrabile.`);
      }
    },
  });
})();
