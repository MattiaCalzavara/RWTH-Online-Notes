/* Capitolo 01: widget */
(function () {
  const { fmt, fix, si } = NB;
  const lg2 = (x) => Math.log2(x);

  /* ---------- incapsulamento ---------- */
  NB.widget("#w-encap", {
    plots: [{ height: 250, x: [0, 100], y: [0, 5], margin: { l: 112, r: 16, t: 12, b: 34 } }],
    legend: [["c1", "dati utili (payload)"], ["c3", "header trasporto"], ["c4", "header IP"], ["c2", "header e FCS Ethernet"], ["ink3", "preambolo e pausa (PHY)"]],
    controls: [
      { key: "pl", label: "Dati dell'applicazione", min: 0, max: 3.165, step: 0.005, value: 2, fmt: (v) => Math.round(Math.pow(10, v)) + " byte" },
      { key: "tr", label: "Protocollo di trasporto", type: "select", options: [["20", "TCP (20 byte)"], ["8", "UDP (8 byte)"]], value: "20" },
    ],
    draw(v, [p], W) {
      const pl = Math.round(Math.pow(10, v.pl)), th = +v.tr;
      const seg = th + pl, pkt = 20 + seg, frm = 14 + pkt + 4, wire = 8 + frm + 12;
      p.view(0, wire * 1.02, 0, 5);
      const rows = [
        ["Applicazione", [["c1", pl]], 0],
        ["Trasporto", [["c3", th], ["c1", pl]], 0],
        ["Rete (IP)", [["c4", 20], ["c3", th], ["c1", pl]], 0],
        ["Collegamento", [["c2", 14], ["c4", 20], ["c3", th], ["c1", pl], ["c2", 4]], 0],
        ["Fisico (sul filo)", [["ink3", 8], ["c2", 14], ["c4", 20], ["c3", th], ["c1", pl], ["c2", 4], ["ink3", 12]], 0],
      ];
      p.axes({ xlabel: "byte", yticks: [], noYLabels: true, ny: 1 });
      rows.forEach(([name, parts], i) => {
        const y = 4.5 - i;
        const tot = parts.reduce((s, q) => s + q[1], 0);
        let x = (wire - tot) / 2;
        parts.forEach(([c, n]) => {
          p.rect(x, y - 0.32, x + n, y + 0.32, { color: c, fill: c, fillAlpha: c === "c1" ? 0.35 : 0.75, width: 1 });
          x += n;
        });
        p.text(p.m.l - 8, p.Y(y), name, { px: true, align: "right", size: 12, color: "ink2" });
      });
      const eff = pl / wire;
      W.out(`<div class="kv"><div><span>byte sul filo</span><b>${wire}</b></div><div><span>di cui utili</span><b>${pl}</b></div><div><span>efficienza</span><b>${fix(eff * 100, 1)} %</b></div><div><span>goodput su un link da 100 Mbit/s</span><b>${fix(100 * eff, 1)} Mbit/s</b></div></div>
      <p class="small" style="margin:.4rem 0 0">${pl < 100 ? "Pacchetti piccoli: più della metà dei byte sono intestazioni. Per voce e IoT si usano tecniche di compressione degli header." : "Con pacchetti grandi l'overhead è di qualche percento, ma non sparisce mai."}</p>`);
    },
  });

  /* ---------- ritardo ---------- */
  NB.widget("#w-delay", {
    plots: [{ height: 150, x: [0, 1], y: [0, 1], margin: { l: 16, r: 16, t: 14, b: 34 } }],
    legend: [["c1", "trasmissione"], ["c2", "propagazione"], ["c6", "ritrasmissioni (media)"], ["c4", "elaborazione + coda"]],
    controls: [
      { key: "size", label: "Dimensione richiesta", min: 2, max: 7, step: 0.05, value: 5, fmt: (v) => si(Math.pow(10, v), "B") },
      { key: "rate", label: "Velocità del collegamento", min: 4, max: 9.5, step: 0.05, value: 7, fmt: (v) => si(Math.pow(10, v), "bit/s") },
      { key: "dist", label: "Distanza", type: "select", options: [["100", "LAN, 100 m"], ["10000", "città, 10 km"], ["6000000", "intercontinentale in fibra, 6000 km"], ["72000000", "satellite GEO, 2 × 36 000 km"]], value: "10000" },
      { key: "per", label: "Packet error rate", min: 0, max: 0.5, step: 0.01, value: 0.05, fmt: (v) => fix(v * 100, 0) + " %" },
      { key: "proc", label: "Elaborazione + coda", min: 0, max: 100, step: 1, value: 5, unit: "ms" },
    ],
    draw(v, [p], W) {
      const bits = 8 * Math.pow(10, v.size), R = Math.pow(10, v.rate), d = +v.dist;
      const vel = d >= 7e7 ? NB.c0 : 2e8; // fibra ~ 2/3 c, satellite nel vuoto
      const Dt = bits / R, Dp = d / vel, Dr = (v.per / (1 - v.per)) * (Dt + 2 * Dp), Dq = v.proc / 1000;
      const tot = Dt + Dp + Dr + Dq;
      p.view(0, tot * 1.05, 0, 1);
      p.axes({ xlabel: "secondi", yticks: [], noYLabels: true, xfmt: (x) => (tot < 1 ? fmt(x * 1000, 3) + " ms" : fmt(x, 3) + " s") });
      let x = 0;
      [["c1", Dt], ["c2", Dp], ["c6", Dr], ["c4", Dq]].forEach(([c, w]) => {
        if (w > 0) p.rect(x, 0.3, x + w, 0.7, { color: c, fill: c, fillAlpha: 0.6, width: 1 });
        x += w;
      });
      const ms = (s) => (s < 1 ? fix(s * 1000, 2) + " ms" : fix(s, 3) + " s");
      W.out(`<div class="kv"><div><span>$D_{\\text{trasm}} = \\frac{\\text{bit}}{R}$</span><b>${ms(Dt)}</b></div><div><span>$D_{\\text{prop}} = \\frac{d}{v}$</span><b>${ms(Dp)}</b></div><div><span>$D_{\\text{ritrasm}}$</span><b>${ms(Dr)}</b></div><div><span>elab. + coda</span><b>${ms(Dq)}</b></div><div><span>totale</span><b>${ms(tot)}</b></div></div>
      <p class="small" style="margin:.4rem 0 0">Ritrasmissioni medie: con probabilità di errore $p$ servono in media $p/(1-p)$ tentativi extra, ciascuno costa trasmissione + andata e ritorno. Velocità di propagazione: ${d >= 7e7 ? "$c$ nel vuoto" : "circa $2\\cdot10^8$ m/s in fibra o rame"}.</p>`);
    },
  });

  /* ---------- QoS ---------- */
  const QOS = [
    ["Email", 5, "non critico", 0.01, 1e3, 1e5, "< 5 s", "&lt; 1%", "&lt; 100 kbps"],
    ["Navigazione web", 0.5, 0.1, 0.01, 1e6, 1e7, "< 500 ms", "&lt; 1%", "1–10 Mbps"],
    ["Messaggistica istantanea", 1, 0.1, 0.01, 1e3, 1e5, "< 1 s", "&lt; 1%", "&lt; 100 kbps"],
    ["Streaming audio", 1, 0.05, 0.01, 1.28e5, 3.2e5, "< 1 s (buffer)", "&lt; 1%", "128–320 kbps"],
    ["Voce su IP", 0.15, 0.03, 0.01, 6.4e4, 1.28e5, "< 150 ms", "&lt; 1%", "64–128 kbps"],
    ["Videoconferenza", 0.15, 0.02, 0.01, 1e6, 8e6, "< 150 ms", "&lt; 1%", "1–8 Mbps"],
    ["Streaming video HD", 1, 0.05, 0.01, 5e6, 2.5e7, "< 1 s (buffer)", "&lt; 1%", "5–25 Mbps"],
    ["Gaming online", 0.05, 0.01, 0.005, 1e6, 1e7, "< 50 ms", "&lt; 0,5%", "1–10 Mbps"],
    ["Cloud gaming", 0.02, 0.005, 0.001, 1.5e7, 5e7, "< 20 ms", "&lt; 0,1%", "15–50 Mbps"],
    ["Telemetria IoT", 1, "non critico", 0.01, 1e3, 1e6, "< 1 s", "&lt; 1%", "1 kbps–1 Mbps"],
    ["Videosorveglianza", 0.2, 0.05, 0.001, 2e6, 2e7, "< 200 ms", "&lt; 0,1%", "2–20 Mbps"],
    ["Comunicazione veicolare", 0.1, 0.02, 0.001, 1e4, 1e5, "< 100 ms", "&lt; 0,1%", "10–100 kbps"],
    ["Monitoraggio industriale", 0.1, 0.01, 0.001, 1e5, 1e7, "< 100 ms", "&lt; 0,1%", "100 kbps–10 Mbps"],
    ["Controllo di robot", 0.01, 0.001, 1e-5, 1e6, 5e7, "< 10 ms", "&lt; 10⁻⁵", "1–50 Mbps"],
    ["Motion control", 0.003, 0.0001, 1e-6, 1e6, 1e7, "< 1–5 ms", "&lt; 10⁻⁶", "1–10 Mbps"],
    ["Sistemi di emergenza e sicurezza", 0.005, 0.001, 1e-6, 1e3, 3e4, "< 5 ms", "&lt; 10⁻⁶", "bassa"],
  ];
  const lossCol = (l) => (l >= 0.01 ? "c3" : l >= 0.005 ? "c1" : l >= 0.001 ? "c4" : "c6");
  const jit = (j) => (typeof j === "string" ? j : j >= 0.001 ? "&lt; " + Math.round(j * 1000) + " ms" : "&lt; " + fix(j * 1000, 1) + " ms");
  const tbody = document.querySelector("#qos-table tbody");
  let QW;
  if (tbody) {
    tbody.innerHTML = QOS.map((r, i) => `<tr data-i="${i}"><td><i style="display:inline-block;width:.7rem;height:.7rem;border-radius:50%;margin-right:.4rem;background:var(--${lossCol(r[3])})"></i>${r[0]}</td><td>${r[6].replace("<", "&lt;")}</td><td>${jit(r[2])}</td><td>${r[7]}</td><td>${r[8]}</td></tr>`).join("");
    tbody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("mouseenter", () => { if (QW) { QW.state.hi = +tr.dataset.i; QW.update(); } });
      tr.addEventListener("mouseleave", () => { if (QW) { QW.state.hi = -1; QW.update(); } });
    });
  }
  QW = NB.widget("#w-qos", {
    plots: [{ height: 380, x: [5e2, 1e8], y: [5e-4, 10], xlog: true, ylog: true, margin: { l: 56, r: 16, t: 14, b: 36 } }],
    legend: [["c3", "perdita < 1%"], ["c1", "< 0,5%"], ["c4", "< 0,1%"], ["c6", "≤ 10⁻⁵"]],
    init(W) {
      W.state.hi = -1;
      W.P[0].onPointer((e) => {
        if (e.type === "leave") { W.state.hi = -1; W.update(); return; }
        if (e.type !== "move") return;
        let best = -1, bd = 1e9;
        QOS.forEach((r, i) => {
          const py = W.P[0].Y(r[1]);
          const x1 = W.P[0].X(r[4]), x2 = W.P[0].X(r[5]);
          const dx = e.px < x1 ? x1 - e.px : e.px > x2 ? e.px - x2 : 0;
          const d = Math.hypot(dx, e.py - py);
          if (d < bd) { bd = d; best = i; }
        });
        const nh = bd < 30 ? best : -1;
        if (nh !== W.state.hi) { W.state.hi = nh; W.update(); }
      });
    },
    draw(v, [p], W) {
      p.axes({ xlabel: "banda tipica [bit/s]", ylabel: "ritardo massimo [s]" });
      QOS.forEach((r, i) => {
        const hi = i === W.state.hi;
        const c = lossCol(r[3]);
        p.path([r[4], r[5]], [r[1], r[1]], { color: c, width: hi ? 7 : 4, alpha: W.state.hi >= 0 && !hi ? 0.35 : 1 });
        p.dots([Math.sqrt(r[4] * r[5])], [r[1]], { color: c, r: hi ? 5 : 3 });
        const below = !hi && (i === 2 || i === 11 || i === 12);
        if (hi || W.state.hi < 0) p.text(Math.sqrt(r[4] * r[5]), r[1], r[0], { dy: below ? 12 : -11, align: "center", size: hi ? 13 : 10.5, color: hi ? "ink" : "ink2", bold: hi, bg: hi });
      });
      if (tbody) tbody.querySelectorAll("tr").forEach((tr) => tr.classList.toggle("qos-hl", +tr.dataset.i === W.state.hi));
      const r = QOS[W.state.hi];
      W.out(r ? `<b>${r[0]}</b>: ritardo ${r[6].replace("<", "&lt;")}, jitter ${jit(r[2])}, perdita ${r[7]}, banda ${r[8]}.` : "In basso a destra stanno le applicazioni più difficili: tanta banda e pochissimo ritardo (cloud gaming, controllo di robot). In basso a sinistra quelle che chiedono poca banda ma affidabilità e latenza estreme (sicurezza, motion control): il caso URLLC del 5G.");
    },
  });

  /* ---------- Shannon ---------- */
  NB.widget("#w-shannon", {
    row: true,
    plots: [
      { height: 270, x: [-10, 40], y: [0, 14], title: "C/B in funzione dell'SNR" },
      { height: 270, x: [0, 50], y: [0, 10], title: "C in funzione di B, potenza fissa" },
    ],
    controls: [
      { key: "snr", label: "SNR", min: -10, max: 40, step: 0.5, value: 20, unit: "dB" },
      { key: "B", label: "Banda $B$", min: 0.1, max: 50, step: 0.1, value: 10, unit: "MHz" },
      { key: "pn", label: "$P/N_0$ (potenza ricevuta / densità di rumore)", min: 60, max: 80, step: 0.5, value: 70, unit: "dB·Hz" },
      { key: "apx", label: "Mostra le approssimazioni", type: "check", value: true },
    ],
    draw(v, [a, b], W) {
      const s = NB.undb(v.snr);
      a.axes({ xlabel: "SNR [dB]", ylabel: "bit/s/Hz" });
      if (v.apx) {
        a.fn((d) => d / (10 * Math.log10(2)), { color: "c4", width: 1.3, dash: [5, 4], from: 5 });
        a.fn((d) => NB.undb(d) / Math.LN2, { color: "c3", width: 1.3, dash: [5, 4], to: 5 });
        a.text(32, 32 / 3.01 + 0.6, "≈ SNR_dB / 3", { color: "c4", size: 11, align: "center" });
        a.text(-4, 2.3, "≈ SNR / ln 2", { color: "c3", size: 11, align: "center" });
      }
      a.fn((d) => lg2(1 + NB.undb(d)), { color: "c1", width: 2.4 });
      a.dots([v.snr], [lg2(1 + s)], { color: "c2", r: 5 });
      // destra
      const pn = NB.undb(v.pn); // Hz
      const cinf = pn / Math.LN2 / 1e6;
      b.view(0, 50, 0, Math.max(1, cinf * 1.15));
      b.axes({ xlabel: "B [MHz]", ylabel: "C [Mbit/s]" });
      b.hline(cinf, { color: "c4" });
      b.text(49, cinf, "limite 1,44·P/N₀", { align: "right", base: "bottom", dy: -3, color: "c4", size: 11 });
      b.fn((Bm) => (Bm * 1e6 * lg2(1 + pn / (Bm * 1e6))) / 1e6, { color: "c1", width: 2.4, from: 0.01 });
      const cB = (v.B * 1e6 * lg2(1 + pn / (v.B * 1e6))) / 1e6;
      b.dots([v.B], [cB], { color: "c2", r: 5 });
      const C = v.B * 1e6 * lg2(1 + s);
      W.out(`<div class="kv"><div><span>Sinistra: $C = B\\log_2(1+\\snr)$</span><b>${fix(v.B, 1)} MHz × ${fix(lg2(1 + s), 2)} = ${si(C, "bit/s")}</b></div>
      <div><span>+3 dB di SNR</span><b>${si(v.B * 1e6 * lg2(1 + 2 * s) - C, "bit/s")} in più</b></div>
      <div><span>banda doppia, stesso SNR</span><b>${si(C, "bit/s")} in più</b></div></div>
      <p class="small" style="margin:.4rem 0 0">Destra: con $P/N_0$ fissato, SNR $= P/(N_0B)$ = ${fix(v.pn - 10 * Math.log10(v.B * 1e6), 1)} dB alla banda scelta, $C$ = ${fix(cB, 2)} Mbit/s. Allargare la banda aiuta molto finché l'SNR è alto (regime <em>limitato in banda</em>), quasi nulla quando l'SNR scende sotto 0 dB (regime <em>limitato in potenza</em>).</p>`);
    },
  });

  /* ---------- efficienza ---------- */
  NB.widget("#w-eff", {
    plots: [{ height: 240, x: [-5, 40], y: [0, 14] }],
    controls: [
      { key: "R", label: "Data rate $R$", min: 4, max: 9.5, step: 0.05, value: 8, fmt: (v) => si(Math.pow(10, v), "bit/s") },
      { key: "B", label: "Banda $B$", min: 0.2, max: 100, step: 0.2, value: 20, unit: "MHz" },
      { key: "P", label: "Potenza consumata $P$", min: -2, max: 2, step: 0.05, value: 0, fmt: (v) => si(Math.pow(10, v), "W") },
      { key: "snr", label: "SNR del canale", min: -5, max: 40, step: 0.5, value: 20, unit: "dB" },
    ],
    draw(v, [p], W) {
      const R = Math.pow(10, v.R), B = v.B * 1e6, P = Math.pow(10, v.P);
      const eta = R / B, ee = R / P, lim = lg2(1 + NB.undb(v.snr));
      p.view(-5, 40, 0, Math.max(14, eta * 1.15));
      p.axes({ xlabel: "SNR [dB]", ylabel: "bit/s/Hz" });
      p.fn((d) => lg2(1 + NB.undb(d)), { color: "c1", width: 2.2, fillTo: 0, fillAlpha: 0.08 });
      p.text(36, lg2(1 + NB.undb(36)) + 0.7, "limite di Shannon", { align: "right", color: "c1", size: 11 });
      const ok = eta <= lim;
      p.dots([v.snr], [eta], { color: ok ? "c3" : "c6", r: 6 });
      const need = 10 * Math.log10(Math.pow(2, eta) - 1);
      W.out(`<div class="kv"><div><span>$\\eta_{SE} = R/B$</span><b>${fix(eta, 2)} bit/s/Hz</b></div><div><span>$\\eta_{EE} = R/P$</span><b>${si(ee, "bit/J")}</b> (${si(1 / ee, "J")} per bit)</div><div><span>Shannon a ${v.snr} dB</span><b>${fix(lim, 2)} bit/s/Hz</b></div><div><span>SNR minimo per questo $\\eta$</span><b>${fix(need, 1)} dB</b></div></div>
      <p class="small" style="margin:.4rem 0 0">${ok ? '<span class="good">Possibile in teoria</span>: il punto è sotto la curva.' : '<span class="bad">Impossibile</span>: nessun sistema può superare il limite di Shannon con questo SNR.'} SNR minimo: $2^{\\eta}-1$.</p>`);
    },
  });

  /* ---------- standard ---------- */
  const STD = [
    ["NMT-450", 1981, 0.45, null, 0.025, null, "1G analogico"],
    ["GSM (2G)", 1991, 0.52, null, 0.2, 0.104, "0,013 × 8 slot"],
    ["WCDMA/FDD (3G)", 2001, 0.077, null, 5, 0.384, "prestazione di sistema superiore al GSM"],
    ["GSM+EDGE (2.5G)", 2003, 1.0, null, 0.2, 0.27, "massimo teorico 1,92"],
    ["IEEE 802.11a/g", 2003, 2.7, null, 20, 54, ""],
    ["HSDPA (3.5G)", 2007, 4.22, null, 5, 21.1, ""],
    ["IEEE 802.11n", 2007, 3.61, 15.0, 20, 72.2, "MIMO 4×4 su 40 MHz: 150 Mbit/s"],
    ["LTE (4G)", 2009, 4.08, 16.32, 20, 81.6, "MIMO 4×4"],
    ["DVB-T2", 2009, 5.7, null, 8, 45.5, "TV digitale terrestre"],
    ["IEEE 802.11ac", 2012, 5.42, 43.3, 80, 433, "MIMO 8×8; 867 Mbit/s su 160 MHz"],
    ["LTE-A", 2013, 3.75, 30.0, 20, 75, "MIMO 8×8"],
    ["ADSL2+ (DL)", 2008, 13.59, null, 2.109, 28, "doppino telefonico, cablato"],
  ];
  NB.widget("#w-std", {
    plots: [{ height: 300, x: [1978, 2016], y: [0.05, 60], ylog: true, margin: { l: 50, r: 16, t: 14, b: 36 } }],
    legend: [["c1", "SISO (una antenna per lato)"], ["c2", "con MIMO"]],
    controls: [
      { key: "s", label: "Standard", type: "select", options: STD.map((s, i) => [i, s[0]]), value: 7 },
      { key: "mimo", label: "Mostra i valori MIMO", type: "check", value: true },
    ],
    draw(v, [p], W) {
      p.axes({ xlabel: "anno", ylabel: "bit/s/Hz", xfmt: (x) => String(Math.round(x)), yfmt: (y) => fmt(y, 2) });
      STD.forEach((s, i) => {
        const sel = i === v.s;
        if (v.mimo && s[3]) {
          p.path([s[1], s[1]], [s[2], s[3]], { color: "c2", width: 1, dash: [3, 3] });
          p.dots([s[1]], [s[3]], { color: "c2", r: sel ? 6 : 4 });
        }
        p.dots([s[1]], [s[2]], { color: "c1", r: sel ? 7 : 4 });
        p.text(s[1], s[2], s[0], { dx: 7, size: sel ? 12.5 : 10.5, color: sel ? "ink" : "ink3", bold: sel, bg: sel });
      });
      const s = STD[v.s];
      const chk = s[5] != null ? `$R = \\eta B = ${fmt(s[2], 3)} \\times ${fmt(s[4], 4)}\\text{ MHz} = ${fmt(s[2] * s[4], 3)}$ Mbit/s (tabella: ${fmt(s[5], 3)} Mbit/s)` : `banda per portante ${fmt(s[4], 3)} MHz`;
      W.out(`<b>${s[0]}</b>, ${s[1]}: ${fmt(s[2], 3)} bit/s/Hz SISO${s[3] ? ", " + fmt(s[3], 4) + " bit/s/Hz con MIMO" : ""}. ${chk}. ${s[6]}`);
    },
  });
})();
