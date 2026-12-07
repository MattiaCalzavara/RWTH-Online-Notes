/* =========================================================================
   demos-ch5.js — interactive demos for chapter 5 (computing tree decompositions).
     vc-intro      : vertex cover playground (guards on vertices, K_{γ,γ}, why γ copies).
     sat-build     : step-by-step construction of G_φ from φ and its meaning.
     sat-reduction : the 3-SAT → TW construction G_φ, the tripod decomposition
                     of Lemma 5.3 and the vertex-cover / bramble bounds.
     tripod-build  : the tripod of Lemma 5.3 walked node by node (T.1 / T.2 / width).
     bal-separation: balanced W-separations vs balanced W-separators (Def 5.9,
                     Obs 5.10–5.13), with a brute-force search.
     tdec          : step-by-step run of the algorithm TDec (Thm 5.18).
   Registers into window.DEMOS; mounted by notes.js.  Requires graphlib.js.
   ========================================================================= */
(function () {
  "use strict";
  const D = (window.DEMOS = window.DEMOS || {});

  /* ---------------- shared helpers ---------------- */
  const K = (s, disp) => (window.katex ? window.katex.renderToString(String(s), { throwOnError: false, displayMode: !!disp }) : s);
  function frame(root, title, help) {
    root.innerHTML = "";
    GL.h("div", { class: "demo-title", html: title }, root);
    GL.h("div", { class: "demo-help", html: help }, root);
  }
  const controls = (p) => GL.h("div", { class: "demo-controls" }, p);
  function button(p, label, fn, cls) { return GL.h("button", { class: "btn " + (cls || ""), html: label, onclick: fn }, p); }
  function select(p, options, fn, value) {
    const s = GL.h("select", {}, p);
    options.forEach(([v, l]) => GL.h("option", { value: v, text: l }, s));
    if (value != null) s.value = value;
    s.addEventListener("change", () => fn(s.value));
    return s;
  }
  const infoBox = (p) => GL.h("div", { class: "demo-info" }, p);
  const span = (p, html) => GL.h("span", { html }, p);
  function stat(p, name) {
    const s = GL.h("span", { class: "stat" }, p);
    GL.h("span", { html: name }, s);
    return GL.h("b", {}, s);
  }
  const SUB = "₀₁₂₃₄₅₆₇₈₉";
  const sub = (n) => String(n).split("").map((d) => SUB[+d] || d).join("");
  const setFmt = (arr) => "\\{" + [...arr].join(",") + "\\}";
  const popcount = (x) => { let c = 0; while (x) { x &= x - 1; c++; } return c; };

  /** exact treewidth for ≤ 20 vertices (DP over subsets). returns null if too big. */
  function treewidth(ids, edges) {
    const n = ids.length;
    if (n === 0) return -1;
    if (n > 20) return null;
    const idx = {}; ids.forEach((v, i) => (idx[v] = i));
    const adj = new Array(n).fill(0);
    for (const [a, b] of edges) { if (!(a in idx) || !(b in idx)) continue; adj[idx[a]] |= 1 << idx[b]; adj[idx[b]] |= 1 << idx[a]; }
    const full = (1 << n) - 1;
    const TW = new Int8Array(1 << n);
    TW[0] = -1;
    for (let S = 1; S <= full; S++) {
      let best = 127;
      for (let v = 0; v < n; v++) {
        if (!(S & (1 << v))) continue;
        const R = S & ~(1 << v);
        if (TW[R] >= best) continue;
        let done = 1 << v, inner = adj[v] & R, out = adj[v] & ~R & ~(1 << v);
        let todo = inner;
        while (todo) {
          const u = 31 - Math.clz32(todo & -todo);
          todo &= todo - 1;
          done |= 1 << u;
          const nb = adj[u] & ~done;
          const newIn = nb & R & ~inner;
          inner |= newIn; todo |= newIn;
          out |= nb & ~R & ~(1 << v);
        }
        const val = Math.max(TW[R], popcount(out));
        if (val < best) best = val;
      }
      TW[S] = best;
    }
    return TW[full];
  }

  /* =====================================================================
     0a. vc-intro — vertex cover playground (what it is, the goal, the two
         rules used in the reduction, K_{γ,γ} and why γ copies are needed)
     ===================================================================== */
  D["vc-intro"] = function (root) {
    frame(root, "Palestra: il vertex cover",
      "Clicca i vertici per mettere o togliere un <b>guardiano</b>. Un arco è <span class='green'>sorvegliato</span> se almeno uno dei suoi estremi ha un guardiano, altrimenti è <span class='red'>scoperto</span> (rosso tratteggiato). " +
      "Obiettivo: sorvegliare <b>tutti</b> gli archi con <b>meno guardiani possibile</b>.");
    const ring = (cx, cy, r, k, off) => Array.from({ length: k }, (_, i) => ({ x: cx + r * Math.cos(off + (2 * Math.PI * i) / k), y: cy + r * Math.sin(off + (2 * Math.PI * i) / k) }));
    function hClause() {
      const nodes = [], edges = [];
      for (let i = 1; i <= 3; i++) nodes.push({ x: 110 + (i - 1) * 170, y: 38, label: "B" + sub(i), cls: "b" });
      for (let i = 1; i <= 3; i++) nodes.push({ x: 110 + (i - 1) * 170, y: 282, label: "C" + sub(i), cls: "c" });
      for (let i = 0; i < 3; i++) edges.push([i, i + 3]);
      for (let bits = 1; bits < 8; bits++) {
        const k = nodes.length, v = [0, 1, 2].map((p) => (bits >> (2 - p)) & 1);
        nodes.push({ x: 60 + (bits - 1) * 73, y: 160, label: v.join(""), cls: "a", small: true });
        v.forEach((x, p) => edges.push([k, x ? p : p + 3]));
      }
      return { nodes, edges };
    }
    const PRE = {
      casa: { name: "Casetta", g: { nodes: [{ x: 180, y: 260 }, { x: 380, y: 260 }, { x: 380, y: 130 }, { x: 180, y: 130 }, { x: 280, y: 36 }].map((p, i) => ({ ...p, label: "abcde"[i] })), edges: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [2, 4]] },
        txt: "Riscaldamento. Prova prima a sorvegliare tutto, poi togli guardiani finché resta un vertex cover. Quanti ne servono come minimo?" },
      stella: { name: "Stella", g: (() => { const nodes = [{ x: 280, y: 160, label: "c" }].concat(ring(280, 160, 120, 6, -Math.PI / 2).map((p, i) => ({ ...p, label: String(i + 1) }))); return { nodes, edges: [1, 2, 3, 4, 5, 6].map((i) => [0, i]) }; })(),
        txt: "Se lasci fuori il centro, <b>tutti i suoi vicini</b> devono avere un guardiano (6 guardiani). Se prendi il centro, basta lui. È la regola (1) del riquadro sopra." },
      cammino: { name: "Cammino", g: { nodes: Array.from({ length: 7 }, (_, i) => ({ x: 40 + i * 80, y: 160, label: String(i + 1) })), edges: Array.from({ length: 6 }, (_, i) => [i, i + 1]) },
        txt: "Un vertice sì e uno no basta. Nota che i vertici <b>senza</b> guardiano non sono mai adiacenti tra loro." },
      k33: { name: "K₃,₃ (come B(X)–C(X) con γ = 3)", g: { nodes: [0, 1, 2].map((i) => ({ x: 120 + i * 160, y: 50, label: "b" + sub(i + 1), cls: "b" })).concat([0, 1, 2].map((i) => ({ x: 120 + i * 160, y: 270, label: "c" + sub(i + 1), cls: "c" }))), edges: [0, 1, 2].flatMap((i) => [3, 4, 5].map((j) => [i, j])) },
        txt: "È il pezzo B(X)–C(X) del grafo con γ = 3. Prova a coprirlo con 2 guardiani: impossibile. E ogni cover con 3 guardiani è un <b>lato intero</b>: se lasci fuori una copia b, tutte le c devono essere dentro. Quindi un cover prende tutte le copie di una faccia: <b>sceglie un valore</b>." },
      hc: { name: "H di una clausola X₁∨X₂∨X₃ con γ = 1", g: hClause(),
        txt: "Gli archi speciali di una sola clausola, con <b>una</b> copia per faccia (γ = 1). In mezzo i 7 vertici di A (le cifre sono i valori di X₁X₂X₃). " +
          "Costruisci il cover “onesto” di un assegnamento: una faccia per variabile + i vertici di A <b>non</b> coerenti (9 guardiani). Poi prova a prendere <b>tutte e 6 le facce</b>: bastano 6 guardiani! Con γ = 1 <b>barare conviene</b>. Per questo il grafo vero usa γ copie: con γ = 7 il cover onesto costa 7·3+6 = 27, barare costa 7·6 = 42." },
    };
    let key = "casa", g, S;
    const c1 = controls(root);
    span(c1, "Grafo:");
    select(c1, Object.entries(PRE).map(([k, p]) => [k, p.name]), (v) => { key = v; load(); }, key);
    const c2 = controls(root);
    button(c2, "svuota", () => { S.clear(); render(); });
    button(c2, "guardiano ovunque", () => { g.nodes.forEach((_, i) => S.add(i)); render(); });
    button(c2, "★ mostra un cover minimo", () => { S = new Set(minVC().set); shown = true; render(); }, "primary");
    const hTxt = GL.h("div", { class: "demo-info", style: "margin-bottom:6px" }, root);
    const hG = GL.h("div", {}, root);
    const c3 = controls(root);
    const sS = stat(c3, "guardiani |S|"), sU = stat(c3, "archi scoperti"), sOK = stat(c3, "vertex cover?"), sMin = stat(c3, "minimo");
    let shown = false;
    function minVC() {
      const n = g.nodes.length;
      let best = null;
      for (let mask = 0; mask < 1 << n; mask++) {
        const c = popcount(mask);
        if (best && c >= best.c) continue;
        if (g.edges.every(([a, b]) => (mask >> a) & 1 || (mask >> b) & 1)) best = { c, mask };
      }
      const set = []; for (let i = 0; i < n; i++) if ((best.mask >> i) & 1) set.push(i);
      return { c: best.c, set };
    }
    function load() { g = PRE[key].g; S = new Set(); shown = false; hTxt.innerHTML = PRE[key].txt; render(); }
    function render() {
      hG.innerHTML = "";
      const svg = GL.svg(hG, 560, 320);
      let unc = 0;
      g.edges.forEach(([a, b]) => {
        const ok = S.has(a) || S.has(b); if (!ok) unc++;
        GL.el("line", { x1: g.nodes[a].x, y1: g.nodes[a].y, x2: g.nodes[b].x, y2: g.nodes[b].y, class: "vc-e " + (ok ? "ok" : "bad") }, svg.layers.edge);
      });
      g.nodes.forEach((nd, i) => {
        const gg = GL.el("g", { class: "vc-v " + (nd.cls || "") + (S.has(i) ? " in" : ""), transform: `translate(${nd.x},${nd.y})` }, svg.layers.node);
        GL.el("circle", { r: nd.small ? 15 : 17 }, gg);
        GL.el("text", { text: nd.label, class: nd.small ? "sm" : "" }, gg);
        if (S.has(i)) GL.el("text", { y: -24, class: "vc-g", text: "👮" }, gg);
        gg.addEventListener("click", () => { S.has(i) ? S.delete(i) : S.add(i); render(); });
      });
      const isVC = unc === 0;
      sS.textContent = S.size; sU.textContent = unc;
      sOK.innerHTML = isVC ? "<span class='ok'>sì ✓</span>" : "<span class='bad'>no</span>";
      sMin.textContent = shown ? minVC().c : "?";
    }
    load();
  };

  /* =====================================================================
     0. sat-build — step-by-step construction of G_φ from a 3-CNF φ,
        with the meaning of every piece (faces, menus, special edges,
        cliques, γ twins) and the assignment ↔ vertex-cover dictionary.
     ===================================================================== */
  D["sat-build"] = function (root) {
    frame(root, "Da φ a G<sub>φ</sub>, un pezzo alla volta",
      "Premi <b>avanti ▶</b> (o clicca un numero) per aggiungere un pezzo del grafo. Ogni passo dice <b>cosa</b> si aggiunge e <b>che cosa significa</b>. " +
      "Passa il mouse su vertici e righe delle tabelle per vedere i loro archi.");
    const PRE = {
      two: { name: "2 clausole: (X₁ ∨ ¬X₂ ∨ X₃) ∧ (¬X₁ ∨ X₂ ∨ ¬X₃)", n: 3, cl: [[1, -2, 3], [-1, 2, -3]], init: [1, 0, 0] },
      four: { name: "4 clausole su X₁, X₂, X₃", n: 3, cl: [[1, 2, 3], [-1, -2, 3], [1, -2, -3], [-1, 2, -3]], init: [0, 0, 0] },
    };
    const STEPS = [
      "La formula", "Due facce per variabile", "Arco tra le facce", "Clausola → 7 vertici", "Archi verso le facce",
      "Tutte le clausole", "Tre cricche", "γ copie gemelle", "Assegnamento = vertex cover", "Dal cover al tree width",
    ];
    let key = "two", P, A, NA, gamma, val, step = 0, fc = 0, showClq = false;

    // ---------- skeleton ----------
    const c1 = controls(root);
    span(c1, "Formula:");
    select(c1, Object.entries(PRE).map(([k, p]) => [k, p.name]), (v) => { key = v; load(); }, key);
    const nav = GL.h("div", { class: "sb-nav" }, root);
    const bPrev = button(nav, "◀ indietro", () => go(step - 1));
    const pills = GL.h("div", { class: "sb-pills" }, nav);
    const bNext = button(nav, "avanti ▶", () => go(step + 1), "primary");
    STEPS.forEach((t, i) => { const b = button(pills, String(i + 1), () => go(i), "sb-pill"); b.title = t; });
    const hForm = GL.h("div", { class: "sb-formula" }, root);
    const hText = GL.h("div", { class: "sb-text" }, root);
    const hG = GL.h("div", {}, root);
    const hPanel = GL.h("div", { class: "sb-panel" }, root);

    // ---------- helpers ----------
    const X = (i) => "X" + sub(i);
    const litStr = (l) => (l < 0 ? "¬" : "") + X(Math.abs(l));
    const litK = (l) => (l < 0 ? "\\neg " : "") + "X_{" + Math.abs(l) + "}";
    const litTrue = (l, x) => (l > 0) === (x === 1);
    const clauseStr = (c) => c.map(litStr).join(" ∨ ");
    const clauseK = (c) => c.map(litK).join("\\lor ");
    const faceK = (f) => f[0] + "(X_{" + f.slice(1) + "})";
    const faceStr = (f) => f[0] + "(" + X(+f.slice(1)) + ")";
    const aK = (a) => "a_{c_{" + (a.j + 1) + "}}(" + a.sets.map((s) => (s.val ? "" : "\\neg ") + "X_{" + s.v + "}").join(",") + ")";
    const consistent = (a) => a.sets.every((s) => (val[s.v - 1] === 1) === s.val);
    const satisfied = (c, v) => c.some((l) => litTrue(l, v[Math.abs(l) - 1]));
    const satCount = (v) => P.cl.filter((c) => satisfied(c, v)).length;
    function best() {
      let bm = -1, bv = null;
      for (let mask = 0; mask < 1 << P.n; mask++) {
        const v = []; for (let i = 0; i < P.n; i++) v.push((mask >> i) & 1);
        const s = satCount(v); if (s > bm) { bm = s; bv = v; }
      }
      return { m: bm, val: bv };
    }

    function load() {
      P = PRE[key]; val = P.init.slice(); fc = 0;
      A = []; NA = {};
      for (let i = 1; i <= P.n; i++) { NA["B" + i] = []; NA["C" + i] = []; }
      P.cl.forEach((c, j) => {
        let q = 0;
        for (let bits = 0; bits < 8; bits++) {
          const vals = [0, 1, 2].map((p) => (bits >> (2 - p)) & 1);           // value of the variable at position p
          const falsifying = c.every((l, p) => !litTrue(l, vals[p]));
          const sets = c.map((l, p) => ({ v: Math.abs(l), val: vals[p] === 1 }));
          const row = { j, bits, vals, falsifying, sets, q: falsifying ? -1 : q++ };
          if (!falsifying) { A.push(row); row.k = A.length - 1; sets.forEach((s) => NA[(s.val ? "B" : "C") + s.v].push(row.k)); }
        }
      });
      P.table = P.cl.map((c, j) => {
        const rows = [];
        for (let bits = 0; bits < 8; bits++) {
          const vals = [0, 1, 2].map((p) => (bits >> (2 - p)) & 1);
          const falsifying = c.every((l, p) => !litTrue(l, vals[p]));
          rows.push({ bits, vals, falsifying, a: falsifying ? null : A.find((a) => a.j === j && a.bits === bits) });
        }
        return rows;
      });
      gamma = Math.max(...Object.values(NA).map((x) => x.length));
      render();
    }
    function go(s) { step = Math.max(0, Math.min(STEPS.length - 1, s)); render(); }

    // ---------- geometry ----------
    let G = {};
    function layout() {
      const n = P.n, m = P.cl.length, gaps = Math.max(1, n - 1), rows = Math.ceil(m / gaps);
      const W = 760, colX = (i) => 105 + (i - 1) * ((W - 210) / Math.max(1, n - 1));
      const yB = 62, yA0 = 182, rowH = 104, yC = yA0 + (rows - 1) * rowH + 122;
      const box = (j) => { const g = j % gaps, r = Math.floor(j / gaps); return { x: (colX(g + 1) + colX(g + 2)) / 2, y: yA0 + r * rowH }; };
      A.forEach((a) => { const b = box(a.j); a.x = b.x - 90 + a.q * 30; a.y = b.y - 4; });
      G = { W, H: yC + 62, colX, yB, yC, box, fw: 128, fh: 50 };
    }

    // ---------- drawing ----------
    let edgeEls = [];     // per A-vertex: its 3 special edges
    function render() {
      layout();
      [...pills.children].forEach((b, i) => { b.classList.toggle("active", i === step); b.classList.toggle("done", i < step); });
      bPrev.disabled = step === 0; bNext.disabled = step === STEPS.length - 1;
      drawFormula(); drawText(); drawGraph(); drawPanel();
    }

    function drawFormula() {
      hForm.innerHTML = "";
      GL.h("span", { class: "sb-phi", html: K("\\varphi =") }, hForm);
      P.cl.forEach((c, j) => {
        if (j) GL.h("span", { class: "sb-and", html: K("\\land") }, hForm);
        let cls = "sb-cl";
        if ((step === 3 || step === 4) && j === fc) cls += " focus";
        if (step >= 8) cls += satisfied(c, val) ? " sat" : " unsat";
        const ch = GL.h("span", { class: cls, html: `<small>c${sub(j + 1)}</small> ` + K("(" + clauseK(c) + ")") }, hForm);
        if (step === 3 || step === 4) { ch.style.cursor = "pointer"; ch.title = "mostra questa clausola"; ch.addEventListener("click", () => { fc = j; render(); }); }
      });
      GL.h("span", { class: "sb-nm", html: `&nbsp; ${K("n=" + P.n)}, ${K("m=" + P.cl.length)}` }, hForm);
    }

    function drawText() {
      const n = P.n, m = P.cl.length, c = P.cl[fc];
      const T = [
        // 0
        [`Partiamo da una 3-CNF ${K("\\varphi")} con ${K("n=" + n)} variabili e ${K("m=" + m)} clausole. Vogliamo costruire un grafo ${K("G_\\varphi")} il cui tree width <b>misuri quante clausole si possono soddisfare insieme</b>.`,
          `<b>Il ponte è il vertex cover.</b> Un vertex cover è un insieme ${K("S")} di vertici che tocca <i>ogni</i> arco. Pensa a ${K("S")} come a ciò che <b>paghi</b>: vuoi pagare poco. ` +
          `Costruiremo degli archi “speciali” ${K("F_\\varphi")} in modo che <b>scegliere un vertex cover piccolo = scegliere un assegnamento che soddisfa molte clausole</b>. Alla fine i Lemmi 5.3 e 5.4 diranno che ${K("\\mathrm{tw}(G_\\varphi)+1")} è circa la taglia del vertex cover minimo.<br>` +
          `I pezzi, nell'ordine: <b>(1)</b> due “facce” per variabile, <b>(2)</b> 7 vertici per clausola, <b>(3)</b> archi che legano clausole e facce, <b>(4)</b> tre cricche, <b>(5)</b> ${K("\\gamma")} copie di ogni faccia.`],
        // 1
        [`Per ogni variabile ${K("X_i")} mettiamo due vertici: in alto ${K("B(X_i)")}, in basso ${K("C(X_i)")}. Per ora pensali come vertici singoli; al passo 8 ognuno diventerà un gruppo di ${K("\\gamma")} copie.`,
          `${K("B(X_i)")} vuol dire <b>“${K("X_i")} è vero”</b>, ${K("C(X_i)")} vuol dire <b>“${K("X_i")} è falso”</b>. Sono le due possibili risposte alla domanda “quanto vale ${K("X_i")}?”. ` +
          `Convenzione per tutto il resto: <b>una faccia nel vertex cover = quel valore è dichiarato vero</b>. In alto stanno i “vero” (insieme ${K("B")}), in basso i “falso” (insieme ${K("C")}).`],
        // 2
        [`Colleghiamo ${K("B(X_i)")} con ${K("C(X_i)")} per ogni ${K("i")}.`,
          `Un vertex cover deve toccare questo arco, quindi prende <b>almeno una</b> delle due facce. Se ne prende <b>esattamente una</b>, ha scelto un valore per ${K("X_i")}: un vertex cover “pulito” <b>è</b> un assegnamento. ` +
          `Questi ${K("n")} archi costano almeno ${K("n")} vertici: è il prezzo fisso per scegliere un assegnamento. Prendere <i>entrambe</i> le facce sarebbe “barare”: al passo 8 vediamo perché non conviene.`],
        // 3
        [`Prendiamo la clausola ${K("c_{" + (fc + 1) + "} = " + clauseK(c))} (clicca un'altra clausola nella formula per cambiarla). Le sue 3 variabili hanno ${K("2^3=8")} assegnamenti possibili (tabella sotto). ` +
          `<b>Esattamente uno</b> rende falsi tutti e tre i letterali, cioè falsifica ${K("c_{" + (fc + 1) + "}")}: lo <b>cancelliamo</b>. Gli altri 7 diventano 7 vertici dell'insieme ${K("A")}.`,
          `Ogni vertice di ${K("A")} è una <b>soluzione locale</b>, una promessa: “${K("c_{" + (fc + 1) + "}")} è soddisfatta, e le sue variabili valgono così”. Sotto ogni pallino leggi i valori delle 3 variabili. ` +
          `Nota che <b>non esiste</b> un vertice per l'assegnamento che falsifica la clausola: è il dettaglio che fa funzionare tutto (passo 9). Nelle slide il vertice si scrive ${K("a_c(\\ell'_1,\\ell'_2,\\ell'_3)")}: i letterali che rende veri.`],
        // 4
        [`Ogni vertice di ${K("A")} si collega alle <b>facce che sceglie</b>: un arco per ognuna delle sue 3 variabili, verso ${K("B")} (in su) se la variabile vale 1, verso ${K("C")} (in giù) se vale 0. ` +
          `Passa sulle righe della tabella o sui pallini.`,
          `Ragiona col vertex cover. Se lascio un vertice ${K("a")} <b>fuori</b> dal cover, i suoi 3 archi devono essere coperti dall'altro estremo: le 3 facce scelte da ${K("a")} devono stare nel cover, cioè devono essere <b>vere</b>. Quindi:<br>` +
          `<div class="sb-key">${K("a")} può restare fuori dal cover &nbsp;⇔&nbsp; ${K("a")} è <b>coerente</b> con l'assegnamento</div>Ogni vertice lasciato fuori è un vertice <b>risparmiato</b>. Più avanti contiamo quanti se ne possono risparmiare.`],
        // 5
        [`Ripetiamo per tutte le ${K("m=" + m)} clausole: ${K("|A| = 7m = " + 7 * m)}. Gli archi aggiunti finora (faccia–faccia e ${K("A")}–faccia) sono gli <b>archi speciali</b> ${K("F_\\varphi")}. Il grafo dei soli archi speciali si chiama ${K("H=(V(G_\\varphi),F_\\varphi)")}.`,
          `Clausole che condividono una variabile <b>parlano attraverso le stesse facce</b>. Se una soluzione locale di ${K("c_1")} vuole ${K("X_1")} vero e una di ${K("c_2")} lo vuole falso, non possono restare fuori entrambe: servirebbero nel cover sia ${K("B(X_1)")} sia ${K("C(X_1)")}. ` +
          `Le facce <b>sincronizzano</b> le promesse locali in un unico assegnamento globale. Passa su un pallino per vedere i suoi 3 archi.`],
        // 6
        [`Rendiamo <b>cricca</b> l'insieme ${K("A")}, l'insieme ${K("B")} (tutte le facce “vero”) e l'insieme ${K("C")} (tutte le facce “falso”). Spunta la casella sotto per vedere questi archi.`,
          `Questi archi <b>non toccano la logica</b>: il vertex cover si fa solo sugli archi speciali ${K("F_\\varphi")}. Servono alla dimostrazione:<br>` +
          `<b>(a) bramble.</b> Un arco speciale va sempre tra due cricche diverse. Due archi speciali hanno 4 estremi, ma le cricche sono solo 3: due estremi cadono nella stessa cricca, quindi coincidono o sono adiacenti, e i due archi si <b>toccano</b>. Allora ${K("F_\\varphi")} è un bramble e il suo ordine è il vertex cover minimo di ${K("H")} (lower bound, Lemma 5.4).<br>` +
          `<b>(b) tripode.</b> Ogni cricca deve stare intera in una bag: la tree decomposition del Lemma 5.3 ha una “gamba” che finisce in ${K("A")}, una in ${K("B")} e una in ${K("C")} (upper bound).`],
        // 7
        [`Ogni faccia diventa ${K("\\gamma")} <b>copie gemelle</b> (stessi vicini), e l'arco ${K("B(X_i)")}–${K("C(X_i)")} diventa un ${K("K_{\\gamma,\\gamma}")}. Si sceglie ${K("\\gamma")} almeno pari al numero di vicini in ${K("A")} di ogni faccia: qui ${K("\\gamma=" + gamma)} (tabella sotto). ` +
          `Ora ${K("|V(G_\\varphi)| = 2\\gamma n + 7m = " + (2 * gamma * n + 7 * m))}.`,
          `<b>Il problema da evitare:</b> un cover potrebbe barare prendendo <i>entrambe</i> le facce di ${K("X")}. Così tutti i vertici di ${K("A")} che passano per ${K("X")} sarebbero coperti “gratis”, qualunque valore scelgano. ` +
          `Con ${K("\\gamma")} copie barare costa ${K("\\gamma")} vertici in più e fa risparmiare al più ${K("|N(\\text{faccia})\\cap A|\\le\\gamma")} vertici di ${K("A")}: <b>non conviene mai</b>. ` +
          `Inoltre per coprire un ${K("K_{\\gamma,\\gamma}")} serve un lato intero, e con copie gemelle un cover minimo prende tutte le copie di una faccia o nessuna. Morale: esiste sempre un cover minimo con <b>esattamente una faccia per variabile</b>, cioè un assegnamento.`],
        // 8
        [`Scegli un assegnamento coi bottoni sotto. Il vertex cover corrispondente è: le <b>facce vere</b> (${K("\\gamma")} vertici per variabile) più i vertici di ${K("A")} <b>non coerenti</b> (in verde). I vertici coerenti (cerchiati di rosso) restano fuori.`,
          `Conta i vertici fuori dal cover, clausola per clausola. Una clausola <b>soddisfatta</b> ha <b>esattamente un</b> vertice coerente: la riga della sua tabella che coincide con l'assegnamento. Una clausola <b>falsa</b> ne ha <b>zero</b>, perché la riga coerente sarebbe proprio quella <b>cancellata</b> al passo 4! Quindi:` +
          `<div class="sb-key">${K("|\\text{cover}| = \\gamma n + 7m - (\\#\\text{clausole soddisfatte})")}</div>Più clausole soddisfi, più piccolo è il cover.`],
        // 9
        [`Il cover minimo di ${K("H")} si ottiene dall'assegnamento migliore: ${K("\\mathrm{VC}(H)=\\gamma n+7m-m^*")}, dove ${K("m^*")} è il massimo numero di clausole soddisfacibili.`,
          `<b>Lower bound (Lemma 5.4):</b> ${K("F_\\varphi")} è un bramble (passo 7) e i suoi hitting set sono esattamente i vertex cover di ${K("H")}, quindi ${K("\\mathrm{tw}+1=\\mathrm{bn}\\ge\\mathrm{VC}(H)")}.<br>` +
          `<b>Upper bound (Lemma 5.3):</b> si mette il cover nella bag centrale di un tripode e lungo ogni gamba si aggiungono e tolgono facce ${K("\\gamma")} alla volta, quindi ${K("\\mathrm{tw}+1\\le\\mathrm{VC}(H)+\\gamma")}.<br>` +
          `Il tree width “legge” ${K("m^*")} con un errore di al più ${K("\\gamma")}. La demo successiva mostra il tripode.`],
      ][step];
      hText.innerHTML = `<div class="sb-step"><span class="sb-num">${step + 1}</span> ${STEPS[step]}</div>` +
        `<div class="sb-what"><b>Cosa facciamo.</b> ${T[0]}</div><div class="sb-mean"><b>Che cosa significa.</b> ${T[1]}</div>`;
    }

    function drawGraph() {
      hG.innerHTML = ""; edgeEls = A.map(() => []);
      const { W, H, colX, yB, yC, box, fw, fh } = G;
      const svg = GL.svg(hG, W, H), L = svg.layers, n = P.n, m = P.cl.length;
      const showFaces = step >= 1, showK = step >= 2, gm = step >= 7, asg = step >= 8;
      const clauseVisible = (j) => step >= 5 || (step >= 3 && j === fc);
      const edgesVisible = (j) => step >= 5 || (step === 4 && j === fc);

      if (step === 0) {
        GL.el("text", { x: W / 2, y: H / 2 - 10, class: "sb-ghost", text: "il grafo è ancora vuoto: si parte dalle variabili" }, L.top);
        for (let i = 1; i <= n; i++) GL.el("text", { x: colX(i), y: H / 2 + 22, class: "sb-var", text: X(i) }, L.top);
        return;
      }
      // clique frames
      if (step >= 6) {
        GL.el("rect", { x: 14, y: yB - fh / 2 - 22, width: W - 28, height: fh + 32, rx: 12, class: "sb-frame b" }, L.hull);
        GL.el("rect", { x: 14, y: yC - fh / 2 - 10, width: W - 28, height: fh + 32, rx: 12, class: "sb-frame c" }, L.hull);
        const yTop = box(0).y - 56, yBot = box(m - 1).y + 46;
        GL.el("rect", { x: 14, y: yTop, width: W - 28, height: yBot - yTop, rx: 12, class: "sb-frame a" }, L.hull);
        GL.el("text", { x: 24, y: yB - fh / 2 - 9, class: "sb-fcap b", text: "cricca B" }, L.top);
        GL.el("text", { x: 24, y: yC + fh / 2 + 16, class: "sb-fcap c", text: "cricca C" }, L.top);
        GL.el("text", { x: 24, y: yTop + 14, class: "sb-fcap a", text: "cricca A" }, L.top);
        if (showClq) {
          for (let i = 1; i <= n; i++) for (let k = i + 1; k <= n; k++) {
            const dx = colX(k) - colX(i);
            GL.el("path", { d: `M${colX(i)},${yB - fh / 2} Q${(colX(i) + colX(k)) / 2},${yB - fh / 2 - 16 - dx / 20} ${colX(k)},${yB - fh / 2}`, class: "sb-clq" }, L.edge);
            GL.el("path", { d: `M${colX(i)},${yC + fh / 2} Q${(colX(i) + colX(k)) / 2},${yC + fh / 2 + 16 + dx / 20} ${colX(k)},${yC + fh / 2}`, class: "sb-clq" }, L.edge);
          }
          for (let x = 0; x < A.length; x++) for (let y = x + 1; y < A.length; y++) {
            const a = A[x], b = A[y];
            if (a.j === b.j) {
              const mx = (a.x + b.x) / 2, h = 6 + (b.q - a.q) * 3;
              GL.el("path", { d: `M${a.x},${a.y} Q${mx},${a.y - h} ${b.x},${b.y}`, class: "sb-clq" }, L.edge);
            } else GL.el("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: "sb-clq" }, L.edge);
          }
        }
      }
      // B–C edges
      if (showK) for (let i = 1; i <= n; i++) {
        GL.el("line", { x1: colX(i), y1: yB + fh / 2, x2: colX(i), y2: yC - fh / 2, class: "sb-k" + (gm ? " kgg" : "") }, L.edge);
        if (i === 1) GL.el("text", { x: colX(i) + (gm ? 10 : 7), y: yB + fh / 2 + 16, class: "sb-note", text: gm ? "K(γ,γ)" : "arco" }, L.top);
      }
      // clause boxes and A vertices
      P.cl.forEach((c, j) => {
        if (step < 3) return;
        const b = box(j), vis = clauseVisible(j);
        GL.el("rect", { x: b.x - 112, y: b.y - 25, width: 224, height: 50, rx: 9, class: "sb-cbox" + (vis ? "" : " ghost") + (step >= 8 ? (satisfied(c, val) ? " sat" : " unsat") : "") }, L.hull);
        GL.el("text", { x: b.x, y: b.y - 36, class: "sb-clab" + (vis ? "" : " ghost"), text: `c${sub(j + 1)} = ${clauseStr(c)}` + (step >= 8 ? (satisfied(c, val) ? "  ✓" : "  ✗") : "") }, L.top);
        if (!vis) { GL.el("text", { x: b.x, y: b.y + 2, class: "sb-ghost small", text: "(passo 6)" }, L.top); return; }
        GL.el("text", { x: b.x, y: b.y + 35, class: "sb-bitsh", text: "valori di " + c.map((l) => X(Math.abs(l))).join(" ") }, L.top);
      });
      A.forEach((a) => {
        if (!clauseVisible(a.j)) return;
        if (edgesVisible(a.j)) a.sets.forEach((s, p) => {
          const tx = colX(s.v) + (a.q - 3) * 6 + (a.j % 2 ? 2 : -2), ty = s.val ? yB + fh / 2 : yC - fh / 2;
          const e = GL.el("line", { x1: a.x, y1: a.y, x2: tx, y2: ty, class: "sb-f " + (s.val ? "up" : "down") + (step === 4 ? " mid" : "") }, L.edge);
          edgeEls[a.k].push(e);
        });
        const cons = asg && consistent(a);
        const g = GL.el("g", { class: "sb-a" + (asg ? (cons ? " out" : " in") : ""), transform: `translate(${a.x},${a.y})` }, L.node);
        GL.el("circle", { r: cons ? 8.5 : 7 }, g);
        GL.el("text", { y: 18, class: "sb-bits", text: a.vals.join("") }, g);
        GL.tip(g, () => {
          const ch = a.sets.map((s) => (s.val ? "B" : "C") + "(X_{" + s.v + "})").join(",\\,");
          let t = `<b>${K(aK(a))}</b><br>soluzione locale di ${K("c_{" + (a.j + 1) + "}")}: ` + a.sets.map((s) => K("X_{" + s.v + "}=" + (s.val ? 1 : 0))).join(", ") +
            (step >= 4 ? `<br>archi verso ${K(ch)}` : "");
          if (asg) t += cons ? "<br><b>coerente</b> con l'assegnamento: tutte le facce che sceglie sono vere ⇒ resta <b>fuori</b> dal cover."
            : "<br>non coerente: sceglie almeno una faccia falsa ⇒ deve stare <b>nel</b> cover.";
          return t;
        });
        g.addEventListener("mouseenter", () => hl(a.k, true));
        g.addEventListener("mouseleave", () => hl(a.k, false));
      });
      // faces
      if (showFaces) for (let i = 1; i <= n; i++) for (const Y of ["B", "C"]) {
        const f = Y + i, cy = Y === "B" ? yB : yC, isTrue = (Y === "B") === (val[i - 1] === 1);
        const g = GL.el("g", { class: "sb-face " + Y.toLowerCase() + (asg ? (isTrue ? " in" : " out") : "") }, L.node);
        GL.el("rect", { x: colX(i) - fw / 2, y: cy - fh / 2, width: fw, height: fh, rx: 8 }, g);
        GL.el("text", { x: colX(i), y: cy - 11, class: "sb-fl", text: faceStr(f) }, g);
        if (!gm) GL.el("text", { x: colX(i), y: cy + 10, class: "sb-fs", text: `“${X(i)} ${Y === "B" ? "vero" : "falso"}”` }, g);
        else {
          const per = Math.min(gamma, 12), rows = Math.ceil(gamma / per);
          for (let t = 0; t < gamma; t++) {
            const r = Math.floor(t / per), cIdx = t % per, cnt = r === rows - 1 ? gamma - r * per : per;
            GL.el("circle", { cx: colX(i) + (cIdx - (cnt - 1) / 2) * 8.5, cy: cy + 6 + (r - (rows - 1) / 2) * 8.5, r: 2.8, class: "sb-twin" }, g);
          }
        }
        if (step >= 5) {
          const badge = GL.el("g", { transform: `translate(${colX(i) + fw / 2 - 2},${cy - fh / 2 + 2})` }, L.top);
          GL.el("circle", { r: 11, class: "sb-badge" }, badge);
          GL.el("text", { class: "sb-badget", text: NA[f].length }, badge);
          GL.tip(badge, () => `${K(faceK(f))} ha ${NA[f].length} vicini in ${K("A")}` + (step >= 7 ? ` ${K("\\le\\gamma=" + gamma)}` : ""));
        }
        GL.tip(g, () => {
          let t = `<b>${K(faceK(f))}</b>: “${K("X_{" + i + "}")} è ${Y === "B" ? "vero" : "falso"}”.`;
          if (step >= 4) t += `<br>vicini in ${K("A")}: ${NA[f].length} (le soluzioni locali con ${K("X_{" + i + "}=" + (Y === "B" ? 1 : 0))})`;
          if (gm) t += `<br>${gamma} copie gemelle: stessi vicini.`;
          if (asg) t += isTrue ? "<br>faccia <b>vera</b> ⇒ nel cover." : "<br>faccia falsa ⇒ fuori dal cover.";
          return t;
        });
        g.addEventListener("mouseenter", () => NA[f].forEach((k) => hl(k, true, f)));
        g.addEventListener("mouseleave", () => NA[f].forEach((k) => hl(k, false)));
      }
      if (step >= 5) {
        const lg = GL.el("g", { transform: `translate(${W - 16},${H - 8})` }, L.top);
        GL.el("text", { class: "sb-note", style: "text-anchor:end", text: asg ? "verde = nel cover · cerchio rosso = fuori (coerente)" : "il numero sulla faccia = vicini in A" }, lg);
      }
    }
    function hl(k, on, onlyFace) {
      (edgeEls[k] || []).forEach((e, p) => {
        if (onlyFace) { const s = A[k].sets[p]; if ((s.val ? "B" : "C") + s.v !== onlyFace) return; }
        e.classList.toggle("hl", on);
      });
      const row = hPanel.querySelector(`tr[data-k="${k}"]`);
      if (row) row.classList.toggle("hl", on);
    }

    function drawPanel() {
      hPanel.innerHTML = "";
      const n = P.n, m = P.cl.length;
      if (step === 3 || step === 4) {
        const c = P.cl[fc];
        let h = `<div class="sb-ph">Tabella di verità di ${K("c_{" + (fc + 1) + "} = " + clauseK(c))}</div><table class="sb-tt"><tr>` +
          c.map((l) => `<th>${K("X_{" + Math.abs(l) + "}")}</th>`).join("") + "<th></th>" + c.map((l) => `<th>${K(litK(l))}</th>`).join("") +
          `<th>${K("c_{" + (fc + 1) + "}")}</th><th>vertice di ${K("A")}</th>${step === 4 ? "<th>archi verso</th>" : ""}</tr>`;
        P.table[fc].forEach((r) => {
          const lv = c.map((l, p) => (litTrue(l, r.vals[p]) ? 1 : 0));
          h += `<tr class="${r.falsifying ? "x" : ""}" ${r.a ? `data-k="${r.a.k}"` : ""}>` + r.vals.map((v) => `<td>${v}</td>`).join("") + "<td class='sep'></td>" +
            lv.map((v) => `<td class="${v ? "t" : "f"}">${v}</td>`).join("") + `<td class="${r.falsifying ? "f" : "t"}">${r.falsifying ? 0 : 1}</td>` +
            (r.falsifying ? `<td colspan="${step === 4 ? 2 : 1}" class="cut">✗ cancellato: è l'unico assegnamento che falsifica ${K("c_{" + (fc + 1) + "}")}</td>`
              : `<td>${K(aK(r.a))}</td>` + (step === 4 ? `<td>${r.a.sets.map((s) => `<span class="${s.val ? "fb" : "fc"}">${K((s.val ? "B" : "C") + "(X_{" + s.v + "})")}</span>`).join(" ")}</td>` : "")) + "</tr>";
        });
        hPanel.innerHTML = h + "</table>";
        hPanel.querySelectorAll("tr[data-k]").forEach((tr) => {
          const k = +tr.dataset.k;
          tr.addEventListener("mouseenter", () => hl(k, true)); tr.addEventListener("mouseleave", () => hl(k, false));
        });
      } else if (step === 5) {
        const fe = A.length * 3;
        hPanel.innerHTML = `<div class="sb-ph">Conteggio</div>${K("|A|=7m=" + 7 * m)} vertici di clausola, ${K("2n=" + 2 * n)} facce. ` +
          `Archi speciali: ${K("n=" + n)} archi faccia–faccia e ${K("3\\cdot 7m=" + fe)} archi ${K("A")}–faccia. ` +
          `Il numero sulla faccia conta i suoi vicini in ${K("A")}: per ogni clausola che contiene la variabile sono 4 (se il letterale ha quel segno, è vero in 4 delle 7 righe) oppure 3.`;
      } else if (step === 6) {
        const lab = GL.h("label", { class: "sb-chk" }, hPanel);
        const cb = GL.h("input", { type: "checkbox" }, lab); cb.checked = showClq;
        GL.h("span", { html: " mostra tutti gli archi delle cricche (in grigio)" }, lab);
        cb.addEventListener("change", () => { showClq = cb.checked; drawGraph(); });
        GL.h("div", { class: "sb-small", html: `Archi speciali (colorati) = la logica. Archi delle cricche (grigi) = l'impalcatura per bramble e tripode. Un arco speciale non sta mai dentro una cricca.` }, hPanel);
      } else if (step === 7) {
        const faces = []; for (let i = 1; i <= n; i++) faces.push("B" + i, "C" + i);
        let h = `<div class="sb-ph">Vicini in ${K("A")} di ogni faccia</div><table class="sb-tt"><tr>` + faces.map((f) => `<th>${K(faceK(f))}</th>`).join("") + "</tr><tr>" +
          faces.map((f) => `<td class="${NA[f].length === gamma ? "mx" : ""}">${NA[f].length}</td>`).join("") + "</tr></table>";
        const f = faces.find((x) => NA[x].length === gamma);
        h += `<div class="sb-small">${K("\\gamma = \\max = " + gamma)}. Esempio di imbroglio: un cover che contiene già ${K("B(X_1)")} prende anche ${K("C(X_1)")}. ` +
          `Paga ${K("\\gamma=" + gamma)} vertici in più e può liberare al più i ${NA.C1.length} vertici di ${K("A")} vicini di ${K("C(X_1)")}: bilancio ${K(NA.C1.length + "-" + gamma + "\\le 0")}. Barare non conviene.</div>`;
        hPanel.innerHTML = h;
      } else if (step === 8) {
        const ctr = controls(hPanel);
        span(ctr, "Assegnamento:");
        for (let i = 1; i <= n; i++) button(ctr, `${X(i)} = <b>${val[i - 1]}</b>`, () => { val[i - 1] = 1 - val[i - 1]; render(); }, val[i - 1] ? "active" : "");
        button(ctr, "★ assegnamento ottimo", () => { val = best().val; render(); }, "primary");
        const mp = satCount(val), out = A.filter(consistent).length;
        let h = "<ul class='sb-list'>";
        P.cl.forEach((c, j) => {
          const cons = A.filter((a) => a.j === j && consistent(a));
          h += satisfied(c, val)
            ? `<li class="ok">${K("c_{" + (j + 1) + "}")} soddisfatta ⇒ 1 vertice coerente fuori dal cover: ${K(aK(cons[0]))}</li>`
            : `<li class="bad">${K("c_{" + (j + 1) + "}")} falsa ⇒ 0 vertici fuori: la sua riga coerente è quella cancellata</li>`;
        });
        h += "</ul>";
        h += `<div class="sb-key">${K("|\\text{cover}| = \\gamma n + 7m - m' = " + gamma + "\\cdot" + n + "+7\\cdot" + m + "-" + mp + " = " + (gamma * n + 7 * m - mp))}</div>` +
          `<div class="sb-small">${K("m'=" + mp)} clausole soddisfatte, ${out} vertici di ${K("A")} fuori dal cover. Prova a rendere falsa una clausola e guarda il suo riquadro.</div>`;
        GL.h("div", { html: h }, hPanel);
      } else if (step === 9) {
        const b = best(), vc = gamma * n + 7 * m - b.m;
        hPanel.innerHTML = `<div class="sb-ph">Con questa formula</div>` +
          `${K("m^*=" + b.m)} ⇒ ${K("\\mathrm{VC}(H) = " + gamma + "\\cdot" + n + "+7\\cdot" + m + "-" + b.m + "=" + vc)}, quindi ` +
          `<div class="sb-key">${K((vc - 1) + "\\;\\le\\;\\mathrm{tw}(G_\\varphi)\\;\\le\\;" + (vc + gamma - 1))}</div>` +
          `<div class="sb-small">Se ${K("\\varphi")} è soddisfacibile (${K("m^*=m")}) il tree width è piccolo; se no è più grande. La finestra però è larga ${K("\\gamma")}: con una sola clausola di scarto i due casi si sovrappongono. Per questo più sotto serve il <b>gap</b> del Thm 5.6.</div>`;
      } else if (step <= 2) {
        hPanel.innerHTML = `<div class="sb-small">${step === 0 ? "Premi <b>avanti ▶</b> per cominciare." :
          step === 1 ? "Passa il mouse su una faccia per leggere il suo significato." :
            "Esempio: con " + K("X_1=1, X_2=0, X_3=0") + " il cover prende " + K("B(X_1), C(X_2), C(X_3)") + ": un vertice per arco, ognuno coperto."}</div>`;
      }
    }
    load();
  };

  /* =====================================================================
     1. sat-reduction — G_φ, tripod decomposition, bounds
     ===================================================================== */
  D["sat-reduction"] = function (root) {
    frame(root, "La riduzione 3-SAT → TW: assegnamento ⇒ tripode",
      "Scegli una formula e cambia l'assegnamento con i bottoni <b>X₁, X₂, …</b>. In <span class='green'>verde</span> ciò che sta nella bag centrale " + K("\\beta(t^*)=A'\\cup B'\\cup C'") +
      ": la <b>faccia vera</b> di ogni variabile e i vertici di A <b>non</b> coerenti. I vertici di A cerchiati di <span class='red'>rosso</span> sono coerenti con l'assegnamento (uno per clausola soddisfatta): restano fuori dalla bag. Passa sopra una riga per vedere i suoi archi; passa sopra i nodi del tripode per leggere le bag.");
    const PRE = {
      sat: { name: "φ soddisfacibile (3 variabili, 3 clausole)", n: 3, cl: [[1, -2, 3], [-1, 2, 3], [-1, -2, -3]], init: [1, 1, 1] },
      four: { name: "4 variabili, 4 clausole", n: 4, cl: [[1, 2, -3], [-1, 3, 4], [2, -3, -4], [-1, -2, 4]], init: [1, 1, 1, 0] },
      unsat: { name: "φ insoddisfacibile (tutte le 8 clausole su X₁,X₂,X₃)", n: 3,
        cl: [[1, 2, 3], [1, 2, -3], [1, -2, 3], [1, -2, -3], [-1, 2, 3], [-1, 2, -3], [-1, -2, 3], [-1, -2, -3]], init: [1, 1, 1] },
    };
    let key = "sat", P, val, A, gamma, NA;
    const c1 = controls(root);
    span(c1, "Formula:");
    select(c1, Object.entries(PRE).map(([k, p]) => [k, p.name]), (v) => { key = v; load(); }, key);
    const c2 = controls(root);
    const togg = GL.h("span", { class: "demo-controls", style: "margin:0" }, c2);
    button(c2, "★ assegnamento ottimo", () => { val = bestAssignment().val; render(); }, "primary");
    const hG = GL.h("div", {}, root);
    const c3 = controls(root);
    const sG = stat(c3, K("\\gamma")), sM = stat(c3, "soddisfatte " + K("m'")), sMs = stat(c3, K("m^*")),
      sRoot = stat(c3, K("|\\beta(t^*)|=\\gamma n+7m-m'")), sW = stat(c3, "width del tripode"), sOK = stat(c3, "TD valida?");
    const hT = GL.h("div", {}, root);
    const info = infoBox(root);

    function litStr(l) { return (l < 0 ? "¬" : "") + "X" + sub(Math.abs(l)); }
    function load() {
      P = PRE[key];
      val = P.init.slice();
      // A-vertices: per clause the 7 satisfying local assignments
      A = [];
      P.cl.forEach((c, j) => {
        for (let mask = 0; mask < 8; mask++) {
          // bit q = 1  ⇔  literal q is made TRUE
          if (mask === 0) continue;
          const sets = c.map((l, q) => {
            const lt = !!(mask & (1 << (2 - q)));
            const v = Math.abs(l), valTrue = (l > 0) === lt;
            return { v, val: valTrue, lit: lt ? l : -l };
          });
          A.push({ j, mask, sets, id: "a" + j + "_" + mask });
        }
      });
      // neighbourhoods into A of each face
      NA = {};
      for (let i = 1; i <= P.n; i++) { NA["B" + i] = []; NA["C" + i] = []; }
      A.forEach((a, k) => a.sets.forEach((s) => NA[(s.val ? "B" : "C") + s.v].push(k)));
      gamma = Math.max(...Object.values(NA).map((x) => x.length));
      togg.innerHTML = "";
      span(togg, "Assegnamento:");
      for (let i = 1; i <= P.n; i++) button(togg, "", () => { val[i - 1] = 1 - val[i - 1]; render(); }).dataset.i = i;
      render();
    }
    const consistent = (a) => a.sets.every((s) => (val[s.v - 1] === 1) === s.val);
    const satCount = (v) => P.cl.filter((c) => c.some((l) => (v[Math.abs(l) - 1] === 1) === (l > 0))).length;
    function bestAssignment() {
      let best = -1, bv = null;
      for (let mask = 0; mask < 1 << P.n; mask++) {
        const v = []; for (let i = 0; i < P.n; i++) v.push((mask >> i) & 1);
        const s = satCount(v);
        if (s > best) { best = s; bv = v; }
      }
      return { val: bv, m: best };
    }
    function tripod() {
      const trueFace = (i) => (val[i - 1] ? "B" : "C") + i;
      const rootBag = { blocks: new Set(), a: new Set() };
      for (let i = 1; i <= P.n; i++) rootBag.blocks.add(trueFace(i));
      A.forEach((a, k) => { if (!consistent(a)) rootBag.a.add(k); });
      const size = (b) => gamma * b.blocks.size + b.a.size;
      const clone = (b) => ({ blocks: new Set(b.blocks), a: new Set(b.a) });
      const legs = { A: [], B: [], C: [] };
      for (const Y of ["B", "C"]) {
        let cur = rootBag;
        const Z = Y === "B" ? "C" : "B";
        for (let i = 1; i <= P.n; i++) {
          const t = clone(cur); t.blocks.add(Y + i);
          legs[Y].push({ name: `t_{${Y},${i}}`, op: `+\\,${Y}(X_{${i}})`, bag: t });
          const t2 = clone(t); t2.blocks.delete(Z + i);
          legs[Y].push({ name: `t'_{${Y},${i}}`, op: `-\\,${Z}(X_{${i}})`, bag: t2 });
          cur = t2;
        }
      }
      let cur = rootBag;
      for (let i = 1; i <= P.n; i++) {
        const u = trueFace(i);
        const t = clone(cur); NA[u].forEach((k) => t.a.add(k));
        legs.A.push({ name: `t_{A,${i}}`, op: `+\\,N(u_{${i}})\\cap A`, bag: t });
        const t2 = clone(t); t2.blocks.delete("B" + i); t2.blocks.delete("C" + i);
        legs.A.push({ name: `t'_{A,${i}}`, op: `-\\,B(X_{${i}})\\cup C(X_{${i}})`, bag: t2 });
        cur = t2;
      }
      return { rootBag, legs, size };
    }
    /** expand to the explicit graph and check (T.1),(T.2) with GL.checkTD */
    function verify(tp) {
      const nodes = {}, edges = [];
      const blockIds = (bk) => { const out = []; for (let a = 1; a <= gamma; a++) out.push(bk.toLowerCase() + "_" + a); return out; };
      for (let i = 1; i <= P.n; i++) for (const Y of ["B", "C"]) blockIds(Y + i).forEach((v) => (nodes[v] = { x: 0, y: 0 }));
      A.forEach((a) => (nodes[a.id] = { x: 0, y: 0 }));
      const clique = (ids) => { for (let x = 0; x < ids.length; x++) for (let y = x + 1; y < ids.length; y++) edges.push([ids[x], ids[y]]); };
      const allB = [], allC = [];
      for (let i = 1; i <= P.n; i++) { allB.push(...blockIds("B" + i)); allC.push(...blockIds("C" + i)); }
      clique(allB); clique(allC); clique(A.map((a) => a.id));
      for (let i = 1; i <= P.n; i++) for (const b of blockIds("B" + i)) for (const c of blockIds("C" + i)) edges.push([b, c]);
      A.forEach((a) => a.sets.forEach((s) => blockIds((s.val ? "B" : "C") + s.v).forEach((x) => edges.push([a.id, x]))));
      const expand = (bag) => { const out = []; bag.blocks.forEach((bk) => out.push(...blockIds(bk))); bag.a.forEach((k) => out.push(A[k].id)); return out; };
      const tn = { r: { x: 0, y: 0 } }, te = [], bags = { r: expand(tp.rootBag) };
      for (const Y of ["A", "B", "C"]) {
        let prev = "r";
        tp.legs[Y].forEach((nd, j) => { const id = Y + j; tn[id] = { x: 0, y: 0 }; bags[id] = expand(nd.bag); te.push([prev, id]); prev = id; });
      }
      return GL.checkTD({ nodes, edges }, { tree: { nodes: tn, edges: te }, bags });
    }
    function render() {
      [...togg.querySelectorAll("button")].forEach((b) => { const i = +b.dataset.i; b.innerHTML = `X${sub(i)} = <b>${val[i - 1]}</b>`; b.classList.toggle("active", !!val[i - 1]); });
      const m = P.cl.length, n = P.n;
      const top = 54, rowH = 26, H = Math.max(300, top + m * rowH + 60), Wd = 740;
      hG.innerHTML = "";
      const svg = GL.svg(hG, Wd, H);
      const L = svg.layers;
      // clique frames
      GL.el("rect", { x: 6, y: top - 30, width: 300, height: m * rowH + 22, rx: 10, class: "sr-clique" }, L.hull);
      GL.el("text", { x: 14, y: top - 14, class: "sr-cap", text: "A  (cricca, 7 vertici per clausola)" }, L.top);
      const bx = (i) => 400 + (i - 0.5) * (320 / n), byB = 64, byC = H - 64;
      GL.el("rect", { x: 380, y: byB - 40, width: 350, height: 74, rx: 10, class: "sr-clique" }, L.hull);
      GL.el("rect", { x: 380, y: byC - 34, width: 350, height: 74, rx: 10, class: "sr-clique" }, L.hull);
      GL.el("text", { x: 388, y: byB - 26, class: "sr-cap", text: "B  (cricca: “X vero”)" }, L.top);
      GL.el("text", { x: 388, y: byC + 32, class: "sr-cap", text: "C  (cricca: “X falso”)" }, L.top);
      // B–C thick bars
      for (let i = 1; i <= n; i++) {
        GL.el("line", { x1: bx(i), y1: byB + 22, x2: bx(i), y2: byC - 22, class: "sr-kgg" }, L.edge);
        if (i === 1) GL.el("text", { x: bx(i) + 8, y: (byB + byC) / 2, class: "sr-small", style: "text-anchor:start", text: "K(γ,γ): tutti gli archi B(Xᵢ)–C(Xᵢ)" }, L.top);
      }
      const rowEdges = {};
      // A dots and their edges
      A.forEach((a, k) => {
        const y = top + a.j * rowH, q = [1, 2, 3, 4, 5, 6, 7].indexOf(a.mask);
        const x = 176 + q * 17;
        a.x = x; a.y = y;
        (rowEdges[a.j] = rowEdges[a.j] || []);
        a.sets.forEach((s) => {
          const tx = bx(s.v), ty = s.val ? byB + 22 : byC - 22;
          const ln = GL.el("line", { x1: x, y1: y, x2: tx - 10 + (a.mask % 7) * 3, y2: ty, class: "sr-f" }, L.edge);
          rowEdges[a.j].push(ln);
        });
      });
      const inCover = (bk) => (bk[0] === "B") === !!val[+bk.slice(1) - 1];
      P.cl.forEach((c, j) => {
        const y = top + j * rowH;
        const sat = c.some((l) => (val[Math.abs(l) - 1] === 1) === (l > 0));
        const row = GL.el("g", { class: "sr-row" }, L.node);
        GL.el("rect", { x: 8, y: y - 11, width: 296, height: 22, rx: 6, class: "sr-rowbg" }, row);
        GL.el("text", { x: 16, y, class: "sr-lab" + (sat ? " sat" : " unsat"), text: `c${sub(j + 1)}: ${c.map(litStr).join(" ∨ ")}  ${sat ? "✓" : "✗"}` }, row);
        row.addEventListener("mouseenter", () => rowEdges[j].forEach((e) => e.classList.add("hl")));
        row.addEventListener("mouseleave", () => rowEdges[j].forEach((e) => e.classList.remove("hl")));
      });
      A.forEach((a) => {
        const cons = consistent(a);
        const g = GL.el("circle", { cx: a.x, cy: a.y, r: cons ? 6.5 : 5, class: "sr-dot " + (cons ? "cons" : "cov") }, L.node);
        GL.tip(g, () => {
          const lits = a.sets.map((s) => (s.val ? "" : "\\neg ") + "X_{" + s.v + "}").join(",\\,");
          const nb = a.sets.map((s) => (s.val ? "B" : "C") + "(X_{" + s.v + "})").join(",\\,");
          return `<b>${K("a_{c_" + (a.j + 1) + "}(" + lits + ")")}</b><br>rende veri ${K(lits)} · vicini in B∪C: ${K(nb)}<br>` +
            (cons ? "<b>coerente</b> con l'assegnamento: tutti i suoi vicini sono facce vere ⇒ può stare <b>fuori</b> dalla bag centrale."
              : "non coerente: almeno un vicino è una faccia falsa ⇒ deve stare <b>nella</b> bag centrale (in A′).");
        });
        g.addEventListener("mouseenter", () => rowEdges[a.j].forEach((e) => e.classList.add("hl")));
        g.addEventListener("mouseleave", () => rowEdges[a.j].forEach((e) => e.classList.remove("hl")));
      });
      for (let i = 1; i <= n; i++) for (const Y of ["B", "C"]) {
        const bk = Y + i, cy = Y === "B" ? byB : byC, cov = inCover(bk);
        const g = GL.el("g", { class: "sr-block" + (cov ? " cov" : "") }, L.node);
        GL.el("rect", { x: bx(i) - 30, y: cy - 22, width: 60, height: 44, rx: 6 }, g);
        GL.el("text", { x: bx(i), y: cy - 6, text: `${Y}(X${sub(i)})` }, g);
        GL.el("text", { x: bx(i), y: cy + 10, class: "sr-small", text: `${gamma} copie` }, g);
        GL.tip(g, () => `${K(Y + "(X_{" + i + "})")}: ${gamma} copie gemelle (stessi vicini) di “${K("X_{" + i + "}")} ${Y === "B" ? "vero" : "falso"}”.<br>Vicini in A: ${NA[bk].length} ≤ ${K("\\gamma")}.<br>` +
          (cov ? "È la <b>faccia vera</b>: sta nella bag centrale." : "Faccia falsa: fuori dalla bag centrale."));
      }
      // stats
      const mp = satCount(val), best = bestAssignment();
      const tp = tripod();
      const sizes = [tp.size(tp.rootBag)];
      for (const Y of ["A", "B", "C"]) tp.legs[Y].forEach((nd) => sizes.push(tp.size(nd.bag)));
      const maxS = Math.max(...sizes);
      const chk = verify(tp);
      sG.textContent = gamma; sM.textContent = mp + " / " + m; sMs.textContent = best.m;
      sRoot.textContent = tp.size(tp.rootBag); sW.textContent = maxS - 1;
      sOK.innerHTML = chk.ok ? "<span class='ok'>sì ✓</span>" : "<span class='bad'>no ✗</span>";
      drawTripod(tp, maxS);
      const ub = gamma * (n + 1) + 7 * m - mp - 1, lb = gamma * n + 7 * m - best.m - 1, kphi = gamma * (n + 1) + 6 * m - 1;
      info.innerHTML =
        `Bag centrale: ${K("\\gamma n + 7m - m' = " + gamma + "\\cdot" + n + " + 7\\cdot" + m + " - " + mp + " = " + tp.size(tp.rootBag))}. ` +
        `Lungo le gambe si aggiunge al più ${K("\\gamma=" + gamma)} prima di togliere ${K("\\gamma")}: la bag più grande ha ${maxS} vertici ⇒ width ${maxS - 1} ${K("\\le \\gamma(n+1)+7m-m'-1 = " + ub)} (Lemma 5.3). ` +
        `Il grafo esplicito ha ${2 * gamma * n + 7 * m} vertici; (T.1) e (T.2) sono stati <b>verificati</b> ${chk.ok ? "✓" : "✗"}.<br>` +
        `<b>Lower bound</b> (Lemma 5.4): il massimo di clausole soddisfacibili è ${K("m^*=" + best.m)}, quindi ${K("\\mathrm{tw}(G_\\varphi)\\ge \\gamma n+7m-m^*-1 = " + lb)}. ` +
        `Soglia della riduzione: ${K("k_\\varphi=\\gamma(n+1)+6m-1=" + kphi)}. ` +
        (best.m === m ? `Qui ${K("\\varphi")} è soddisfacibile: con l'assegnamento ottimo la width scende a ${K("\\le k_\\varphi")}.`
          : `Qui ${K("\\varphi")} è <b>insoddisfacibile</b> ma con una sola clausola di scarto: il lower bound ${lb} non supera ${K("k_\\varphi")}, per questo serve il <b>gap</b> del Thm 5.6.`);
    }
    function drawTripod(tp, maxS) {
      hT.innerHTML = "";
      const n = P.n, Wd = 740, H = 260, cx = 330, cy = 124;
      const svg = GL.svg(hT, Wd, H);
      GL.el("text", { x: 8, y: 16, class: "sr-cap", style: "fill:var(--blue)", text: "Il tripode (T_𝔄, β_𝔄): il numero in ogni nodo è |β(t)|" }, svg.layers.top);
      const rootS = tp.size(tp.rootBag);
      const pos = { A: [], B: [], C: [] };
      for (let j = 0; j < 2 * n; j++) {
        const f = (j + 1) / (2 * n);
        pos.A.push({ x: cx - 40 - f * 270, y: cy });
        pos.B.push({ x: cx + 40 + f * 340, y: cy - 22 - f * 66 });
        pos.C.push({ x: cx + 40 + f * 340, y: cy + 22 + f * 66 });
      }
      const node = (x, y, s, r, name, op, bag) => {
        const g = GL.el("g", { class: "sr-tn" + (s === maxS ? " max" : s > rootS ? " up" : ""), transform: `translate(${x},${y})` }, svg.layers.node);
        GL.el("circle", { r }, g); GL.el("text", { text: s }, g);
        GL.tip(g, () => {
          const bl = [...bag.blocks].sort().map((b) => b[0] + "(X_{" + b.slice(1) + "})").join(",\\,");
          return `<b>${K(name)}</b> ${op ? "· " + K(op) : ""}<br>${K("|\\beta| = " + s)}<br>facce presenti: ${K(bl || "\\emptyset")} (×${gamma})<br>vertici di A: ${bag.a.size}` +
            (s === maxS ? "<br><b>bag più grande</b> ⇒ width = " + (s - 1) : "");
        });
      };
      for (const Y of ["A", "B", "C"]) {
        let px = cx, py = cy;
        pos[Y].forEach((p) => { GL.el("line", { x1: px, y1: py, x2: p.x, y2: p.y, class: "gl-tree-edge" }, svg.layers.edge); px = p.x; py = p.y; });
        const end = pos[Y][pos[Y].length - 1];
        GL.el("text", { x: end.x + (Y === "A" ? -2 : 4), y: end.y + (Y === "A" ? 26 : Y === "B" ? -20 : 24), class: "sr-small", style: "text-anchor:" + (Y === "A" ? "start" : "middle"), text: Y === "A" ? "= A" : Y === "B" ? "= A′ ∪ B" : "= A′ ∪ C" }, svg.layers.top);
        GL.el("text", { x: pos[Y][0].x + (Y === "A" ? 0 : -6), y: pos[Y][0].y + (Y === "A" ? -20 : Y === "B" ? -18 : 26), class: "sr-cap", style: "fill:" + (Y === "A" ? "var(--green)" : Y === "B" ? "var(--sky)" : "var(--magenta)"), text: "gamba " + Y }, svg.layers.top);
      }
      node(cx, cy, rootS, 22, "t^*", "A'\\cup B'\\cup C'", tp.rootBag);
      for (const Y of ["A", "B", "C"]) tp.legs[Y].forEach((nd, j) => node(pos[Y][j].x, pos[Y][j].y, tp.size(nd.bag), 14, nd.name, nd.op, nd.bag));
      const lg = GL.el("g", { transform: `translate(8, ${H - 14})` }, svg.layers.top);
      GL.el("text", { x: 0, y: 0, class: "sr-small", style: "text-anchor:start", text: "rosso = bag più grande · arancione = più grande della bag centrale (al più +γ)" }, lg);
    }
    load();
  };

  /* =====================================================================
     1b. tripod-build — the tripod of Lemma 5.3 walked node by node:
         bag contents on G_φ, what is added/removed and why, which edges
         get covered (T.1), and the subtree of each vertex on hover (T.2).
     ===================================================================== */
  D["tripod-build"] = function (root) {
    frame(root, "Il tripode, nodo per nodo",
      "Scegli un assegnamento, poi percorri l'albero con <b>avanti ▶</b> (o clicca un nodo dell'albero). Sopra vedi il grafo: " +
      "<span class='sb-in'>giallo</span> = nella bag del nodo corrente, sbiadito = fuori. Gli archi <b class='orange'>arancioni</b> sono quelli coperti <b>per la prima volta</b> in questo nodo. " +
      "Passa il mouse su una faccia o un vertice di A: nell'albero si accendono i nodi che lo contengono, e formano sempre un pezzo connesso (T.2).");
    const PRE = {
      two: { name: "(X₁ ∨ ¬X₂ ∨ X₃) ∧ (¬X₁ ∨ X₂ ∨ ¬X₃)", n: 3, cl: [[1, -2, 3], [-1, 2, -3]], init: [1, 1, 1] },
      four: { name: "4 clausole su X₁, X₂, X₃", n: 3, cl: [[1, 2, 3], [-1, -2, 3], [1, -2, -3], [-1, 2, -3]], init: [1, 1, 1] },
    };
    let key = "two", P, A, NA, gamma, val, cur = 0, seq = [], blockEdges = [];
    const c1 = controls(root);
    span(c1, "Formula:");
    select(c1, Object.entries(PRE).map(([k, p]) => [k, p.name]), (v) => { key = v; load(); }, key);
    const c2 = controls(root);
    const togg = GL.h("span", { class: "demo-controls", style: "margin:0" }, c2);
    const nav = GL.h("div", { class: "sb-nav" }, root);
    const bPrev = button(nav, "◀ indietro", () => go(cur - 1));
    const lab = GL.h("span", { class: "tb-lab" }, nav);
    const bNext = button(nav, "avanti ▶", () => go(cur + 1), "primary");
    button(nav, "↺ dal centro", () => go(0));
    const hText = GL.h("div", { class: "sb-text" }, root);
    const hG = GL.h("div", {}, root);
    const hT = GL.h("div", {}, root);
    const c3 = controls(root);
    const sBag = stat(c3, "|β(t)|"), sMax = stat(c3, "bag più grande finora"), sCov = stat(c3, "archi coperti");

    const X = (i) => "X" + sub(i);
    const litTrue = (l, x) => (l > 0) === (x === 1);
    const faceK = (f) => f[0] + "(X_{" + f.slice(1) + "})";
    const faceStr = (f) => f[0] + "(" + X(+f.slice(1)) + ")";
    const consistent = (a) => a.sets.every((s) => (val[s.v - 1] === 1) === s.val);
    const trueFace = (i) => (val[i - 1] ? "B" : "C") + i;
    const satCount = (v) => P.cl.filter((c) => c.some((l) => litTrue(l, v[Math.abs(l) - 1]))).length;
    function bestVal() {
      let bm = -1, bv = null;
      for (let mask = 0; mask < 1 << P.n; mask++) { const v = []; for (let i = 0; i < P.n; i++) v.push((mask >> i) & 1); const s = satCount(v); if (s > bm) { bm = s; bv = v; } }
      return bv;
    }

    function load() {
      P = PRE[key]; val = P.init.slice(); cur = 0;
      A = []; NA = {};
      for (let i = 1; i <= P.n; i++) { NA["B" + i] = []; NA["C" + i] = []; }
      P.cl.forEach((c, j) => {
        let q = 0;
        for (let bits = 0; bits < 8; bits++) {
          const vals = [0, 1, 2].map((p) => (bits >> (2 - p)) & 1);
          if (c.every((l, p) => !litTrue(l, vals[p]))) continue;
          const a = { j, bits, vals, q: q++, k: A.length, sets: c.map((l, p) => ({ v: Math.abs(l), val: vals[p] === 1 })) };
          A.push(a); a.sets.forEach((s) => NA[(s.val ? "B" : "C") + s.v].push(a.k));
        }
      });
      gamma = Math.max(...Object.values(NA).map((x) => x.length));
      // block-level edges, with their number of real edges
      blockEdges = [];
      const g2 = gamma * gamma;
      for (let i = 1; i <= P.n; i++) {
        blockEdges.push({ u: "B" + i, v: "C" + i, cat: "K", w: g2 });
        blockEdges.push({ u: "B" + i, v: "B" + i, cat: "B", w: (gamma * (gamma - 1)) / 2 });
        blockEdges.push({ u: "C" + i, v: "C" + i, cat: "C", w: (gamma * (gamma - 1)) / 2 });
        for (let k = i + 1; k <= P.n; k++) { blockEdges.push({ u: "B" + i, v: "B" + k, cat: "B", w: g2 }); blockEdges.push({ u: "C" + i, v: "C" + k, cat: "C", w: g2 }); }
      }
      A.forEach((a) => a.sets.forEach((s) => blockEdges.push({ u: "a" + a.k, v: (s.val ? "B" : "C") + s.v, cat: "AF", w: gamma })));
      for (let x = 0; x < A.length; x++) for (let y = x + 1; y < A.length; y++) blockEdges.push({ u: "a" + x, v: "a" + y, cat: "A", w: 1 });
      makeToggles(); build();
    }
    function makeToggles() {
      togg.innerHTML = "";
      span(togg, "Assegnamento:");
      for (let i = 1; i <= P.n; i++) button(togg, `${X(i)} = <b>${val[i - 1]}</b>`, () => { val[i - 1] = 1 - val[i - 1]; makeToggles(); build(); }, val[i - 1] ? "active" : "");
      button(togg, "★ ottimo", () => { val = bestVal(); makeToggles(); build(); });
      GL.h("span", { class: "sb-nm", html: `soddisfatte ${K("m'=" + satCount(val))} su ${K("m=" + P.cl.length)}, ${K("\\gamma=" + gamma)}` }, togg);
    }

    /* ---------- the tripod ---------- */
    const clone = (b) => ({ f: new Set(b.f), a: new Set(b.a) });
    const size = (b) => gamma * b.f.size + b.a.size;
    const has = (b, x) => (x[0] === "a" ? b.a.has(+x.slice(1)) : b.f.has(x));
    function build() {
      const r = { f: new Set(), a: new Set() };
      for (let i = 1; i <= P.n; i++) r.f.add(trueFace(i));
      A.forEach((a) => { if (!consistent(a)) r.a.add(a.k); });
      seq = [{ leg: null, kind: "root", name: "t^*", bag: r, addF: [], remF: [], addA: [] }];
      for (const Y of ["B", "C"]) {
        const Z = Y === "B" ? "C" : "B";
        let prev = r;
        for (let i = 1; i <= P.n; i++) {
          const t = clone(prev), addF = t.f.has(Y + i) ? [] : [Y + i]; t.f.add(Y + i);
          seq.push({ leg: Y, i, kind: "add", name: `t_{${Y},${i}}`, bag: t, addF, remF: [], addA: [] });
          const t2 = clone(t), remF = t2.f.has(Z + i) ? [Z + i] : []; t2.f.delete(Z + i);
          seq.push({ leg: Y, i, kind: "rem", name: `t'_{${Y},${i}}`, bag: t2, addF: [], remF, addA: [], end: i === P.n });
          prev = t2;
        }
      }
      let prev = r;
      for (let i = 1; i <= P.n; i++) {
        const u = trueFace(i), t = clone(prev), addA = NA[u].filter((k) => !t.a.has(k));
        addA.forEach((k) => t.a.add(k));
        seq.push({ leg: "A", i, kind: "add", name: `t_{A,${i}}`, bag: t, addF: [], remF: [], addA, u });
        const t2 = clone(t), remF = ["B" + i, "C" + i].filter((f) => t2.f.has(f)); remF.forEach((f) => t2.f.delete(f));
        seq.push({ leg: "A", i, kind: "rem", name: `t'_{A,${i}}`, bag: t2, addF: [], remF, addA: [], end: i === P.n });
        prev = t2;
      }
      // tree edges (parent index)
      let last = { B: 0, C: 0, A: 0 };
      seq.forEach((nd, idx) => { if (idx === 0) return; nd.parent = last[nd.leg]; last[nd.leg] = idx; });
      // first node (in walk order) covering each block edge
      seq.forEach((nd) => { nd.cov = []; });
      blockEdges.forEach((e) => { e.at = seq.findIndex((nd) => has(nd.bag, e.u) && has(nd.bag, e.v)); if (e.at >= 0) seq[e.at].cov.push(e); });
      seq.push({ kind: "summary", name: "riepilogo" });
      go(Math.min(cur, seq.length - 1));
    }
    /** nodes containing x induce a connected subtree? */
    function connected(x) {
      const ids = seq.map((nd, i) => (nd.bag && has(nd.bag, x) ? i : -1)).filter((i) => i >= 0);
      if (!ids.length) return false;
      const set = new Set(ids), seen = new Set([ids[0]]), st = [ids[0]];
      while (st.length) {
        const v = st.pop();
        seq.forEach((nd, i) => { if (!nd.bag) return; const nb = nd.parent === v ? i : i === v ? nd.parent : -1; if (nb != null && nb >= 0 && set.has(nb) && !seen.has(nb)) { seen.add(nb); st.push(nb); } });
      }
      return seen.size === set.size;
    }

    function go(k) { cur = Math.max(0, Math.min(seq.length - 1, k)); render(); }
    function render() {
      bPrev.disabled = cur === 0; bNext.disabled = cur === seq.length - 1;
      const nd = seq[cur];
      lab.innerHTML = nd.kind === "summary" ? "riepilogo" : `nodo ${cur + 1} di ${seq.length - 1}: ${K(nd.name)}`;
      drawText(nd); drawGraph(nd); drawTree();
      const sizes = seq.slice(0, Math.min(cur + 1, seq.length - 1)).map((s) => size(s.bag));
      sBag.textContent = nd.bag ? size(nd.bag) : "—";
      sMax.textContent = Math.max(...sizes);
      const tot = blockEdges.reduce((s, e) => s + e.w, 0), done = blockEdges.filter((e) => e.at >= 0 && e.at <= cur).reduce((s, e) => s + e.w, 0);
      sCov.innerHTML = `${done} / ${tot}` + (done === tot ? " <span class='ok'>✓</span>" : "");
    }

    const CAT = { K: (e) => `${K("K_{\\gamma,\\gamma}")} tra ${K(faceK(e.u))} e ${K(faceK(e.v))}`, AF: () => `archi ${K("A")}–faccia`, A: () => `archi della cricca ${K("A")}`, B: () => `archi della cricca ${K("B")}`, C: () => `archi della cricca ${K("C")}` };
    function covList(nd) {
      if (!nd.cov.length) return "nessun arco nuovo.";
      const groups = {};
      nd.cov.forEach((e) => { const key2 = e.cat === "K" ? "K" + e.u : e.cat; (groups[key2] = groups[key2] || { e, w: 0 }).w += e.w; });
      return Object.values(groups).map((g) => `${g.w} ${CAT[g.e.cat](g.e)}`).join(", ") + ".";
    }
    function drawText(nd) {
      const n = P.n, m = P.cl.length, mp = satCount(val);
      let what = "", why = "";
      if (nd.kind === "root") {
        what = `Bag centrale ${K("\\beta(t^*) = A'\\cup B'\\cup C'")}: la <b>faccia vera</b> di ogni variabile (${K("\\gamma")} vertici l'una) e i vertici di ${K("A")} <b>non coerenti</b>. È proprio il <b>vertex cover</b> dell'assegnamento. ` +
          `Taglia ${K("\\gamma n+7m-m' = " + gamma + "\\cdot" + n + "+7\\cdot" + m + "-" + mp + " = " + size(nd.bag))}.`;
        why = `Perché partire da un vertex cover? Ogni arco speciale ha <b>almeno un estremo qui</b>. Le tre gambe dovranno solo portare l'<b>altro</b> estremo in una bag mentre il primo è ancora presente. ` +
          `Le gambe trasformano questa bag, una variabile alla volta, nelle tre cricche: gamba ${K("B")} → ${K("A'\\cup B")}, gamba ${K("C")} → ${K("A'\\cup C")}, gamba ${K("A")} → ${K("A")}.`;
      } else if (nd.kind === "summary") {
        const sizes = seq.filter((s) => s.bag).map((s) => size(s.bag)), mx = Math.max(...sizes), rootS = size(seq[0].bag);
        const tot = blockEdges.reduce((s, e) => s + e.w, 0), unc = blockEdges.filter((e) => e.at < 0).length;
        const items = ["B", "C"].flatMap((Y) => Array.from({ length: n }, (_, i) => Y + (i + 1))).concat(A.map((a) => "a" + a.k));
        const t2 = items.every(connected);
        what = `<b>(T.1)</b> tutti i ${tot} archi di ${K("G_\\varphi")} sono coperti da qualche bag ${unc ? "<span class='bad'>✗</span>" : "<span class='ok'>✓</span>"}. ` +
          `<b>(T.2)</b> per ogni vertice i nodi che lo contengono sono connessi ${t2 ? "<span class='ok'>✓</span>" : "<span class='bad'>✗</span>"}: lungo una gamba un vertice viene aggiunto al più una volta e, una volta tolto, non torna più.`;
        why = `Bag centrale ${rootS}, bag più grande ${mx} (al più ${K("+\\gamma")}: ogni passo aggiunge ${K("\\le\\gamma")} e poi toglie ${K("\\gamma")}). ` +
          `Quindi <b>width = ${mx - 1}</b> ${K("\\le \\gamma(n+1)+7m-m'-1 = " + (gamma * (n + 1) + 7 * m - mp - 1))}. Più clausole soddisfa l'assegnamento, più piccola è la bag centrale e più sottile la decomposizione: è il Lemma 5.3.`;
      } else {
        const Y = nd.leg, i = nd.i, xv = val[i - 1], Xi = K("X_{" + i + "}"), vs = xv ? "vero" : "falso";
        if (Y === "B" || Y === "C") {
          const Z = Y === "B" ? "C" : "B", other = K(faceK(Z + i)), mine = K(faceK(Y + i));
          if (nd.kind === "add") {
            if (!nd.addF.length) { what = `Gamba ${K(Y)}, variabile ${Xi} (${vs}). ${mine} è la faccia vera: <b>c'è già</b>. Nessun cambiamento.`; why = `Il nodo serve solo a tenere la stessa struttura per tutte le variabili.`; }
            else { what = `Gamba ${K(Y)}, variabile ${Xi} (${vs}). <b>Aggiungiamo</b> ${mine}: ${K("+\\gamma")} vertici.`; why = `Per un attimo la bag contiene <b>entrambe</b> le facce di ${Xi}: è il momento giusto per coprire il ${K("K_{\\gamma,\\gamma}")} tra loro. ${mine} incontra anche i vertici di ${K("A'")} e le facce ${K(Y)} già presenti.`; }
          } else {
            if (!nd.remF.length) { what = `Togliere ${other}: <b>non c'era</b> (era la faccia falsa). Nessun cambiamento.`; why = `—`; }
            else { what = `<b>Togliamo</b> ${other}: ${K("-\\gamma")} vertici.`; why = `Si può togliere perché i suoi archi sono tutti già coperti: verso ${K("A'")} e verso le altre facce ${K(Z)} nel centro, verso ${mine} al nodo precedente. In questa gamba non tornerà più, quindi (T.2) resta vera.`; }
            if (nd.end) why += ` <b>Fine della gamba:</b> la bag è ${K("A'\\cup " + Y)}, la cricca ${K(Y)} sta intera in una bag ✓.`;
          }
        } else {
          const u = K(faceK(nd.u || trueFace(i)));
          if (nd.kind === "add") {
            what = `Gamba ${K("A")}, variabile ${Xi} (${vs}). La sua faccia vera è ${K("u_{" + i + "}")} = ${u}. <b>Aggiungiamo</b> ${K("N(u_{" + i + "})\\cap A")}, i vertici di ${K("A")} che scelgono ${K("X_{" + i + "}=" + xv)}. ` +
              (nd.addA.length ? `Quelli non coerenti c'erano già; entrano ${nd.addA.length} vertici <b>coerenti</b> nuovi: ${K("+" + nd.addA.length + "\\le\\gamma")}.` : `Erano già tutti nella bag: ${K("+0")}.`);
            why = `I vertici coerenti erano rimasti fuori dal centro. Un vertice coerente ha come vicini solo <b>facce vere</b>, e in questa gamba le facce vere ci sono ancora finché non le togliamo. ` +
              `Lo facciamo entrare ora, mentre ${u} è presente: così il suo arco verso ${u} viene coperto qui.`;
          } else {
            what = `<b>Togliamo</b> le facce di ${Xi} (c'è solo ${u}): ${K("-\\gamma")} vertici.`;
            why = `Ormai ogni vertice di ${K("A")} vicino a ${u} è nella bag e il suo arco con ${u} è coperto. ${u} non serve più.`;
            if (nd.end) why += ` <b>Fine della gamba:</b> la bag è tutto ${K("A")}, la cricca ${K("A")} sta in una bag ✓.`;
          }
        }
        why += `<br><b>Archi coperti per la prima volta qui:</b> ${covList(nd)}`;
      }
      if (nd.kind === "root") why += `<br><b>Archi coperti qui:</b> ${covList(nd)}`;
      hText.innerHTML = `<div class="sb-what"><b>Cosa succede.</b> ${what}</div><div class="sb-mean"><b>Perché.</b> ${why}</div>`;
    }

    let treeEls = [];
    function drawGraph(nd) {
      hG.innerHTML = "";
      const n = P.n, m = P.cl.length, gaps = Math.max(1, n - 1), rows = Math.ceil(m / gaps);
      const W = 760, colX = (i) => 105 + (i - 1) * ((W - 210) / Math.max(1, n - 1));
      const yB = 50, yA0 = 158, rowH = 96, yC = yA0 + (rows - 1) * rowH + 108, fw = 128, fh = 46, H = yC + 50;
      const box = (j) => { const g = j % gaps, r = Math.floor(j / gaps); return { x: (colX(g + 1) + colX(g + 2)) / 2, y: yA0 + r * rowH }; };
      A.forEach((a) => { const b = box(a.j); a.x = b.x - 90 + a.q * 30; a.y = b.y - 4; });
      const svg = GL.svg(hG, W, H), L = svg.layers, bag = nd.bag;
      const newE = new Set((nd.cov || []).map((e) => e.u + "|" + e.v));
      const inB = (x) => bag && has(bag, x);
      for (let i = 1; i <= n; i++) {
        const isNew = newE.has("B" + i + "|C" + i);
        GL.el("line", { x1: colX(i), y1: yB + fh / 2, x2: colX(i), y2: yC - fh / 2, class: "tb-e k" + (isNew ? " new" : "") }, L.edge);
      }
      P.cl.forEach((c, j) => {
        const b = box(j);
        GL.el("rect", { x: b.x - 112, y: b.y - 25, width: 224, height: 50, rx: 9, class: "sb-cbox" }, L.hull);
        GL.el("text", { x: b.x, y: b.y - 34, class: "sb-clab", text: `c${sub(j + 1)}` }, L.top);
      });
      A.forEach((a) => {
        a.sets.forEach((s) => {
          const f = (s.val ? "B" : "C") + s.v, isNew = newE.has("a" + a.k + "|" + f);
          const tx = colX(s.v) + (a.q - 3) * 6, ty = s.val ? yB + fh / 2 : yC - fh / 2;
          GL.el("line", { x1: a.x, y1: a.y, x2: tx, y2: ty, class: "tb-e f" + (isNew ? " new" : "") }, L.edge);
        });
        const added = nd.addA && nd.addA.includes(a.k), cons = consistent(a);
        const g = GL.el("g", { class: "tb-a" + (inB("a" + a.k) ? " in" : "") + (added ? " added" : "") + (cons ? " cons" : ""), transform: `translate(${a.x},${a.y})` }, L.node);
        GL.el("circle", { r: 8 }, g);
        GL.el("text", { y: 18, class: "sb-bits", text: a.vals.join("") }, g);
        GL.tip(g, () => `vertice di ${K("A")} (clausola ${K("c_{" + (a.j + 1) + "}")}, valori ${a.vals.join("")})<br>` + (cons ? "<b>coerente</b>: fuori dalla bag centrale, entra nella gamba A." : "non coerente: sta nella bag centrale (A′).") +
          "<br>Nodi che lo contengono: si accendono nell'albero.");
        g.addEventListener("mouseenter", () => lightTree("a" + a.k, true)); g.addEventListener("mouseleave", () => lightTree(null, false));
      });
      for (let i = 1; i <= n; i++) for (const Y of ["B", "C"]) {
        const f = Y + i, cy = Y === "B" ? yB : yC, isT = trueFace(i) === f;
        const added = nd.addF && nd.addF.includes(f), removed = nd.remF && nd.remF.includes(f);
        const g = GL.el("g", { class: "tb-face " + Y.toLowerCase() + (inB(f) ? " in" : "") + (added ? " added" : "") + (removed ? " removed" : "") }, L.node);
        GL.el("rect", { x: colX(i) - fw / 2, y: cy - fh / 2, width: fw, height: fh, rx: 8 }, g);
        GL.el("text", { x: colX(i), y: cy - 8, class: "sb-fl", text: faceStr(f) + (added ? "  +" : removed ? "  −" : "") }, g);
        GL.el("text", { x: colX(i), y: cy + 10, class: "sb-fs", text: (isT ? "faccia vera" : "faccia falsa") + ` · ${gamma} copie` }, g);
        GL.tip(g, () => `<b>${K(faceK(f))}</b>: ${isT ? "faccia vera (nel centro)" : "faccia falsa"}.<br>Nell'albero si accendono i nodi che la contengono.`);
        g.addEventListener("mouseenter", () => lightTree(f, true)); g.addEventListener("mouseleave", () => lightTree(null, false));
      }
      GL.el("text", { x: W - 12, y: H - 8, class: "sb-note", style: "text-anchor:end", text: "faccia o vertice con bordo verde = appena aggiunto · rosso = appena tolto" }, L.top);
    }
    function lightTree(x, on) {
      treeEls.forEach(({ g, idx }) => g.classList.toggle("lit", !!(on && seq[idx].bag && has(seq[idx].bag, x))));
    }
    function drawTree() {
      hT.innerHTML = ""; treeEls = [];
      const n = P.n, Wd = 760, H = 250, cx = 330, cy = 122;
      const svg = GL.svg(hT, Wd, H);
      GL.el("text", { x: 8, y: 16, class: "sr-cap", style: "fill:var(--blue)", text: "L'albero T: il numero in ogni nodo è |β(t)| · clicca un nodo per andarci" }, svg.layers.top);
      const pos = [{ x: cx, y: cy }], cnt = { A: 0, B: 0, C: 0 };
      seq.forEach((nd, idx) => {
        if (!nd.bag || idx === 0) return;
        const j = cnt[nd.leg]++, f = (j + 1) / (2 * n);
        pos[idx] = nd.leg === "A" ? { x: cx - 40 - f * 270, y: cy } : nd.leg === "B" ? { x: cx + 40 + f * 340, y: cy - 22 - f * 66 } : { x: cx + 40 + f * 340, y: cy + 22 + f * 66 };
      });
      const rootS = size(seq[0].bag);
      seq.forEach((nd, idx) => { if (nd.bag && idx > 0) GL.el("line", { x1: pos[nd.parent].x, y1: pos[nd.parent].y, x2: pos[idx].x, y2: pos[idx].y, class: "gl-tree-edge" }, svg.layers.edge); });
      seq.forEach((nd, idx) => {
        if (!nd.bag) return;
        const s = size(nd.bag), p = pos[idx];
        const g = GL.el("g", { class: "tb-tn" + (idx === cur ? " cur" : "") + (idx > cur && seq[cur].kind !== "summary" ? " fut" : "") + (s > rootS ? " up" : ""), transform: `translate(${p.x},${p.y})` }, svg.layers.node);
        GL.el("circle", { r: idx === 0 ? 21 : 14 }, g);
        GL.el("text", { text: s }, g);
        GL.tip(g, () => `<b>${K(nd.name)}</b> · ${K("|\\beta|=" + s)}`);
        g.addEventListener("click", () => go(idx));
        treeEls.push({ g, idx });
      });
      [["A", "gamba A", "var(--green)", -1], ["B", "gamba B", "var(--sky)", -1], ["C", "gamba C", "var(--magenta)", -1]].forEach(([Y, t, col]) => {
        const first = seq.findIndex((s) => s.leg === Y), last = seq.map((s) => s.leg).lastIndexOf(Y);
        const p0 = pos[first], p1 = pos[last];
        GL.el("text", { x: p0.x + (Y === "A" ? 0 : -4), y: p0.y + (Y === "A" ? -22 : Y === "B" ? -20 : 28), class: "sr-cap", style: "fill:" + col, text: t }, svg.layers.top);
        GL.el("text", { x: p1.x + (Y === "A" ? 0 : 4), y: p1.y + (Y === "A" ? 30 : Y === "B" ? -20 : 26), class: "sr-small", style: "text-anchor:middle", text: Y === "A" ? "= A" : Y === "B" ? "= A′ ∪ B" : "= A′ ∪ C" }, svg.layers.top);
      });
      GL.el("text", { x: 8, y: H - 10, class: "sr-small", style: "text-anchor:start", text: "arancione = bag più grande di quella centrale (al più +γ)" }, svg.layers.top);
    }
    load();
  };

  /* =====================================================================
     2. bal-separation — balanced W-separations (Def 5.9, Obs 5.10–5.13)
     ===================================================================== */
  D["bal-separation"] = function (root) {
    frame(root, "Separazioni bilanciate vs separatori bilanciati",
      "I vertici <b class='red'>rossi</b> sono W. Colora i vertici con il pennello scelto: <span class='orange'>■ X∖Y</span>, <span class='violet'>■ X∩Y</span>, <span class='sky'>■ Y∖X</span>. " +
      "Gli archi in rosso tratteggiato collegano X∖Y e Y∖X: allora (X,Y) <b>non</b> è una separazione. Confronta i due test: la separazione chiede due lati con 0 &lt; |·∩W| ≤ ⅔|W|; il separatore X∩Y chiede che <i>ogni</i> componente di G − (X∩Y) abbia ≤ ½|W|.");
    const grid = (W, side) => {
      const nodes = {}, edges = [];
      for (let i = 1; i <= 7; i++) for (let j = 1; j <= 5; j++) {
        nodes[i + "," + j] = { x: 50 + (j - 1) * 56, y: 30 + (i - 1) * 46 };
        if (j < 5) edges.push([i + "," + j, i + "," + (j + 1)]);
        if (i < 7) edges.push([i + "," + j, i + 1 + "," + j]);
      }
      return { g: { nodes, edges }, W, side, small: true };
    };
    const ex1 = () => {
      const W = []; for (const i of [1, 3, 5, 7]) for (let j = 1; j <= 5; j++) W.push(i + "," + j);
      const side = {};
      for (let i = 1; i <= 7; i++) for (let j = 1; j <= 5; j++) side[i + "," + j] = j === i - 1 ? "S" : j > i - 1 ? "X" : "Y";
      return grid(W, side);
    };
    const ex2 = () => grid(["1,1", "4,3"], { "1,1": "X", "1,2": "S", "2,1": "S" });
    const ex3 = () => grid(["2,2", "2,4", "3,3", "4,2", "4,3", "4,4", "5,3", "6,2", "6,4"], { "4,3": "X", "3,3": "S", "4,2": "S", "4,4": "S", "5,3": "S" });
    const o510 = () => ({ g: { nodes: { 1: { x: 120, y: 150 }, 2: { x: 220, y: 150 } }, edges: [["1", "2"]] }, W: ["1", "2"], side: { 1: "S" } });
    const o511 = () => ({ g: { nodes: { 1: { x: 90, y: 150 }, 2: { x: 170, y: 150 }, 3: { x: 260, y: 150 } }, edges: [["1", "2"]] }, W: ["1", "2", "3"], side: { 1: "X", 2: "X", 3: "Y" } });
    const o512 = () => {
      const nodes = {}, edges = [];
      const L = GL.circleLayout(["1", "2", "3", "4", "5", "6"], 120, 160, 85, Math.PI / 6);
      const R = GL.circleLayout(["6", "7", "8", "9"], 280, 160, 60, Math.PI);
      for (let v = 1; v <= 6; v++) nodes[v] = L[v];
      nodes[6] = { x: 205, y: 160 };
      nodes[7] = R[7]; nodes[8] = R[8]; nodes[9] = R[9];
      nodes[7] = { x: 270, y: 105 }; nodes[8] = { x: 330, y: 160 }; nodes[9] = { x: 270, y: 215 };
      for (let a = 1; a <= 6; a++) for (let b = a + 1; b <= 6; b++) edges.push([String(a), String(b)]);
      for (const [a, b] of [[6, 7], [6, 8], [6, 9], [7, 8], [7, 9], [8, 9]]) edges.push([String(a), String(b)]);
      const side = { 1: "X", 2: "X", 3: "X", 4: "X", 5: "X", 6: "S", 7: "Y", 8: "Y", 9: "Y" };
      return { g: { nodes, edges }, W: ["1", "2", "3", "4", "5", "6", "7", "8", "9"], side };
    };
    const PRE = {
      ex1: { name: "slide 5.23 (a): W = righe dispari", make: ex1 },
      ex2: { name: "slide 5.23 (b): |W| = 2", make: ex2 },
      ex3: { name: "slide 5.23 (c): W attorno al centro", make: ex3 },
      o510: { name: "Oss. 5.10: un arco", make: o510 },
      o511: { name: "Oss. 5.11: arco + vertice isolato", make: o511 },
      o512: { name: "Oss. 5.12: due cricche con un vertice in comune", make: o512 },
    };
    let key = "ex1", G, adj, W, side, brush = "X", ids, small = false;
    const c1 = controls(root);
    span(c1, "Esempio:");
    select(c1, Object.entries(PRE).map(([k, p]) => [k, p.name]), (v) => { key = v; load(); }, key);
    const c2 = controls(root);
    span(c2, "Pennello:");
    const bX = button(c2, "<span class='orange'>■</span> X∖Y", () => setBrush("X"));
    const bS = button(c2, "<span class='violet'>■</span> X∩Y", () => setBrush("S"));
    const bY = button(c2, "<span class='sky'>■</span> Y∖X", () => setBrush("Y"));
    const bW = button(c2, "<b class='red'>●</b> modifica W", () => setBrush("W"));
    button(c2, "tutto Y∖X", () => { for (const v of ids) side[v] = "Y"; render(); });
    const c3 = controls(root);
    button(c3, "🔍 separazione bilanciata di ordine minimo", () => searchSep(), "primary");
    button(c3, "🔍 separatore bilanciato minimo + Oss. 5.13", () => searchSepr(), "primary");
    const h = GL.h("div", {}, root);
    const c4 = controls(root);
    const sW = stat(c4, "|W|"), s23 = stat(c4, "⅔|W|"), sXW = stat(c4, "|(X∖Y)∩W|"), sYW = stat(c4, "|(Y∖X)∩W|"), sO = stat(c4, "ordine |X∩Y|");
    const c5 = controls(root);
    const sSep = stat(c5, "separazione?"), sBal = stat(c5, "separazione bilanciata (⅔)?"), sSepr = stat(c5, "X∩Y separatore bilanciato (½)?");
    const info = infoBox(root);
    function setBrush(b) { brush = b; [bX, bS, bY, bW].forEach((x, i) => x.classList.toggle("active", ["X", "S", "Y", "W"][i] === b)); }
    setBrush("X");
    function load() {
      const p = PRE[key].make();
      G = p.g; ids = Object.keys(G.nodes); adj = GL.adj(ids, G.edges); small = !!p.small;
      W = new Set(p.W); side = {};
      for (const v of ids) side[v] = (p.side && p.side[v]) || "Y";
      info.innerHTML = {
        ex1: "La separazione delle slide: una diagonale di 5 vertici. Ogni lato contiene 9 dei 20 vertici di W (≤ 13⅓). Si può fare con meno di 5?",
        ex2: "Con |W| = 2 ogni lato deve contenere <b>esattamente</b> un vertice di W (⅔·2 &lt; 2). Basta tagliare l'angolo: ordine 2.",
        ex3: "Qui i 4 vertici del separatore sono tutti in W (non contano in nessun lato). X∖Y contiene solo il centro: 1 vertice di W, ma > 0 basta.",
        o510: "Il separatore {1} è bilanciato (componente {2}: 1 ≤ 1). Ma una separazione con |X∩Y| = 1 e due lati non vuoti richiede 3 vertici: <b>impossibile</b>. Premi la ricerca.",
        o511: "La separazione ({1,2},{3}) di ordine 0 è bilanciata (2 ≤ 2). Ma ∅ non è un separatore bilanciato: la componente {1,2} ha 2 > 1,5.",
        o512: "Separazione ([6],{6,…,9}) di ordine 1: lati con 5 e 3 vertici di W, ≤ 6 ✓. L'unico separatore di taglia 1 è {6}, che lascia una componente con 5 > 4,5 vertici di W ✗.",
      }[key];
      render();
    }
    function analyse() {
      const S = ids.filter((v) => side[v] === "S"), X = ids.filter((v) => side[v] === "X"), Y = ids.filter((v) => side[v] === "Y");
      const bad = G.edges.filter(([a, b]) => (side[a] === "X" && side[b] === "Y") || (side[a] === "Y" && side[b] === "X"));
      const xw = X.filter((v) => W.has(v)).length, yw = Y.filter((v) => W.has(v)).length;
      const lim = (2 / 3) * W.size;
      const comps = GL.components(adj, new Set(S));
      const seprOK = comps.every((c) => c.filter((v) => W.has(v)).length <= W.size / 2);
      return { S, X, Y, bad, xw, yw, lim, isSep: bad.length === 0, bal: bad.length === 0 && xw > 0 && yw > 0 && xw <= lim + 1e-9 && yw <= lim + 1e-9, seprOK };
    }
    function render() {
      h.innerHTML = "";
      const svg = GL.svg(h, 400, small ? 340 : 300);
      const R = analyse();
      const badSet = new Set(R.bad.map(([a, b]) => GL.ek(a, b)));
      for (const [a, b] of G.edges) {
        const A = G.nodes[a], B = G.nodes[b];
        GL.el("line", { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: "gl-edge" + (badSet.has(GL.ek(a, b)) ? " bs-bad" : "") }, svg.layers.edge);
      }
      for (const v of ids) {
        const p = G.nodes[v];
        const g = GL.el("g", { class: "bs-v side-" + side[v] + (W.has(v) ? " inW" : ""), transform: `translate(${p.x},${p.y})` }, svg.layers.node);
        GL.el("circle", { r: 17, class: "halo" }, g);
        GL.el("circle", { r: W.has(v) ? 8 : 6, class: "core" }, g);
        if (!small) GL.el("text", { y: -24, text: v, class: "gl-label" }, g);
        g.addEventListener("click", () => {
          if (brush === "W") { W.has(v) ? W.delete(v) : W.add(v); } else side[v] = brush;
          render();
        });
      }
      sW.textContent = W.size; s23.textContent = (Math.round(R.lim * 100) / 100).toString().replace(".", ",");
      sXW.textContent = R.xw; sYW.textContent = R.yw; sO.textContent = R.S.length;
      sSep.innerHTML = R.isSep ? "<span class='ok'>sì ✓</span>" : "<span class='bad'>no ✗</span>";
      sBal.innerHTML = R.bal ? "<span class='ok'>sì ✓</span>" : "<span class='bad'>no ✗</span>";
      sSepr.innerHTML = R.seprOK ? "<span class='ok'>sì ✓</span>" : "<span class='bad'>no ✗</span>";
    }
    /** components of G−S with their W-weights */
    function compsOf(Sset) {
      return GL.components(adj, Sset).map((c) => ({ c, w: c.filter((v) => W.has(v)).length }));
    }
    /** try to split weighted comps into two sides with 0 < w ≤ ⌊⅔|W|⌋; returns boolean array (true = X) or null */
    function split(comps, Sset) {
      const lim = Math.floor((2 * W.size) / 3 + 1e-9);
      const pos = comps.map((c, i) => [c.w, i]).filter(([w]) => w > 0);
      const R = pos.reduce((s, [w]) => s + w, 0);
      // subset-sum with reconstruction
      const reach = new Map([[0, []]]);
      for (const [w, i] of pos) for (const [s, list] of [...reach]) if (!reach.has(s + w)) reach.set(s + w, list.concat(i));
      for (let s = Math.max(1, R - lim); s <= Math.min(lim, R - 1); s++) if (reach.has(s)) {
        const inX = new Set(reach.get(s));
        return comps.map((c, i) => inX.has(i));
      }
      return null;
    }
    function* subsets(arr, k, start = 0, acc = []) {
      if (acc.length === k) { yield acc; return; }
      for (let i = start; i <= arr.length - (k - acc.length); i++) { acc.push(arr[i]); yield* subsets(arr, k, i + 1, acc); acc.pop(); }
    }
    function searchSep() {
      const t0 = performance.now();
      let tried = 0;
      for (let s = 0; s <= Math.min(6, ids.length); s++) {
        for (const S of subsets(ids, s)) {
          tried++;
          const Sset = new Set(S), comps = compsOf(Sset), sp = split(comps, Sset);
          if (!sp) continue;
          for (const v of ids) side[v] = "Y";
          for (const v of S) side[v] = "S";
          comps.forEach((c, i) => { if (sp[i]) c.c.forEach((v) => (side[v] = "X")); });
          render();
          info.innerHTML = `Separazione bilanciata di ordine minimo trovata: ordine <b>${s}</b> (provati ${tried} insiemi ${K("X\\cap Y")} in ${Math.round(performance.now() - t0)} ms). ` +
            (s > 0 ? `Nessun insieme di ${s - 1} vertici funziona. ` : "") + `<span class='muted'>(Forza bruta su ${K("X\\cap Y")} + suddivisione delle componenti in due lati: l'algoritmo del Cor 5.17 invece prova le partizioni di W e usa un flusso.)</span>`;
          return;
        }
      }
      info.innerHTML = `Nessuna separazione bilanciata di ordine ≤ 6 (provati ${tried} insiemi).` + (ids.length < 3 ? " Con meno di 3 vertici non può esistere: servono due lati non vuoti su W." : "");
      if (key === "o510") info.innerHTML = "Nessuna separazione bilanciata esiste in questo grafo: X∖Y e Y∖X devono contenere un vertice di W ciascuno, quindi l'ordine sarebbe 0, ma l'arco 12 li collegherebbe. <b>Oss. 5.10</b> ✓";
    }
    function searchSepr() {
      for (let s = 0; s <= Math.min(6, ids.length); s++) {
        for (const S of subsets(ids, s)) {
          const Sset = new Set(S), comps = compsOf(Sset);
          if (!comps.every((c) => c.w <= W.size / 2)) continue;
          for (const v of ids) side[v] = "Y";
          for (const v of S) side[v] = "S";
          const withW = comps.filter((c) => c.w > 0);
          let msg = `Separatore bilanciato minimo: ${K("S=" + setFmt(S.map((v) => (small ? "(" + v + ")" : v))))}, taglia <b>${s}</b>. `;
          if (withW.length >= 2) {
            // Obs 5.13 procedure
            const third = W.size / 3;
            const big = withW.find((c) => c.w >= third);
            if (big) { big.c.forEach((v) => (side[v] = "X")); msg += `Una componente ha ≥ ⅓|W| (${big.w}): da sola è il lato X (caso 1 dell'Oss. 5.13).`; }
            else {
              let acc = 0, used = 0;
              for (let i = 0; i < withW.length - 1; i++) { if (acc + withW[i].w > (2 * W.size) / 3) break; acc += withW[i].w; used++; withW[i].c.forEach((v) => (side[v] = "X")); }
              msg += `Tutte le componenti hanno &lt; ⅓|W|: riempio X finché resto sotto ⅔ (${used} componenti, peso ${acc}) — caso 2 dell'Oss. 5.13.`;
            }
            msg += " Il risultato è una <b>separazione bilanciata</b> dello stesso ordine.";
          } else msg += `Ma solo ${withW.length} componente tocca W: l'Oss. 5.13 non si applica e la separazione colorata <b>non</b> è bilanciata.`;
          render(); info.innerHTML = msg;
          return;
        }
      }
      info.innerHTML = "Nessun separatore bilanciato di taglia ≤ 6.";
    }
    load();
  };

  /* =====================================================================
     3. tdec — the algorithm TDec of Thm 5.18, step by step
     ===================================================================== */
  /** max-flow min vertex cut between T and U in G[V] − S, vertices of T∪U uncuttable.
      returns { size, Z } with Z the cut (|Z| ≤ budget) or null if > budget. */
  function minVertexCut(V, adj, S, T, U, budget) {
    const Vs = V.filter((v) => !S.has(v));
    const idx = {}; Vs.forEach((v, i) => (idx[v] = i));
    const N = 2 * Vs.length + 2, src = N - 2, snk = N - 1, INF = 1e9;
    const cap = new Map(), nb = Array.from({ length: N }, () => []);
    const key = (a, b) => a * N + b;
    const add = (a, b, c) => { if (!cap.has(key(a, b))) { nb[a].push(b); nb[b].push(a); cap.set(key(a, b), 0); if (!cap.has(key(b, a))) cap.set(key(b, a), 0); } cap.set(key(a, b), cap.get(key(a, b)) + c); };
    Vs.forEach((v, i) => add(2 * i, 2 * i + 1, T.has(v) || U.has(v) ? INF : 1));
    Vs.forEach((v, i) => { for (const w of adj[v]) if (w in idx) add(2 * i + 1, 2 * idx[w], INF); });
    T.forEach((v) => add(src, 2 * idx[v], INF));
    U.forEach((v) => add(2 * idx[v] + 1, snk, INF));
    let flow = 0;
    while (flow <= budget) {
      const prev = new Array(N).fill(-1); prev[src] = src;
      const q = [src];
      while (q.length && prev[snk] < 0) { const a = q.shift(); for (const b of nb[a]) if (prev[b] < 0 && cap.get(key(a, b)) > 0) { prev[b] = a; q.push(b); } }
      if (prev[snk] < 0) break;
      for (let b = snk; b !== src; b = prev[b]) { const a = prev[b]; cap.set(key(a, b), cap.get(key(a, b)) - 1); cap.set(key(b, a), cap.get(key(b, a)) + 1); }
      flow++;
    }
    if (flow > budget) return null;
    const seen = new Array(N).fill(false); seen[src] = true;
    const q = [src];
    while (q.length) { const a = q.shift(); for (const b of nb[a]) if (!seen[b] && cap.get(key(a, b)) > 0) { seen[b] = true; q.push(b); } }
    const Z = [], reachIn = new Set();
    Vs.forEach((v, i) => { if (seen[2 * i]) { reachIn.add(v); if (!seen[2 * i + 1]) Z.push(v); } });
    return { size: flow, Z, reachIn };
  }
  D["tdec"] = function (root) {
    frame(root, "L'algoritmo TDec passo per passo (Thm 5.18)",
      "Ogni passo è una chiamata ricorsiva " + K("\\mathrm{TDec}(G,W,k)") + ". A sinistra il sottografo della chiamata (il resto è sbiadito): " +
      "<b class='orange'>○ W</b> (confine ricevuto), <b class='orange'>◌ W′∖W</b> (aggiunti per arrivare a 3k+1), lati <span class='sky'>■ X₁∖X₂</span>, <span class='magenta'>■ X₂∖X₁</span> e <span class='green'>■ S = X₁∩X₂</span>. " +
      "A destra la decomposizione che si sta costruendo (una bag per chiamata). La separazione è cercata come nel Cor 5.17: si prova ogni partizione (S,T,U) di W′ e si risolve un taglio minimo.");
    function gridG(r, c) {
      const nodes = {}, edges = []; let id = 1; const at = {};
      for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) { at[i + "," + j] = String(id); nodes[id] = { x: 30 + j * (330 / Math.max(1, c - 1)), y: 40 + i * 70 }; id++; }
      for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) { if (j + 1 < c) edges.push([at[i + "," + j], at[i + "," + (j + 1)]]); if (i + 1 < r) edges.push([at[i + "," + j], at[i + 1 + "," + j]]); }
      return { nodes, edges };
    }
    function outerplanar(n) {
      const ids = []; for (let i = 1; i <= n; i++) ids.push(String(i));
      const nodes = GL.circleLayout(ids, 190, 160, 135), edges = ids.map((v, i) => [v, ids[(i + 1) % n]]);
      for (const [a, b] of [[1, 5], [1, 9], [9, 5], [9, 13], [13, 17], [17, 1], [2, 4], [6, 8], [10, 12], [14, 16], [18, 20], [13, 1]]) if (a <= n && b <= n) edges.push([String(a), String(b)]);
      return { nodes, edges };
    }
    function k6tail() {
      const ids = ["1", "2", "3", "4", "5", "6"];
      const nodes = GL.circleLayout(ids, 150, 160, 100); const edges = [];
      for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) edges.push([ids[a], ids[b]]);
      nodes["7"] = { x: 300, y: 160 }; nodes["8"] = { x: 360, y: 160 }; edges.push(["1", "7"]); edges.push(["7", "8"]);
      return { nodes, edges };
    }
    const PRE = {
      grid38: { name: "griglia 3×8 (tw = 3)", make: () => gridG(3, 8), k: 3, tw: 3 },
      outer: { name: "outerplanare su 20 vertici (tw = 2)", make: () => outerplanar(20), k: 2, tw: 2 },
      grid44: { name: "griglia 4×4 (tw = 4)", make: () => gridG(4, 4), k: 2, tw: 4 },
      k6: { name: "K₆ + coda (tw = 5)", make: k6tail, k: 2, tw: 5 },
    };
    let key = "grid38", G, ids, adj, k, calls, step;
    const c1 = controls(root);
    span(c1, "Grafo:");
    select(c1, Object.entries(PRE).map(([kk, p]) => [kk, p.name]), (v) => { key = v; k = PRE[v].k; kSel.value = k; load(); }, key);
    span(c1, "k =");
    const kSel = select(c1, [[2, "2"], [3, "3"]], (v) => { k = +v; load(); }, PRE[key].k);
    const c2 = controls(root);
    button(c2, "⏮", () => { step = 0; render(); });
    button(c2, "◀", () => { step = Math.max(0, step - 1); render(); });
    button(c2, "passo ▶", () => { step = Math.min(calls.length - 1, step + 1); render(); }, "primary");
    button(c2, "⏭ fine", () => { step = calls.length - 1; render(); });
    const stepLbl = span(c2, "");
    const row = GL.h("div", { class: "demo-row" }, root);
    const hL = GL.h("div", { class: "col" }, row), hR = GL.h("div", { class: "col", style: "overflow-x:auto" }, row);
    const c3 = controls(root);
    const sCalls = stat(c3, "chiamate"), sWidth = stat(c3, "width ottenuta"), sBound = stat(c3, "4k+1"), sTw = stat(c3, "tw(G)"), sOK = stat(c3, "TD valida?");
    const info = infoBox(root);

    function load() {
      G = PRE[key].make(); ids = Object.keys(G.nodes); adj = GL.adj(ids, G.edges);
      calls = []; step = 0;
      run(ids.slice(), [], null);
      render();
    }
    function findSep(V, Wp) {
      const Vset = new Set(V);
      const sub = {}; for (const v of V) sub[v] = new Set([...adj[v]].filter((w) => Vset.has(w)));
      // enumerate the admissible partitions (S,T,U) of W', most "promising" first:
      // small S, then |T| ≈ |U| (T gets the first non-S element: (T,U) ~ (U,T))
      const cand = [], lab = new Array(Wp.length);
      (function rec(i, nS, nT, nU) {
        if (i === Wp.length) { if (nT >= 1 && nU >= 1) cand.push({ lab: lab.slice(), score: nS * 100 + Math.abs(nT - nU) }); return; }
        if (nS < k + 1) { lab[i] = 0; rec(i + 1, nS + 1, nT, nU); }
        if (nT < 2 * k) { lab[i] = 1; rec(i + 1, nS, nT + 1, nU); }
        if (nU < 2 * k && nT > 0) { lab[i] = 2; rec(i + 1, nS, nT, nU + 1); }
      })(0, 0, 0, 0);
      cand.sort((a, b) => a.score - b.score);
      let tried = 0;
      for (const c of cand) {
        tried++;
        const S = new Set(), T = new Set(), U = new Set();
        Wp.forEach((v, j) => (c.lab[j] === 0 ? S : c.lab[j] === 1 ? T : U).add(v));
        let touch = false;
        for (const t of T) for (const w of sub[t]) if (U.has(w)) touch = true;
        if (touch) continue;
        const cut = minVertexCut(V, sub, S, T, U, k + 1 - S.size);
        if (!cut) continue;
        const X1 = new Set([...cut.reachIn, ...S]);
        const X2 = new Set(V.filter((v) => !cut.reachIn.has(v) || cut.Z.includes(v)));
        return { sep: { X1, X2, S: new Set([...S, ...cut.Z]), part: { S: [...S], T: [...T], U: [...U] } }, tried, total: cand.length };
      }
      return { sep: null, tried, total: cand.length };
    }
    function run(V, W, parent) {
      const me = { id: calls.length, V, W, parent, children: [] };
      calls.push(me);
      if (parent != null) calls[parent].children.push(me.id);
      const Vset = new Set(V);
      const m = G.edges.filter(([a, b]) => Vset.has(a) && Vset.has(b)).length;
      me.m = m;
      if (m > k * V.length) { me.res = "bot-edges"; return false; }
      if (V.length <= 4 * k + 2) { me.res = "leaf"; me.bag = V.slice(); return true; }
      // W' ⊇ W, |W'| = 3k+1, grown by BFS from W
      const Wp = W.slice(), inW = new Set(W);
      const q = W.length ? W.slice() : [V[0]];
      if (!W.length) { Wp.push(V[0]); inW.add(V[0]); }
      while (Wp.length < 3 * k + 1) {
        let v = q.shift();
        if (v == null) { v = V.find((x) => !inW.has(x)); Wp.push(v); inW.add(v); q.push(v); continue; }
        for (const w of [...adj[v]].sort((a, b) => +a - +b)) if (Vset.has(w) && !inW.has(w) && Wp.length < 3 * k + 1) { Wp.push(w); inW.add(w); q.push(w); }
      }
      me.Wp = Wp;
      const { sep, tried, total } = findSep(V, Wp);
      me.tried = tried; me.total = total;
      if (!sep) { me.res = "bot-nosep"; return false; }
      me.sep = sep; me.res = "split";
      me.bag = [...new Set([...Wp, ...sep.S])];
      for (const X of [sep.X1, sep.X2]) {
        const Vi = V.filter((v) => X.has(v));
        const Wi = [...new Set([...Wp.filter((v) => X.has(v)), ...sep.S])];
        if (!run(Vi, Wi, me.id)) { me.res = "split-bot"; return false; }
      }
      return true;
    }
    const sortIds = (a) => [...a].sort((x, y) => +x - +y);
    function render() {
      const c = calls[step];
      stepLbl.innerHTML = ` chiamata <b>${step + 1}</b> / ${calls.length}`;
      // ---- left: graph
      hL.innerHTML = "";
      const sL = GL.svg(hL, 390, Math.max(...ids.map((v) => G.nodes[v].y)) + 34);
      const H = GL.drawGraph(sL, G, { r: 12 });
      const Vset = new Set(c.V), Wset = new Set(c.W), Wp = new Set(c.Wp || []);
      for (const [a, b] of G.edges) if (!(Vset.has(a) && Vset.has(b))) H.edgeClass(a, b, "dim");
      for (const v of ids) {
        let cls = "";
        if (!Vset.has(v)) cls = "dim";
        else if (c.sep) cls = c.sep.S.has(v) ? "on c-green" : c.sep.X1.has(v) ? "on c-blue" : "on c-magenta";
        if (Vset.has(v) && Wset.has(v)) cls += " td-w";
        else if (Vset.has(v) && Wp.has(v)) cls += " td-wp";
        H.nodeClass(v, cls);
      }
      // ---- right: tree of calls revealed so far
      hR.innerHTML = "";
      const shown = calls.filter((x) => x.id <= step);
      const tids = shown.map((x) => String(x.id));
      const tedges = shown.filter((x) => x.parent != null).map((x) => [String(x.parent), String(x.id)]);
      const labOf = (x) => { const l = x.bag ? sortIds(x.bag).join(",") : x.res.startsWith("bot") ? "⊥" : "…"; return l.length > 34 ? l.slice(0, 32) + "…" : l; };
      const maxW = Math.max(...shown.map((x) => labOf(x).length * 7.2 + 14));
      const nLeaves = shown.filter((x) => !shown.some((y) => y.parent === x.id)).length;
      const svgW = Math.max(390, nLeaves * (maxW + 12));
      const pos = GL.treeLayout(GL.adj(tids, tedges), "0", { x: maxW / 2 + 6, y: 40, w: svgW - maxW - 12, h: Math.max(60, 70 * depthOf(shown)) });
      const sR = GL.svg(hR, svgW, Math.max(140, 90 + 70 * depthOf(shown)));
      GL.el("text", { x: 8, y: 16, class: "gl-label", style: "text-anchor:start;fill:var(--blue);font-weight:600", text: "decomposizione costruita (una bag per chiamata)" }, sR.layers.top);
      for (const [a, b] of tedges) GL.el("line", { x1: pos[a].x, y1: pos[a].y, x2: pos[b].x, y2: pos[b].y, class: "gl-tree-edge" }, sR.layers.edge);
      for (const x of shown) {
        const t = String(x.id);
        const g = GL.drawBag(sR.layers.node, pos[t].x, pos[t].y, labOf(x));
        g.setAttribute("class", "gl-bag" + (x.id === step ? " on c-red" : x.res && x.res.startsWith("bot") ? " c-red" : x.res === "leaf" ? " c-green" : " c-blue"));
        GL.tip(g, () => `chiamata ${x.id + 1}: |G| = ${x.V.length}, |W| = ${x.W.length}<br>${x.bag ? "bag " + K(setFmt(sortIds(x.bag))) + " (" + x.bag.length + " vertici)" : ""}`);
        g.addEventListener("click", () => { step = x.id; render(); });
      }
      // ---- stats & info
      const done = step === calls.length - 1;
      const okAll = calls.every((x) => !x.res.startsWith("bot") && x.res !== "split-bot");
      sCalls.textContent = calls.length;
      sBound.textContent = 4 * k + 1;
      const tw = PRE[key].tw; sTw.textContent = tw;
      if (okAll) {
        const tn = {}, bags = {}, te = [];
        calls.forEach((x) => { tn[x.id] = { x: 0, y: 0 }; bags[x.id] = x.bag; if (x.parent != null) te.push([String(x.parent), String(x.id)]); });
        const chk = GL.checkTD(G, { tree: { nodes: tn, edges: te }, bags });
        sWidth.textContent = chk.width; sOK.innerHTML = chk.ok ? "<span class='ok'>sì ✓</span>" : "<span class='bad'>no ✗</span>";
      } else { sWidth.textContent = "⊥"; sOK.textContent = "—"; }
      let msg = `<b>Chiamata ${c.id + 1}</b>: ${K("|G| = " + c.V.length)}, ${K("\\|G\\| = " + c.m)}, ${K("|W| = " + c.W.length)}${c.W.length ? " " + K("W=" + setFmt(sortIds(c.W))) : ""}. `;
      if (c.res === "bot-edges") msg += `Riga 1: ${K("\\|G\\| = " + c.m + " > k|G| = " + k * c.V.length)} ⇒ <b class='red'>⊥</b>: per il Thm 3.12 un grafo di tree width ≤ ${k} ha al più ${K("k|G|")} archi.`;
      else if (c.res === "leaf") msg += `Riga 2: ${K("|G| \\le 4k+2 = " + (4 * k + 2))} ⇒ decomposizione banale, una sola bag con tutti i ${c.V.length} vertici.`;
      else if (c.res === "bot-nosep") msg += `Riempio ${K("W'")} fino a ${3 * k + 1} vertici. Provate <b>tutte</b> le ${c.total} partizioni ammissibili ${K("(S,T,U)")} di ${K("W'")}: nessuna separazione ${K("W'")}-bilanciata di ordine ≤ ${k + 1} ⇒ <b class='red'>⊥</b>, e per il Lemma 5.14 ${K("\\mathrm{tw}(G) > " + k)}.`;
      else {
        const s = c.sep, a = c.Wp.filter((v) => s.X1.has(v) && !s.X2.has(v)).length, b = c.Wp.filter((v) => s.X2.has(v) && !s.X1.has(v)).length;
        msg += `Riempio ${K("W'")} fino a ${3 * k + 1} vertici. Partizione trovata al tentativo ${c.tried} (su ${c.total} ammissibili, provate prima quelle con S piccolo e T, U equilibrati): ${K("S\\cap W'=" + setFmt(sortIds(s.part.S)) + ",\\ T=" + setFmt(sortIds(s.part.T)) + ",\\ U=" + setFmt(sortIds(s.part.U)))}; il taglio minimo completa ${K("S = X_1\\cap X_2 = " + setFmt(sortIds([...s.S])))} (ordine ${s.S.size} ≤ ${k + 1}). ` +
          `Lati su ${K("W'")}: ${a} e ${b}, entrambi ${K("\\le 2k = " + 2 * k)}. Bag della radice ${K("W'\\cup S")}: ${c.bag.length} ≤ ${4 * k + 2} vertici. ` +
          `Ricorro su ${K("G[X_1]")} (${[...s.X1].filter((v) => new Set(c.V).has(v)).length} vertici) e ${K("G[X_2]")} con confini ${K("(X_i\\cap W')\\cup S")}.`;
        if (c.res === "split-bot") msg += " Una chiamata ricorsiva restituisce ⊥, quindi anche questa.";
      }
      if (done) msg += okAll ? `<br><b>Fine:</b> decomposizione di width ${sWidth.textContent} ≤ 4k+1 = ${4 * k + 1}. ` + (tw > k ? `Nota: qui ${K("\\mathrm{tw}=" + tw + " > k")}, eppure l'algoritmo non ha risposto ⊥. È lecito: ⊥ è garantito solo quando serve, cioè quando la separazione non c'è.` : "")
        : `<br><b>Fine:</b> risposta ⊥ ⇒ ${K("\\mathrm{tw}(G) > " + k)} (infatti tw = ${tw}). Il ciclo esterno proverebbe ${K("k+1")}.`;
      info.innerHTML = msg;
    }
    function depthOf(list) {
      const d = {}; let mx = 0;
      for (const x of list) { d[x.id] = x.parent == null ? 0 : d[x.parent] + 1; mx = Math.max(mx, d[x.id]); }
      return mx;
    }
    k = PRE[key].k;
    load();
  };
})();
