/* Capitolo 03: codifica di canale, widget */
(function () {
  const { fmt, fix } = NB;

  /* ---------- helper ---------- */
  // riga di bit come bottoni. cls(i) -> classi extra, click -> data-row/data-i
  function bitRow(arr, row, cls, opts = {}) {
    return `<div class="bits">` + arr.map((b, i) => {
      const c = cls ? cls(i, b) : "";
      const sep = opts.sepAfter && opts.sepAfter.includes(i) ? `<span class="sep"></span>` : "";
      const dis = opts.disabled ? " disabled" : "";
      const st = opts.style ? ` style="${opts.style(i)}"` : "";
      const tip = opts.tip ? ` data-tip="${opts.tip(i)}"` : "";
      return `<button type="button" class="bit ${c}" data-row="${row}" data-i="${i}"${dis}${st}${tip}>${b}</button>${sep}`;
    }).join("") + `</div>`;
  }
  const lab = (s) => `<div class="rowlab">${s}</div>`;
  // delega dei click sui bit dentro il corpo del widget
  function onBits(W, fn) {
    W.body.addEventListener("click", (e) => {
      const b = e.target.closest(".bit");
      if (!b || b.disabled) return;
      fn(b.dataset.row, +b.dataset.i);
      W.update();
    });
  }
  const toBits = (s) => s.split("").map(Number);
  const xorArr = (a, b) => a.map((x, i) => x ^ b[i]);
  const weight = (a) => a.reduce((s, x) => s + x, 0);
  function binom(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; }

  // divisione modulo 2: restituisce passi e resto
  function mod2div(dividend, P) {
    const w = dividend.slice(), steps = [];
    for (let i = 0; i + P.length <= w.length; i++) {
      if (w[i] === 1) {
        for (let j = 0; j < P.length; j++) w[i + j] ^= P[j];
        steps.push({ i, after: w.slice() });
      }
    }
    return { steps, rem: w.slice(w.length - (P.length - 1)) };
  }

  /* ---------- canale binario simmetrico ---------- */
  NB.widget("#w-bsc", {
    html: `<div id="bsc-frame"></div>`,
    plots: [{ height: 220, x: [1, 1e5], y: [0, 1.05], xlog: true, title: "P₁ = (1 − P_b)^F" }],
    controls: [
      { key: "pe", label: "BER del canale $P_b$", min: -6, max: -1, step: 0.1, value: -3, fmt: (v) => fmt(Math.pow(10, v), 2) },
      { key: "fe", label: "Lunghezza del frame $F$", min: 0, max: 5, step: 0.05, value: 3, fmt: (v) => Math.round(Math.pow(10, v)) + " bit" },
      { type: "button", label: "Invia un frame", onClick: (W) => { W.state.mode = "one"; W.state.seed = Math.random(); } },
      { type: "button", label: "Invia 1000 frame", onClick: (W) => { W.state.mode = "many"; W.state.seed = Math.random(); } },
    ],
    draw(v, [p], W) {
      const pb = Math.pow(10, v.pe), F = Math.max(1, Math.round(Math.pow(10, v.fe)));
      const P1 = Math.pow(1 - pb, F);
      p.axes({ xlabel: "F [bit]", ny: 5 });
      p.fn((f) => Math.pow(1 - pb, f), { color: "c1", width: 2.2 });
      p.vline(F, { color: "ink3" });
      p.dots([F], [P1], { color: "c1", r: 5 });
      let sim = "";
      const st = W.state, box = W.body.querySelector("#bsc-frame");
      // frame singolo: mostriamo al massimo 64 bit
      if (st.mode === "one") {
        const n = Math.min(F, 64);
        let errs = 0; const shown = [];
        for (let i = 0; i < F; i++) { const e = Math.random() < pb ? 1 : 0; errs += e; if (i < n) shown.push(e); }
        st.lastOne = { shown, errs, F };
        st.mode = null;
      }
      if (st.lastOne && st.lastOne.F === F) {
        const o = st.lastOne;
        box.innerHTML = lab(`Vettore errore $\\mathbf e$ dell'ultimo frame (primi ${o.shown.length} bit su ${F}): ${o.errs} bit errati`) +
          bitRow(o.shown, "e", (i, b) => (b ? "err" : ""), { disabled: true });
        NB.renderMath(box);
      } else box.innerHTML = `<p class="small" style="margin:0">Premi "Invia un frame" per vedere quali bit sbaglia il canale.</p>`;
      if (st.mode === "many") {
        const lp = Math.log(1 - pb);
        let ok = 0;
        for (let k = 0; k < 1000; k++) { const u = Math.random(); const first = Math.floor(Math.log(u) / lp); if (first >= F) ok++; }
        st.many = { ok, F, pb };
        st.mode = null;
      }
      if (st.many && st.many.F === F && st.many.pb === pb) {
        p.dots([F], [st.many.ok / 1000], { color: "c2", r: 5, hollow: true });
        sim = `<div><span>simulazione</span><b>${st.many.ok}/1000 frame senza errori</b></div>`;
      }
      W.out(`<div class="kv"><div><span>$P_1$</span><b>${fmt(P1, 4)}</b></div><div><span>$P_2 = 1-P_1$</span><b>${fmt(1 - P1, 4)}</b></div><div><span>$F\\,P_b$</span><b>${fmt(F * pb, 3)}</b></div>${sim}</div>
        <p class="small" style="margin:.35rem 0 0">${F * pb < 0.1 ? "Qui $F P_b$ è piccolo e $1-P_1\\approx F P_b$." : "Qui $F P_b$ non è piccolo: l'approssimazione lineare non vale più, e quasi ogni frame contiene errori."}</p>`);
    },
  });

  /* ---------- parità ---------- */
  NB.widget("#w-parity", {
    html: `<div id="par-body"></div>`,
    controls: [{ key: "mode", label: "Tipo di parità", type: "select", options: [["even", "pari"], ["odd", "dispari"]], value: "even" },
      { type: "button", label: "Togli gli errori", onClick: (W) => { W.state.err = new Set(); } }],
    init(W) {
      W.state.d = [1, 1, 1, 0, 0, 0, 1]; W.state.err = new Set();
      onBits(W, (row, i) => {
        if (row === "d") W.state.d[i] ^= 1;
        if (row === "r") { W.state.err.has(i) ? W.state.err.delete(i) : W.state.err.add(i); }
      });
    },
    draw(v, P, W) {
      const st = W.state;
      const ones = weight(st.d);
      const pbit = v.mode === "even" ? ones % 2 : 1 - (ones % 2);
      const c = st.d.concat([pbit]);
      const r = c.map((b, i) => (st.err.has(i) ? 1 - b : b));
      const rOnes = weight(r);
      const okPar = v.mode === "even" ? rOnes % 2 === 0 : rOnes % 2 === 1;
      const ne = st.err.size;
      W.body.querySelector("#par-body").innerHTML =
        lab("Dati (7 bit, clicca per cambiarli)") + bitRow(st.d, "d") +
        lab(`Trasmesso: dati + bit di parità ${v.mode === "even" ? "pari" : "dispari"}`) + bitRow(c, "c", (i) => (i === 7 ? "p" : ""), { disabled: true, sepAfter: [6] }) +
        lab("Ricevuto (clicca per invertire un bit)") + bitRow(r, "r", (i) => (st.err.has(i) ? "err" : i === 7 ? "p" : ""), { sepAfter: [6] });
      let verdict;
      if (ne === 0) verdict = `<span class="good">Nessun errore, il controllo passa.</span>`;
      else if (!okPar) verdict = `<span class="good">${ne} errore/i: il numero di 1 ha la parità sbagliata, errore rilevato.</span>`;
      else verdict = `<span class="bad">${ne} errori: la parità è ancora giusta, l'errore passa inosservato.</span>`;
      W.out(`Numero di 1 ricevuti: <b>${rOnes}</b>. Controllo: ${okPar ? "parità corretta" : "parità violata"}. ${verdict}`);
    },
  });

  /* ---------- CRC ---------- */
  NB.widget("#w-crc", {
    html: `<div id="crc-body"></div>`,
    controls: [
      { key: "D", label: "Dati $D$", type: "text", value: "1010001101" },
      { key: "P", label: "Divisore $P$", type: "text", value: "110101" },
      { type: "button", label: "Passo", onClick: (W) => { W.state.k++; } },
      { type: "button", label: "Tutto", onClick: (W) => { W.state.k = 1e9; } },
      { type: "button", label: "Ricomincia", onClick: (W) => { W.state.k = 0; W.state.err = new Set(); } },
    ],
    init(W) {
      W.state.k = 0; W.state.err = new Set(); W.state.key = "";
      onBits(W, (row, i) => { if (row === "t") { W.state.err.has(i) ? W.state.err.delete(i) : W.state.err.add(i); } });
    },
    draw(v, P, W) {
      const st = W.state, box = W.body.querySelector("#crc-body");
      const Ds = (v.D || "").trim(), Ps = (v.P || "").trim();
      if (!/^[01]+$/.test(Ds) || !/^1[01]*1$/.test(Ps) || Ps.length < 2) {
        box.innerHTML = `<p class="bad" style="margin:0">Scrivi solo 0 e 1. Il divisore deve iniziare e finire con 1 e avere almeno 2 bit.</p>`;
        W.out(""); return;
      }
      const key = Ds + "/" + Ps;
      if (key !== st.key) { st.key = key; st.k = 0; st.err = new Set(); }
      const D = toBits(Ds), Pb = toBits(Ps), r = Pb.length - 1;
      const dividend = D.concat(new Array(r).fill(0));
      const { steps, rem } = mod2div(dividend, Pb);
      const k = Math.min(st.k, steps.length);
      st.k = k;
      // rendering della divisione
      const L = dividend.length;
      const fmtReg = (w, hiFrom, hiLen) => w.map((b, j) => {
        const inWin = hiFrom != null && j >= hiFrom && j < hiFrom + hiLen;
        const done = k === steps.length && j >= L - r;
        return `<span class="${inWin ? "cur" : ""} ${done ? "rem" : ""}">${b}</span>`;
      }).join("");
      let lines = `<span class="muted">  </span>${fmtReg(dividend, steps[0] && k > 0 ? steps[0].i : null, Pb.length)}   <span class="muted">D seguito da ${r} zeri</span>\n`;
      let prev = dividend;
      for (let s = 0; s < k; s++) {
        const stp = steps[s];
        lines += `<span class="x">⊕ ${" ".repeat(stp.i)}${Ps}</span>\n`;
        const nextWin = s + 1 < k ? steps[s + 1].i : null;
        lines += `<span class="muted">= </span>${fmtReg(stp.after, nextWin, Pb.length)}\n`;
        prev = stp.after;
      }
      let html = `<div class="crc-div">${lines}</div>`;
      if (k < steps.length) {
        html += `<p class="small" style="margin:.2rem 0 0">Passo ${k} di ${steps.length}. Regola: si cerca il primo 1 a sinistra e ci si mette sotto il divisore, poi XOR colonna per colonna.</p>`;
        box.innerHTML = html;
        W.out(`Divisione in corso: premi "Passo" o "Tutto".`);
        return;
      }
      const T = D.concat(rem);
      const Rx = T.map((b, i) => (st.err.has(i) ? 1 - b : b));
      const rx = mod2div(Rx, Pb).rem;
      const remOK = weight(rx) === 0;
      html += lab(`Resto $R$ = <b>${rem.join("")}</b> (${r} bit). Frame trasmesso $T$ = dati + resto:`) +
        bitRow(T, "t0", (i) => (i >= D.length ? "p" : ""), { disabled: true, sepAfter: [D.length - 1] }) +
        lab("Frame ricevuto: clicca un bit per introdurre un errore") +
        bitRow(Rx, "t", (i) => (st.err.has(i) ? "err" : i >= D.length ? "p" : ""), { sepAfter: [D.length - 1] });
      box.innerHTML = html;
      NB.renderMath(box);
      const ne = st.err.size;
      let verdict;
      if (ne === 0) verdict = `<span class="good">Resto nullo: frame accettato.</span>`;
      else if (!remOK) verdict = `<span class="good">Resto diverso da zero: errore rilevato.</span>`;
      else verdict = `<span class="bad">Resto nullo nonostante ${ne} errori: il polinomio d'errore è divisibile per $P(X)$, l'errore passa.</span>`;
      W.out(`Il ricevitore divide il frame ricevuto per $P$ = ${Ps}: resto <b>${rx.join("")}</b>. ${verdict}`);
    },
  });

  /* ---------- distanza di Hamming ---------- */
  NB.widget("#w-dist", {
    html: `<div id="dist-body"></div>`,
    controls: [
      { key: "a", label: "$\\mathbf v_1$", type: "text", value: "011011" },
      { key: "b", label: "$\\mathbf v_2$", type: "text", value: "110001" },
    ],
    draw(v, P, W) {
      const box = W.body.querySelector("#dist-body");
      const a = (v.a || "").trim(), b = (v.b || "").trim();
      if (!/^[01]+$/.test(a) || !/^[01]+$/.test(b)) { box.innerHTML = `<p class="bad" style="margin:0">Solo 0 e 1.</p>`; W.out(""); return; }
      if (a.length !== b.length) { box.innerHTML = `<p class="bad" style="margin:0">Le due parole devono avere la stessa lunghezza (ora ${a.length} e ${b.length}).</p>`; W.out(""); return; }
      const A = toBits(a), B = toBits(b), X = xorArr(A, B);
      box.innerHTML = lab("$\\mathbf v_1$") + bitRow(A, "a", (i) => (X[i] ? "err" : ""), { disabled: true }) +
        lab("$\\mathbf v_2$") + bitRow(B, "b", (i) => (X[i] ? "err" : ""), { disabled: true }) +
        lab("$\\mathbf v_1 \\oplus \\mathbf v_2$") + bitRow(X, "x", (i) => (X[i] ? "p" : ""), { disabled: true });
      NB.renderMath(box);
      W.out(`$d_H(\\mathbf v_1,\\mathbf v_2) = \\omega_H(\\mathbf v_1\\oplus\\mathbf v_2) = ${weight(X)}$: le parole differiscono in ${weight(X)} posizioni su ${A.length}.`);
    },
  });

  /* ---------- decodifica al più vicino ---------- */
  const CW5 = [["00", "00000"], ["01", "00111"], ["10", "11001"], ["11", "11110"]];
  NB.widget("#w-decode", {
    html: `<div id="dec-body"></div>`,
    plots: [{ height: 210, x: [-0.6, 3.6], y: [0, 5.5], margin: { l: 40, r: 16, t: 14, b: 40 } }],
    controls: [
      { type: "button", label: "Esempio 1: 00100", onClick: (W) => { W.state.r = toBits("00100"); } },
      { type: "button", label: "Esempio 2: 01100", onClick: (W) => { W.state.r = toBits("01100"); } },
    ],
    init(W) {
      W.state.r = toBits("00100");
      onBits(W, (row, i) => { if (row === "r") W.state.r[i] ^= 1; });
    },
    draw(v, [p], W) {
      const r = W.state.r;
      const ds = CW5.map(([, c]) => weight(xorArr(r, toBits(c))));
      const m = Math.min(...ds), winners = ds.map((d, i) => (d === m ? i : -1)).filter((i) => i >= 0);
      W.body.querySelector("#dec-body").innerHTML = lab("Parola ricevuta (clicca i bit)") + bitRow(r, "r");
      p.axes({ xticks: [], yticks: [0, 1, 2, 3, 4, 5], ylabel: "d_H", noXLabels: true });
      ds.forEach((d, i) => {
        const win = winners.includes(i);
        p.rect(i - 0.3, 0, i + 0.3, d, { color: win ? (winners.length > 1 ? "c6" : "c3") : "c1", fillAlpha: win ? 0.45 : 0.18 });
        p.text(i, d + 0.3, String(d), { align: "center", font: "mono", color: "ink" });
        p.text(i, -0.35, CW5[i][1] + "  (" + CW5[i][0] + ")", { align: "center", base: "top", font: "mono", size: 11, dy: 6 });
      });
      const isCW = m === 0;
      let msg;
      if (isCW) msg = `<span class="good">È un codeword valido (${CW5[winners[0]][1]}): nessun errore rilevato, dati ${CW5[winners[0]][0]}.</span>`;
      else if (winners.length === 1) msg = `Non è un codeword: errore rilevato. Il più vicino è <b>${CW5[winners[0]][1]}</b> (distanza ${m}): si decide per i dati <b>${CW5[winners[0]][0]}</b>.`;
      else msg = `<span class="bad">Non è un codeword e ${winners.map((i) => CW5[i][1]).join(" e ")} sono tutti a distanza ${m}: il decodificatore non può decidere, sa solo che ci sono errori.</span>`;
      W.out(msg + ` <span class="small">Questo codice ha $d_{\\min}=3$, quindi $t=1$.</span>`);
    },
  });

  /* ---------- guadagno di codifica ---------- */
  const CODES = {
    h74: { n: 7, k: 4, t: 1, name: "Hamming (7,4)" },
    h1511: { n: 15, k: 11, t: 1, name: "Hamming (15,11)" },
    g2312: { n: 23, k: 12, t: 3, name: "Golay (23,12), t = 3" },
    rep3: { n: 3, k: 1, t: 1, name: "Ripetizione (3,1)" },
  };
  const unc = (db) => NB.Q(Math.sqrt(2 * NB.undb(db)));
  function coded(db, c) {
    const R = c.k / c.n, p = NB.Q(Math.sqrt(2 * R * NB.undb(db)));
    let s = 0;
    for (let j = c.t + 1; j <= c.n; j++) s += (j + c.t) * binom(c.n, j) * Math.pow(p, j) * Math.pow(1 - p, c.n - j);
    return Math.min(0.5, s / c.n);
  }
  function solve(f, target) {
    let lo = -2, hi = 25;
    if (f(hi) > target) return NaN;
    for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (f(mid) > target) lo = mid; else hi = mid; }
    return hi;
  }
  NB.widget("#w-gain", {
    plots: [{ height: 300, x: [0, 14], y: [1e-9, 0.5], ylog: true }],
    legend: [["c1", "senza codifica (BPSK)"], ["c2", "con codifica"], ["c4", "BER obiettivo"]],
    controls: [
      { key: "code", label: "Codice", type: "select", options: Object.keys(CODES).map((k) => [k, CODES[k].name]), value: "g2312" },
      { key: "tg", label: "BER obiettivo", min: -8, max: -2, step: 0.5, value: -6, fmt: (v) => NB.pow10(v) },
    ],
    draw(v, [p], W) {
      const c = CODES[v.code], target = Math.pow(10, v.tg);
      p.axes({ xlabel: "E_b/N_0 [dB]" });
      p.fn(unc, { color: "c1", width: 2.2 });
      p.fn((d) => coded(d, c), { color: "c2", width: 2.2 });
      p.hline(target, { color: "c4", dash: [5, 4], width: 1.3 });
      const x1 = solve(unc, target), x2 = solve((d) => coded(d, c), target);
      if (isFinite(x1)) p.vline(x1, { color: "c1", dash: [2, 3] });
      if (isFinite(x2)) p.vline(x2, { color: "c2", dash: [2, 3] });
      if (isFinite(x1) && isFinite(x2)) {
        p.arrow(x1, target * 3, x2, target * 3, { color: "ink", width: 1.4, head: 7 });
        p.text((x1 + x2) / 2, target * 8, fix(x1 - x2, 2) + " dB", { align: "center", color: "ink", bg: true, bold: true });
      }
      // punto d'incrocio
      let cross = NaN;
      for (let d = 0; d < 14; d += 0.02) { if (coded(d, c) < unc(d)) { cross = d; break; } }
      W.out(`<div class="kv"><div><span>Senza codice</span><b>${fix(x1, 2)} dB</b></div><div><span>Con ${c.name}</span><b>${fix(x2, 2)} dB</b></div><div><span>Guadagno</span><b>${fix(x1 - x2, 2)} dB</b></div><div><span>Code rate</span><b>${c.k}/${c.n}</b></div></div>
        <p class="small" style="margin:.35rem 0 0">Sotto circa ${fix(cross, 1)} dB la curva codificata sta sopra quella non codificata: con troppi errori per blocco il codice non aiuta. ${v.code === "rep3" ? "Il codice a ripetizione ha rate 1/3: con decodifica hard il suo guadagno è negativo, spreca troppa energia." : ""}</p>`);
    },
  });

  /* ---------- Hamming (7,4) ---------- */
  const G74 = [[1, 0, 0, 0, 1, 1, 0], [0, 1, 0, 0, 1, 0, 1], [0, 0, 1, 0, 0, 1, 1], [0, 0, 0, 1, 1, 1, 1]];
  const H74 = [[1, 1, 0, 1, 1, 0, 0], [1, 0, 1, 1, 0, 1, 0], [0, 1, 1, 1, 0, 0, 1]];
  const enc74 = (d) => [0, 1, 2, 3, 4, 5, 6].map((j) => d.reduce((s, b, i) => s ^ (b & G74[i][j]), 0));
  const syn74 = (r) => H74.map((row) => row.reduce((s, h, j) => s ^ (h & r[j]), 0));
  NB.widget("#w-ham74", {
    html: `<div id="h74-body"></div>`,
    controls: [{ type: "button", label: "Togli gli errori", onClick: (W) => { W.state.err = new Set(); } }],
    init(W) {
      W.state.d = [1, 0, 1, 1]; W.state.err = new Set();
      onBits(W, (row, i) => {
        if (row === "d") W.state.d[i] ^= 1;
        if (row === "r") { W.state.err.has(i) ? W.state.err.delete(i) : W.state.err.add(i); }
      });
    },
    draw(v, P, W) {
      const st = W.state, c = enc74(st.d);
      const r = c.map((b, i) => (st.err.has(i) ? 1 - b : b));
      const s = syn74(r);
      const sZero = weight(s) === 0;
      let col = -1;
      if (!sZero) for (let j = 0; j < 7; j++) if (H74.every((row, i) => row[j] === s[i])) col = j;
      const corr = r.slice(); if (col >= 0) corr[col] ^= 1;
      const ok = corr.every((b, i) => b === c[i]);
      let tbl = `<table class="hmat"><tr><td class="lab">$H$</td>` + [1, 2, 3, 4, 5, 6, 7].map((j) => `<td class="lab">${j}</td>`).join("") + `<td class="lab"></td><td class="lab">$\\mathbf s$</td></tr>`;
      H74.forEach((row, i) => {
        tbl += `<tr><td class="lab"></td>` + row.map((h, j) => `<td class="${j === col ? "on" : ""}">${h}</td>`).join("") + `<td class="lab"></td><td class="on">${s[i]}</td></tr>`;
      });
      tbl += `</table>`;
      const box = W.body.querySelector("#h74-body");
      box.innerHTML = lab("Dati $\\mathbf d$ (clicca)") + bitRow(st.d, "d") +
        lab("Codeword $\\mathbf c = \\mathbf d G$ (dati | parità)") + bitRow(c, "c", (i) => (i >= 4 ? "p" : ""), { disabled: true, sepAfter: [3] }) +
        lab("Ricevuto $\\mathbf r$ (clicca per invertire bit)") + bitRow(r, "r", (i) => (st.err.has(i) ? "err" : i >= 4 ? "p" : ""), { sepAfter: [3] }) +
        lab("Sindrome $\\mathbf s = H\\mathbf r^T$ confrontata con le colonne di $H$") + tbl +
        lab("Dopo la correzione") + bitRow(corr, "k", (i) => (i === col ? (ok ? "ok" : "err") : corr[i] !== c[i] ? "err" : ""), { disabled: true, sepAfter: [3] });
      NB.renderMath(box);
      const ne = st.err.size;
      let msg;
      if (sZero && ne === 0) msg = `<span class="good">Sindrome nulla: nessun errore. Dati decodificati ${corr.slice(0, 4).join("")}.</span>`;
      else if (sZero) msg = `<span class="bad">Sindrome nulla con ${ne} errori: la parola ricevuta è un altro codeword valido, l'errore non viene neanche visto.</span>`;
      else if (ok) msg = `<span class="good">Sindrome ${s.join("")} = colonna ${col + 1} di $H$: si inverte il bit ${col + 1}. Dati recuperati: ${corr.slice(0, 4).join("")}.</span>`;
      else msg = `<span class="bad">Sindrome ${s.join("")} = colonna ${col + 1}: il decodificatore inverte il bit ${col + 1}, ma gli errori erano ${ne}. Il risultato è un codeword sbagliato (dati ${corr.slice(0, 4).join("")} invece di ${st.d.join("")}).</span>`;
      W.out(msg);
    },
  });

  /* ---------- Hamming (12,8) con le posizioni ---------- */
  const DATA_POS = [3, 5, 6, 7, 9, 10, 11, 12]; // D1..D8
  const toB4 = (x) => x.toString(2).padStart(4, "0");
  NB.widget("#w-ham128", {
    html: `<div id="h128-body"></div>`,
    controls: [
      { type: "button", label: "Esempio delle slide", onClick: (W) => { W.state.D = [1, 0, 0, 1, 1, 1, 0, 0]; W.state.err = new Set([6]); } },
      { type: "button", label: "Togli gli errori", onClick: (W) => { W.state.err = new Set(); } },
    ],
    init(W) {
      // D1..D8; dati "00111001" letti come D8..D1
      W.state.D = [1, 0, 0, 1, 1, 1, 0, 0];
      W.state.err = new Set([6]);
      W.body.addEventListener("click", (e) => {
        const b = e.target.closest(".bit"); if (!b || b.disabled) return;
        const pos = +b.dataset.pos;
        if (b.dataset.row === "d") W.state.D[+b.dataset.i] ^= 1;
        if (b.dataset.row === "r") { W.state.err.has(pos) ? W.state.err.delete(pos) : W.state.err.add(pos); }
        W.update();
      });
    },
    draw(v, P, W) {
      const st = W.state;
      // codeword per posizione 1..12
      const cw = {};
      DATA_POS.forEach((p, i) => (cw[p] = st.D[i]));
      let chk = 0;
      DATA_POS.forEach((p, i) => { if (st.D[i]) chk ^= p; });
      cw[8] = (chk >> 3) & 1; cw[4] = (chk >> 2) & 1; cw[2] = (chk >> 1) & 1; cw[1] = chk & 1;
      const rx = {};
      for (let p = 1; p <= 12; p++) rx[p] = st.err.has(p) ? 1 - cw[p] : cw[p];
      const rChk = (rx[8] << 3) | (rx[4] << 2) | (rx[2] << 1) | rx[1];
      let syn = rChk; const terms = [toB4(rChk) + " (controllo ricevuto)"];
      DATA_POS.forEach((p) => { if (rx[p]) { syn ^= p; terms.push(toB4(p) + " (pos. " + p + ")"); } });
      const posList = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
      const isChk = (p) => [1, 2, 4, 8].includes(p);
      const name = (p) => (isChk(p) ? "C" + p : "D" + (DATA_POS.indexOf(p) + 1));
      const btn = (p, b, row, cls) => `<button type="button" class="bit ${cls}" data-row="${row}" data-pos="${p}" data-tip="posizione ${p} = ${toB4(p)}, ${name(p)}">${b}</button>`;
      const head = `<div class="bits">` + posList.map((p) => `<span class="bit" style="border:none;background:none;cursor:default;font-size:.72rem;color:var(--ink-3)">${p}<br>${name(p)}</span>`).join("") + `</div>`;
      const dRow = `<div class="bits">` + [7, 6, 5, 4, 3, 2, 1, 0].map((i) => `<button type="button" class="bit" data-row="d" data-i="${i}" data-tip="D${i + 1}">${st.D[i]}</button>`).join("") + `</div>`;
      const box = W.body.querySelector("#h128-body");
      box.innerHTML = lab("Dati D8 … D1 (clicca)") + dRow +
        lab(`Bit di controllo = XOR delle posizioni dei dati a 1 = <b style="font-family:var(--mono)">${toB4(chk)}</b>`) +
        head + `<div class="bits">` + posList.map((p) => btn(p, cw[p], "c", isChk(p) ? "p" : "")).join("").replace(/<button/g, "<button disabled") + `</div>` +
        lab("Ricevuto (clicca un bit per invertirlo)") +
        `<div class="bits">` + posList.map((p) => btn(p, rx[p], "r", st.err.has(p) ? "err" : isChk(p) ? "p" : "")).join("") + `</div>`;
      const ne = st.err.size;
      let msg = `Sindrome = ${terms.join(" ⊕ ")} = <b style="font-family:var(--mono)">${toB4(syn)}</b> = ${syn}. `;
      if (syn === 0) msg += ne === 0 ? `<span class="good">Nessun errore.</span>` : `<span class="bad">Sindrome nulla con ${ne} errori: non rilevati.</span>`;
      else if (syn > 12) msg += `<span class="bad">La sindrome indica una posizione inesistente: errore multiplo rilevato, non correggibile.</span>`;
      else if (ne === 1 && st.err.has(syn)) msg += `<span class="good">Errore in posizione ${syn} (${name(syn)}): si inverte e i dati sono salvi.</span>`;
      else msg += `<span class="bad">Il decodificatore invertirebbe la posizione ${syn} (${name(syn)}), ma gli errori sono ${ne}: correzione sbagliata.</span>`;
      W.out(msg);
    },
  });

  /* ---------- interleaving ---------- */
  NB.widget("#w-ilv", {
    html: `<div id="ilv-body" class="ilv"></div>`,
    controls: [
      { key: "on", label: "Interleaving attivo", type: "check", value: true },
      { key: "start", label: "Inizio della raffica", min: 0, max: 27, step: 1, value: 9 },
      { key: "len", label: "Lunghezza della raffica", min: 1, max: 8, step: 1, value: 4, unit: "bit" },
      { type: "button", label: "Nuovi dati", onClick: (W) => { W.state.cw = newCW(); } },
    ],
    init(W) { W.state.cw = newCW(); },
    draw(v, P, W) {
      const cw = W.state.cw; // 4 x 7
      // ordine sul canale: elenco di [riga, colonna]
      const order = [];
      if (v.on) { for (let col = 0; col < 7; col++) for (let row = 0; row < 4; row++) order.push([row, col]); }
      else { for (let row = 0; row < 4; row++) for (let col = 0; col < 7; col++) order.push([row, col]); }
      const burst = new Set(); for (let j = v.start; j < Math.min(28, v.start + v.len); j++) burst.add(j);
      const errAt = new Set(); order.forEach(([r, c], j) => { if (burst.has(j)) errAt.add(r * 7 + c); });
      const colVar = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)"];
      const chan = order.map(([r, c]) => cw[r][c] ^ (errAt.has(r * 7 + c) ? 1 : 0));
      let html = lab("Sul canale (il colore del bordo inferiore indica il codeword di appartenenza; in rosso la raffica)") +
        bitRow(chan, "ch", (j) => (burst.has(j) ? "burst" : ""), { disabled: true, style: (j) => `border-bottom:3px solid ${colVar[order[j][0]]}` });
      html += lab("Dopo il de-interleaving: i quattro codeword");
      let allOk = true;
      for (let r = 0; r < 4; r++) {
        const ne = [0, 1, 2, 3, 4, 5, 6].filter((c) => errAt.has(r * 7 + c)).length;
        const ok = ne <= 1; if (!ok) allOk = false;
        html += `<div style="display:flex;gap:.8rem;align-items:center;flex-wrap:wrap">` +
          bitRow(cw[r].map((b, c) => b ^ (errAt.has(r * 7 + c) ? 1 : 0)), "cw" + r, (c) => (errAt.has(r * 7 + c) ? "err" : ""), { disabled: true, style: () => `border-bottom:3px solid ${colVar[r]}` }) +
          `<span class="small ${ok ? "good" : "bad"}" style="font-family:var(--sans)">${ne} errori: ${ne === 0 ? "pulito" : ok ? "corretto da Hamming" : "non correggibile"}</span></div>`;
      }
      W.body.querySelector("#ilv-body").innerHTML = html;
      W.out(allOk ? `<span class="good">Tutti i codeword hanno al massimo un errore: la raffica di ${v.len} bit è stata assorbita.</span>` :
        `<span class="bad">Almeno un codeword ha due o più errori.</span> ${v.on ? "Con 4 righe di interleaving, raffiche fino a 4 bit sono sempre recuperabili." : "Attiva l'interleaving e riprova."}`);
    },
  });
  function newCW() {
    return [0, 1, 2, 3].map(() => enc74([0, 1, 2, 3].map(() => (Math.random() < 0.5 ? 1 : 0))));
  }
})();
