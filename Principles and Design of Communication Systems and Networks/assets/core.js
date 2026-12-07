/* ==========================================================================
   core.js — motore condiviso degli appunti interattivi
   - registro capitoli, sidebar, indice, pager
   - rendering KaTeX + formule con legenda interattiva (\sy{chiave}{tex})
   - tooltip unico (simboli, [data-tip])
   - mini libreria di grafici su canvas (NB.Plot)
   - costruttore di widget con controlli (NB.widget)
   - utilità numeriche (dB, Q, erfc, randn, FFT, ...)
   ========================================================================== */
(function () {
  "use strict";
  const NB = (window.NB = window.NB || {});

  /* ------------------------------------------------------------------ */
  /* Registro dei capitoli                                               */
  /* ------------------------------------------------------------------ */
  NB.chapters = [
    { part: "Prima di cominciare", items: [
      { id: "00-kit", n: "00", title: "Kit di sopravvivenza", d: "dB, sinusoidi, spettro, numeri complessi, filtri, rumore: tutto quello che il corso dà per scontato" },
    ]},
    { part: "Parte I: il sistema di comunicazione (Petrova)", items: [
      { id: "01-intro", n: "01", title: "Il quadro generale", d: "Catena di comunicazione, OSI, requisiti delle applicazioni, Shannon, efficienza spettrale" },
      { id: "02-link-budget", n: "02", title: "Capacità del link e link budget", d: "Sensibilità del ricevitore, rumore termico, equazione di Friis, margine, fading" },
      { id: "03-codifica", n: "03", title: "Codifica di canale", d: "BER, GF(2), parità, CRC, distanza di Hamming, codici a blocco, Hamming (7,4)" },
      { id: "04-modulazione", n: "04", title: "Modulazione, trasmissione, ricezione", d: "Inviluppo complesso, PSK/QAM, impulsi di Nyquist, filtro adattato, sincronizzazione" },
      { id: "05-ofdm", n: "05", title: "OFDM", d: "Delay spread, ISI, sottoportanti ortogonali, IDFT/DFT, prefisso ciclico, stima di canale" },
    ]},
    { part: "Parte II: il front-end RF (Heinen)", items: [
      { id: "06-rf-basi", n: "06", title: "Fondamenti RF", d: "Adattamento, mixer e frequenza immagine, rumore e Friis, non linearità, P1dB, IP3, level plan" },
      { id: "07-rf-modulazione", n: "07", title: "Modulazione vista dall'RF", d: "Banda, crest factor, ENB, Eb/N0, PSK, DQPSK, MSK, GMSK, raised cosine, OFDM e PAPR" },
      { id: "08-trasmettitori", n: "08", title: "Architetture di trasmettitore", d: "PLL, fractional-N, sigma-delta, eterodina, omodina, trasmettitore polare" },
      { id: "09-ricevitori", n: "09", title: "Architetture di ricevitore", d: "Supereterodina, immagine, rumore di fase, conversione diretta, offset DC, full duplex" },
    ]},
    { part: "Ripasso", items: [
      { id: "formulario", n: "Σ", title: "Formulario", d: "Tutte le formule da sapere, interattive, in un posto solo" },
    ]},
  ];
  const flat = [];
  NB.chapters.forEach((p) => p.items.forEach((it) => flat.push(it)));

  /* ------------------------------------------------------------------ */
  /* Utilità numeriche                                                   */
  /* ------------------------------------------------------------------ */
  NB.db = (x) => 10 * Math.log10(x);
  NB.undb = (x) => Math.pow(10, x / 10);
  NB.db20 = (x) => 20 * Math.log10(x);
  NB.dbm2w = (p) => Math.pow(10, (p - 30) / 10);
  NB.w2dbm = (w) => 10 * Math.log10(w) + 30;
  NB.clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  NB.lerp = (a, b, t) => a + (b - a) * t;
  NB.sinc = (x) => (Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
  NB.linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  NB.k = 1.380649e-23;
  NB.c0 = 299792458;

  // erfc con approssimazione di Numerical Recipes (errore < 1.2e-7)
  NB.erfc = function (x) {
    const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
    const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  };
  NB.Q = (x) => 0.5 * NB.erfc(x / Math.SQRT2);

  // generatore pseudo-casuale riproducibile + gaussiana
  NB.rng = function (seed) {
    let s = seed >>> 0 || 1;
    const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e9) / 1e9; };
    r.n = () => { let u = 0, v = 0; while (u === 0) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    return r;
  };
  const _r = NB.rng(12345);
  NB.rand = () => Math.random();
  NB.randn = () => { let u = 0, v = 0; while (u === 0) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  // FFT radix-2 in place (re, im: array di lunghezza potenza di 2). inverse=true -> IFFT (senza 1/N)
  NB.fft = function (re, im, inverse) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = ((inverse ? 2 : -2) * Math.PI) / len;
      const wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let j = 0; j < len / 2; j++) {
          const ar = re[i + j], ai = im[i + j];
          const br = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci;
          const bi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr;
          re[i + j] = ar + br; im[i + j] = ai + bi;
          re[i + j + len / 2] = ar - br; im[i + j + len / 2] = ai - bi;
          const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
  };

  // formattazione numeri
  NB.fmt = function (x, d = 3) {
    if (!isFinite(x)) return x > 0 ? "∞" : x < 0 ? "−∞" : "—";
    if (x === 0) return "0";
    const a = Math.abs(x);
    let s;
    if (a >= 1e5 || a < 1e-3) s = x.toExponential(Math.max(0, d - 1)).replace("e", "·10^").replace("+", "");
    else s = Number(x.toPrecision(d)).toString();
    return s.replace("-", "−").replace(".", ",");
  };
  // 10 con esponente in apice unicode: NB.pow10(-3) -> "10⁻³"
  NB.pow10 = (e) => { if (e === 0) return "1"; if (e === 1) return "10"; const sup = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" }; return "10" + String(e).split("").map((c) => sup[c]).join(""); };
  NB.fix = (x, d = 1) => (isFinite(x) ? x.toFixed(d).replace("-", "−").replace(".", ",") : "—");
  // prefissi SI: NB.si(2.4e9,'Hz') -> "2,4 GHz"
  NB.si = function (x, unit = "", d = 3) {
    if (!isFinite(x)) return "—";
    if (x === 0) return "0 " + unit;
    const pre = [["T", 1e12], ["G", 1e9], ["M", 1e6], ["k", 1e3], ["", 1], ["m", 1e-3], ["µ", 1e-6], ["n", 1e-9], ["p", 1e-12], ["f", 1e-15], ["a", 1e-18], ["z", 1e-21]];
    const a = Math.abs(x);
    for (const [p, v] of pre) if (a >= v * 0.9995) return NB.fmt(x / v, d) + " " + p + unit;
    return NB.fmt(x, d) + " " + unit;
  };

  /* ------------------------------------------------------------------ */
  /* Tema                                                                */
  /* ------------------------------------------------------------------ */
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("nb-theme");
  if (savedTheme) root.dataset.theme = savedTheme;
  else if (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches) root.dataset.theme = "dark";
  else root.dataset.theme = "light";
  NB.setTheme = function (t) {
    root.dataset.theme = t;
    localStorage.setItem("nb-theme", t);
    NB._cssCache = null;
    document.dispatchEvent(new CustomEvent("nb-theme"));
  };
  NB.reducedMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // colori da variabili CSS: 'c1'..'c6', 'ink', 'ink2', 'ink3', 'rule', 'grid', 'panel', 'paper', o un colore CSS qualsiasi
  NB.color = function (name) {
    if (!name) return NB.color("ink");
    if (name[0] === "#" || name.startsWith("rgb") || name.startsWith("hsl")) return name;
    if (!NB._cssCache) NB._cssCache = {};
    if (NB._cssCache[name]) return NB._cssCache[name];
    const map = { ink2: "ink-2", ink3: "ink-3", grid2: "grid-strong" };
    const v = getComputedStyle(root).getPropertyValue("--" + (map[name] || name)).trim();
    NB._cssCache[name] = v || name;
    return NB._cssCache[name];
  };
  NB.alpha = function (col, a) {
    const c = NB.color(col);
    if (c[0] === "#") {
      const h = c.length === 4 ? c.slice(1).split("").map((x) => x + x).join("") : c.slice(1, 7);
      const n = parseInt(h, 16);
      return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    }
    return c;
  };

  /* ------------------------------------------------------------------ */
  /* KaTeX                                                               */
  /* ------------------------------------------------------------------ */
  NB.macros = {
    "\\sy": "\\htmlData{k=#1}{#2}",
    "\\snr": "\\mathrm{SNR}",
    "\\dB": "\\,\\mathrm{dB}",
    "\\dBm": "\\,\\mathrm{dBm}",
    "\\Re": "\\operatorname{Re}",
    "\\Im": "\\operatorname{Im}",
    "\\e": "\\mathrm{e}",
    "\\j": "\\mathrm{j}",
  };
  const katexOpts = (display) => ({ displayMode: display, trust: true, strict: false, throwOnError: false, macros: NB.macros });
  NB.tex = function (el, src, display = false) {
    if (!window.katex) { el.textContent = src; return; }
    katex.render(src, el, katexOpts(display));
  };
  NB.renderMath = function (el) {
    if (!window.renderMathInElement) return;
    renderMathInElement(el, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "\\[", right: "\\]", display: true },
        { left: "$", right: "$", display: false },
        { left: "\\(", right: "\\)", display: false },
      ],
      ignoredClasses: ["tex", "no-math"],
      ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code", "option", "canvas"],
      trust: true, strict: false, throwOnError: false, macros: NB.macros,
    });
  };

  /* ------------------------------------------------------------------ */
  /* Tooltip                                                             */
  /* ------------------------------------------------------------------ */
  let tip;
  function ensureTip() {
    if (tip) return tip;
    tip = document.createElement("div");
    tip.id = "nb-tip";
    tip.setAttribute("role", "tooltip");
    document.body.appendChild(tip);
    return tip;
  }
  NB.showTip = function (target, html, renderMath) {
    const t = ensureTip();
    t.innerHTML = html;
    if (renderMath) NB.renderMath(t);
    t.classList.add("on");
    const r = target.getBoundingClientRect();
    const tw = t.offsetWidth, th = t.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2;
    x = NB.clamp(x, 8, window.innerWidth - tw - 8);
    let y = r.top - th - 10;
    if (y < 8) y = r.bottom + 10;
    t.style.left = x + "px";
    t.style.top = y + "px";
  };
  NB.hideTip = function () { if (tip) tip.classList.remove("on"); };

  /* ------------------------------------------------------------------ */
  /* Formule con legenda                                                 */
  /*   <div class="eq" data-name="Capacità di Shannon">                  */
  /*     <div class="tex">\sy{C}{C} = \sy{B}{B}\log_2(1+\sy{s}{\snr})</div>*/
  /*     <ul class="lg"><li data-k="C"><b>$C$</b> capacità ...           */
  /*       <i class="u">bit/s</i></li> ...</ul>                          */
  /*   </div>                                                            */
  /* ------------------------------------------------------------------ */
  function setupEquations() {
    document.querySelectorAll(".eq").forEach((eq) => {
      const texEl = eq.querySelector(":scope > .tex");
      if (!texEl) return;
      // intestazione
      if (eq.dataset.name && !eq.querySelector(".eq-name")) {
        const h = document.createElement("div");
        h.className = "eq-name";
        h.innerHTML = `<span>${eq.dataset.name}</span>` + (eq.dataset.tag ? `<span class="tag">${eq.dataset.tag}</span>` : "");
        eq.insertBefore(h, eq.firstChild);
      }
      const src = texEl.textContent.trim();
      try { katex.render(src, texEl, katexOpts(true)); } catch (e) { texEl.textContent = src; }
    });
  }
  function linkEquations() {
    const pageLegend = document.getElementById("symbols");
    document.querySelectorAll(".eq").forEach((eq) => {
      const lg = eq.querySelector(":scope > .lg");
      const find = (k) => (lg && lg.querySelector(`li[data-k="${CSS.escape(k)}"]`)) || (pageLegend && pageLegend.querySelector(`li[data-k="${CSS.escape(k)}"]`));
      const syms = eq.querySelectorAll(".tex [data-k]");
      const byKey = {};
      syms.forEach((s) => { (byKey[s.dataset.k] = byKey[s.dataset.k] || []).push(s); });
      syms.forEach((s) => {
        const li = find(s.dataset.k);
        if (!li) return;
        s.tabIndex = 0;
        const on = () => {
          (byKey[s.dataset.k] || []).forEach((x) => x.classList.add("hl"));
          li.classList.add("hl");
          NB.showTip(s, li.innerHTML);
        };
        const off = () => {
          (byKey[s.dataset.k] || []).forEach((x) => x.classList.remove("hl"));
          li.classList.remove("hl");
          NB.hideTip();
        };
        s.addEventListener("mouseenter", on);
        s.addEventListener("mouseleave", off);
        s.addEventListener("focus", on);
        s.addEventListener("blur", off);
      });
      if (lg) lg.querySelectorAll("li[data-k]").forEach((li) => {
        const k = li.dataset.k;
        li.addEventListener("mouseenter", () => { (byKey[k] || []).forEach((x) => x.classList.add("hl")); li.classList.add("hl"); });
        li.addEventListener("mouseleave", () => { (byKey[k] || []).forEach((x) => x.classList.remove("hl")); li.classList.remove("hl"); });
      });
    });
  }
  function setupTips() {
    document.addEventListener("mouseover", (e) => {
      const el = e.target.closest && e.target.closest("[data-tip]");
      if (!el) return;
      NB.showTip(el, el.getAttribute("data-tip"), true);
    });
    document.addEventListener("mouseout", (e) => {
      const el = e.target.closest && e.target.closest("[data-tip]");
      if (el && !el.contains(e.relatedTarget)) NB.hideTip();
    });
    document.addEventListener("focusin", (e) => {
      const el = e.target.closest && e.target.closest("[data-tip]");
      if (el) NB.showTip(el, el.getAttribute("data-tip"), true);
    });
    document.addEventListener("focusout", () => NB.hideTip());
    window.addEventListener("scroll", () => NB.hideTip(), { passive: true });
    // tocco su mobile
    document.addEventListener("touchstart", (e) => {
      const el = e.target.closest && e.target.closest("[data-tip], .eq [data-k]");
      if (!el) NB.hideTip();
    }, { passive: true });
  }

  /* ------------------------------------------------------------------ */
  /* Sidebar, indice, pager                                              */
  /* ------------------------------------------------------------------ */
  const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

  function buildChrome() {
    const body = document.body;
    const rootPath = body.dataset.root || ".";
    const cur = body.dataset.chapter || "";
    const href = (id) => (rootPath === "." ? "chapters/" : "") + id + ".html";
    const homeHref = rootPath === "." ? "index.html" : rootPath + "/index.html";

    // layout wrapper
    const main = document.getElementById("content");
    let nav = document.getElementById("sidebar");
    if (!nav) { nav = document.createElement("nav"); nav.id = "sidebar"; }
    if (!body.querySelector(".layout")) {
      const lay = document.createElement("div");
      lay.className = "layout";
      main.parentNode.insertBefore(lay, main);
      lay.appendChild(nav);
      lay.appendChild(main);
    }
    nav.setAttribute("aria-label", "Indice del corso");

    // numerazione h2 e id
    const h2s = Array.from(main.querySelectorAll("h2"));
    h2s.forEach((h, i) => {
      if (!h.id) h.id = slug(h.textContent);
    });
    main.querySelectorAll("h3").forEach((h) => { if (!h.id) h.id = slug(h.textContent); });

    let html = `<a class="brand" href="${homeHref}"><b>Appunti interattivi</b><span>Principles and Design of Communication Systems and Networks</span></a>`;
    html += `<ol><li><a href="${rootPath}/../index.html">Tutti i corsi</a></li><li><a href="${homeHref}#quiz-ripasso">Quiz di ripasso</a></li></ol>`;
    NB.chapters.forEach((p) => {
      html += `<div class="part">${p.part}</div><ol>`;
      p.items.forEach((it) => {
        const isCur = it.id === cur;
        html += `<li><a href="${href(it.id)}"${isCur ? ' aria-current="page"' : ""}><span class="n">${it.n}</span><span>${it.title}</span></a>`;
        if (isCur && h2s.length) {
          html += `<div class="toc">` + h2s.map((h) => `<a href="#${h.id}" data-for="${h.id}">${h.dataset.short || h.textContent.replace(/^\d+(\.\d+)*\s*/, "")}</a>`).join("") + `</div>`;
        }
        html += `</li>`;
      });
      html += `</ol>`;
    });
    html += `<div class="tools"><button class="btn" id="theme-btn" type="button"></button><button class="btn" id="legend-btn" type="button">Legende: visibili</button></div>`;
    nav.innerHTML = html;

    // pulsante menu mobile
    const mt = document.createElement("button");
    mt.id = "menu-toggle"; mt.className = "btn"; mt.type = "button"; mt.textContent = "Indice";
    mt.addEventListener("click", () => body.classList.toggle("menu-open"));
    body.appendChild(mt);
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) body.classList.remove("menu-open"); });

    // tema
    const tb = document.getElementById("theme-btn");
    const lab = () => (tb.textContent = root.dataset.theme === "dark" ? "Tema chiaro" : "Tema scuro");
    lab();
    tb.addEventListener("click", () => { NB.setTheme(root.dataset.theme === "dark" ? "light" : "dark"); lab(); });

    // legende on/off
    const lb = document.getElementById("legend-btn");
    let legendsOn = localStorage.getItem("nb-legends") !== "off";
    const applyLeg = () => {
      document.querySelectorAll(".eq").forEach((e) => e.classList.toggle("nolegend", !legendsOn));
      lb.textContent = legendsOn ? "Legende: visibili" : "Legende: nascoste";
    };
    applyLeg();
    lb.addEventListener("click", () => { legendsOn = !legendsOn; localStorage.setItem("nb-legends", legendsOn ? "on" : "off"); applyLeg(); });

    // evidenzia sezione corrente nell'indice
    const tocLinks = nav.querySelectorAll(".toc a");
    if (tocLinks.length && "IntersectionObserver" in window) {
      const io = new IntersectionObserver((ents) => {
        ents.forEach((en) => {
          if (en.isIntersecting) {
            tocLinks.forEach((a) => a.classList.toggle("on", a.dataset.for === en.target.id));
          }
        });
      }, { rootMargin: "0px 0px -70% 0px" });
      h2s.forEach((h) => io.observe(h));
    }

    // pager
    const idx = flat.findIndex((x) => x.id === cur);
    if (idx >= 0) {
      const pg = document.createElement("nav");
      pg.className = "pager";
      const prev = flat[idx - 1], next = flat[idx + 1];
      pg.innerHTML =
        (prev ? `<a class="prev" href="${href(prev.id)}"><small>Capitolo precedente</small>${prev.n} ${prev.title}</a>` : `<a class="prev" href="${homeHref}"><small>Torna a</small>Mappa del corso</a>`) +
        (next ? `<a class="next" href="${href(next.id)}"><small>Capitolo successivo</small>${next.n} ${next.title}</a>` : "");
      main.appendChild(pg);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Grafici: NB.Plot                                                    */
  /* ------------------------------------------------------------------ */
  function niceStep(range, target) {
    const raw = range / Math.max(1, target);
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  }

  class Plot {
    /**
     * @param {HTMLElement} host contenitore
     * @param {object} o { height, aspect, x:[a,b], y:[a,b], xlog, ylog, equal, margin:{l,r,t,b}, title }
     */
    constructor(host, o = {}) {
      this.o = o;
      this.host = host;
      this.canvas = document.createElement("canvas");
      host.appendChild(this.canvas);
      this.ctx = this.canvas.getContext("2d");
      this.m = Object.assign({ l: 50, r: 16, t: 14, b: 36 }, o.margin || {});
      this.x0 = (o.x || [0, 1])[0]; this.x1 = (o.x || [0, 1])[1];
      this.y0 = (o.y || [0, 1])[0]; this.y1 = (o.y || [0, 1])[1];
      this.xlog = !!o.xlog; this.ylog = !!o.ylog;
      this._draw = null;
      this.resize();
      if ("ResizeObserver" in window) {
        let lastW = 0;
        new ResizeObserver(() => { if (host.clientWidth !== lastW) { lastW = host.clientWidth; this.resize(); this.redraw(); } }).observe(host);
      }
      document.addEventListener("nb-theme", () => this.redraw());
    }
    resize() {
      const w = Math.max(200, this.host.clientWidth || 600);
      const h = this.o.height || (this.o.aspect ? w / this.o.aspect : 260);
      const dpr = window.devicePixelRatio || 1;
      this.W = w; this.H = h;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.canvas.style.height = h + "px";
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    onDraw(fn) { this._draw = fn; this.redraw(); return this; }
    redraw() { if (this._draw) { this.clear(); this._draw(this); } }
    clear() { this.ctx.clearRect(0, 0, this.W, this.H); this._fitEqual(); return this; }
    view(x0, x1, y0, y1) {
      if (x0 !== undefined) { this.x0 = x0; this.x1 = x1; }
      if (y0 !== undefined) { this.y0 = y0; this.y1 = y1; }
      this._base = [this.x0, this.x1, this.y0, this.y1];
      this._fitEqual();
      return this;
    }
    _fitEqual() {
      if (!this.o.equal) return;
      // stessa scala su x e y: allarga l'asse più "stretto", sempre a partire dalla vista richiesta
      if (!this._base) this._base = [this.x0, this.x1, this.y0, this.y1];
      const [bx0, bx1, by0, by1] = this._base;
      const pw = this.W - this.m.l - this.m.r, ph = this.H - this.m.t - this.m.b;
      const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2;
      const sx = (bx1 - bx0) / pw, sy = (by1 - by0) / ph;
      const s = Math.max(sx, sy);
      this.x0 = cx - (s * pw) / 2; this.x1 = cx + (s * pw) / 2;
      this.y0 = cy - (s * ph) / 2; this.y1 = cy + (s * ph) / 2;
    }
    get pw() { return this.W - this.m.l - this.m.r; }
    get ph() { return this.H - this.m.t - this.m.b; }
    X(x) {
      if (this.xlog) return this.m.l + ((Math.log10(x) - Math.log10(this.x0)) / (Math.log10(this.x1) - Math.log10(this.x0))) * this.pw;
      return this.m.l + ((x - this.x0) / (this.x1 - this.x0)) * this.pw;
    }
    Y(y) {
      if (this.ylog) return this.m.t + (1 - (Math.log10(y) - Math.log10(this.y0)) / (Math.log10(this.y1) - Math.log10(this.y0))) * this.ph;
      return this.m.t + (1 - (y - this.y0) / (this.y1 - this.y0)) * this.ph;
    }
    invX(px) {
      const t = (px - this.m.l) / this.pw;
      return this.xlog ? Math.pow(10, Math.log10(this.x0) + t * (Math.log10(this.x1) - Math.log10(this.x0))) : this.x0 + t * (this.x1 - this.x0);
    }
    invY(py) {
      const t = 1 - (py - this.m.t) / this.ph;
      return this.ylog ? Math.pow(10, Math.log10(this.y0) + t * (Math.log10(this.y1) - Math.log10(this.y0))) : this.y0 + t * (this.y1 - this.y0);
    }
    _ticks(a, b, log, n) {
      if (log) {
        const t = [];
        for (let e = Math.ceil(Math.log10(a) - 1e-9); e <= Math.floor(Math.log10(b) + 1e-9); e++) t.push(Math.pow(10, e));
        if (t.length > 9) return t.filter((_, i) => i % Math.ceil(t.length / 8) === 0);
        return t;
      }
      const st = niceStep(b - a, n);
      const t = [];
      for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + st * 1e-9; v += st) t.push(Math.abs(v) < st * 1e-9 ? 0 : v);
      return t;
    }
    /**
     * Griglia e assi.
     * o: { xlabel, ylabel, xticks:[...], yticks:[...], xfmt, yfmt, nx, ny, zero:true (assi per lo 0), frame:true, noGrid }
     */
    axes(o = {}) {
      const c = this.ctx, m = this.m;
      c.save();
      c.font = "11px " + getComputedStyle(root).getPropertyValue("--mono");
      c.lineWidth = 1;
      const xt = o.xticks || this._ticks(this.x0, this.x1, this.xlog, o.nx || Math.max(3, Math.round(this.pw / 80)));
      const yt = o.yticks || this._ticks(this.y0, this.y1, this.ylog, o.ny || Math.max(3, Math.round(this.ph / 45)));
      const xf = o.xfmt || ((v) => (this.xlog ? (o.xpow ? NB.pow10(Math.round(Math.log10(v))) : NB.si(v, "", 2).trim()) : NB.fmt(v, 3)));
      const yf = o.yfmt || ((v) => (this.ylog ? NB.pow10(Math.round(Math.log10(v))) : NB.fmt(v, 3)));
      if (!o.noGrid) {
        c.strokeStyle = NB.color("grid2");
        c.beginPath();
        xt.forEach((v) => { const x = Math.round(this.X(v)) + 0.5; c.moveTo(x, m.t); c.lineTo(x, this.H - m.b); });
        yt.forEach((v) => { const y = Math.round(this.Y(v)) + 0.5; c.moveTo(m.l, y); c.lineTo(this.W - m.r, y); });
        c.stroke();
      }
      // cornice
      c.strokeStyle = NB.color("rule");
      c.strokeRect(m.l + 0.5, m.t + 0.5, this.pw, this.ph);
      // assi per lo zero
      if (o.zero !== false) {
        c.strokeStyle = NB.color("ink3");
        c.beginPath();
        if (!this.ylog && this.y0 < 0 && this.y1 > 0) { const y = Math.round(this.Y(0)) + 0.5; c.moveTo(m.l, y); c.lineTo(this.W - m.r, y); }
        if (!this.xlog && this.x0 < 0 && this.x1 > 0) { const x = Math.round(this.X(0)) + 0.5; c.moveTo(x, m.t); c.lineTo(x, this.H - m.b); }
        c.stroke();
      }
      // etichette tick
      c.fillStyle = NB.color("ink3");
      if (!o.noXLabels) {
        c.textAlign = "center"; c.textBaseline = "top";
        xt.forEach((v) => c.fillText(xf(v), this.X(v), this.H - m.b + 5));
      }
      if (!o.noYLabels) {
        c.textAlign = "right"; c.textBaseline = "middle";
        yt.forEach((v) => c.fillText(yf(v), m.l - 6, this.Y(v)));
      }
      c.font = "12px " + getComputedStyle(root).getPropertyValue("--sans");
      c.fillStyle = NB.color("ink2");
      if (o.xlabel) { c.textAlign = "right"; c.textBaseline = "bottom"; c.fillText(o.xlabel, this.W - m.r, this.H - 2); }
      if (o.ylabel) { c.textAlign = "left"; c.textBaseline = "top"; c.fillText(o.ylabel, m.l + 6, m.t + 4); }
      c.restore();
      return this;
    }
    _style(o) {
      const c = this.ctx;
      c.strokeStyle = NB.color(o.color || "c1");
      c.fillStyle = NB.color(o.fill || o.color || "c1");
      c.lineWidth = o.width || 2;
      c.setLineDash(o.dash || []);
      c.globalAlpha = o.alpha == null ? 1 : o.alpha;
      c.lineJoin = "round"; c.lineCap = "round";
    }
    _clip() {
      const c = this.ctx;
      c.beginPath(); c.rect(this.m.l, this.m.t, this.pw, this.ph); c.clip();
    }
    /** funzione y=f(x) campionata sul pixel */
    fn(f, o = {}) {
      const c = this.ctx; c.save(); this._clip(); this._style(o);
      const n = o.samples || Math.max(200, Math.round(this.pw * 1.5));
      const xa = o.from != null ? o.from : this.x0, xb = o.to != null ? o.to : this.x1;
      c.beginPath();
      let pen = false;
      for (let i = 0; i <= n; i++) {
        const x = this.xlog ? Math.pow(10, Math.log10(xa) + (i / n) * (Math.log10(xb) - Math.log10(xa))) : xa + ((xb - xa) * i) / n;
        const y = f(x);
        if (!isFinite(y) || (this.ylog && y <= 0)) { pen = false; continue; }
        const py = NB.clamp(this.Y(y), -1e4, 1e4);
        if (!pen) { c.moveTo(this.X(x), py); pen = true; } else c.lineTo(this.X(x), py);
      }
      c.stroke();
      if (o.fillTo != null) {
        c.lineTo(this.X(xb), this.Y(o.fillTo)); c.lineTo(this.X(xa), this.Y(o.fillTo)); c.closePath();
        c.globalAlpha = o.fillAlpha || 0.15; c.fill();
      }
      c.restore(); return this;
    }
    /** spezzata da array */
    path(xs, ys, o = {}) {
      const c = this.ctx; c.save(); if (!o.noclip) this._clip(); this._style(o);
      c.beginPath();
      let pen = false;
      for (let i = 0; i < xs.length; i++) {
        const y = ys[i];
        if (y == null || !isFinite(y)) { pen = false; continue; }
        const px = this.X(xs[i]), py = NB.clamp(this.Y(y), -1e4, 1e4);
        if (!pen) { c.moveTo(px, py); pen = true; } else if (o.step) { c.lineTo(px, this.Y(ys[i - 1])); c.lineTo(px, py); } else c.lineTo(px, py);
      }
      if (o.close) c.closePath();
      if (o.fillAlpha) { c.save(); c.globalAlpha = o.fillAlpha; c.fill(); c.restore(); }
      if (!o.noStroke) c.stroke();
      c.restore(); return this;
    }
    /** punti */
    dots(xs, ys, o = {}) {
      const c = this.ctx; c.save(); this._clip(); this._style(o);
      const r = o.r || 3.5;
      for (let i = 0; i < xs.length; i++) {
        c.beginPath(); c.arc(this.X(xs[i]), this.Y(ys[i]), r, 0, 2 * Math.PI);
        if (o.hollow) c.stroke(); else c.fill();
      }
      c.restore(); return this;
    }
    /** stem (righe verticali con pallino), per spettri a righe */
    stem(xs, ys, o = {}) {
      const c = this.ctx; c.save(); this._clip(); this._style(Object.assign({ width: 1.6 }, o));
      const base = o.base != null ? o.base : this.ylog ? this.y0 : 0;
      for (let i = 0; i < xs.length; i++) {
        const x = this.X(xs[i]);
        c.beginPath(); c.moveTo(x, this.Y(base)); c.lineTo(x, this.Y(ys[i])); c.stroke();
        if (!o.noDot) { c.beginPath(); c.arc(x, this.Y(ys[i]), o.r || 3, 0, 2 * Math.PI); c.fill(); }
      }
      c.restore(); return this;
    }
    vline(x, o = {}) { return this.path([x, x], [this.y0, this.y1], Object.assign({ width: 1, color: "ink3", dash: [4, 4] }, o)); }
    hline(y, o = {}) { return this.path([this.x0, this.x1], [y, y], Object.assign({ width: 1, color: "ink3", dash: [4, 4] }, o)); }
    /** banda verticale ombreggiata tra x0 e x1 */
    band(xa, xb, o = {}) {
      const c = this.ctx; c.save(); this._clip();
      c.fillStyle = NB.color(o.color || "c4"); c.globalAlpha = o.alpha || 0.12;
      c.fillRect(this.X(xa), this.m.t, this.X(xb) - this.X(xa), this.ph);
      c.restore(); return this;
    }
    /** banda orizzontale tra y0 e y1 */
    hband(ya, yb, o = {}) {
      const c = this.ctx; c.save(); this._clip();
      c.fillStyle = NB.color(o.color || "c4"); c.globalAlpha = o.alpha || 0.12;
      c.fillRect(this.m.l, this.Y(yb), this.pw, this.Y(ya) - this.Y(yb));
      c.restore(); return this;
    }
    rect(xa, ya, xb, yb, o = {}) {
      const c = this.ctx; c.save(); this._clip(); this._style(Object.assign({ width: 1.2 }, o));
      const x = this.X(xa), y = this.Y(yb), w = this.X(xb) - x, h = this.Y(ya) - y;
      if (o.fillAlpha) { c.globalAlpha = o.fillAlpha; c.fillRect(x, y, w, h); c.globalAlpha = 1; }
      if (!o.noStroke) c.strokeRect(x, y, w, h);
      c.restore(); return this;
    }
    circle(x, y, r, o = {}) {
      const c = this.ctx; c.save(); this._clip(); this._style(Object.assign({ width: 1.2 }, o));
      c.beginPath(); c.ellipse(this.X(x), this.Y(y), Math.abs(this.X(x + r) - this.X(x)), Math.abs(this.Y(y + r) - this.Y(y)), 0, 0, 2 * Math.PI);
      if (o.fillAlpha) { c.globalAlpha = o.fillAlpha; c.fill(); c.globalAlpha = 1; }
      c.stroke(); c.restore(); return this;
    }
    arrow(xa, ya, xb, yb, o = {}) {
      const c = this.ctx; c.save(); this._style(Object.assign({ width: 1.6 }, o));
      const x1 = this.X(xa), y1 = this.Y(ya), x2 = this.X(xb), y2 = this.Y(yb);
      const a = Math.atan2(y2 - y1, x2 - x1), hl = o.head || 9;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.setLineDash([]);
      c.beginPath(); c.moveTo(x2, y2);
      c.lineTo(x2 - hl * Math.cos(a - 0.4), y2 - hl * Math.sin(a - 0.4));
      c.lineTo(x2 - hl * Math.cos(a + 0.4), y2 - hl * Math.sin(a + 0.4));
      c.closePath(); c.fill();
      c.restore(); return this;
    }
    /** testo in coordinate dati. o: {color, align:'left'|'center'|'right', base:'top'|'middle'|'bottom', size, font:'sans'|'mono', dx, dy, bg} */
    text(x, y, s, o = {}) {
      const c = this.ctx; c.save();
      const fam = getComputedStyle(root).getPropertyValue(o.font === "mono" ? "--mono" : "--sans");
      c.font = (o.bold ? "600 " : "") + (o.size || 12) + "px " + fam;
      c.textAlign = o.align || "left"; c.textBaseline = o.base || "middle";
      const px = (o.px ? x : this.X(x)) + (o.dx || 0), py = (o.px ? y : this.Y(y)) + (o.dy || 0);
      if (o.bg) {
        const w = c.measureText(s).width, h = (o.size || 12) + 4;
        let bx = px - (c.textAlign === "center" ? w / 2 : c.textAlign === "right" ? w : 0);
        let by = py - (c.textBaseline === "middle" ? h / 2 : c.textBaseline === "bottom" ? h : 0);
        c.fillStyle = NB.color("panel"); c.globalAlpha = 0.85; c.fillRect(bx - 3, by, w + 6, h); c.globalAlpha = 1;
      }
      c.fillStyle = NB.color(o.color || "ink2");
      c.fillText(s, px, py);
      c.restore(); return this;
    }
    /** gestore mouse in coordinate dati: cb({x,y,px,py,type}) */
    onPointer(cb) {
      const h = (type) => (e) => {
        const r = this.canvas.getBoundingClientRect();
        const t = e.touches ? e.touches[0] : e;
        if (!t) return;
        const px = t.clientX - r.left, py = t.clientY - r.top;
        cb({ x: this.invX(px), y: this.invY(py), px, py, type, e });
      };
      this.canvas.addEventListener("pointerdown", h("down"));
      this.canvas.addEventListener("pointermove", h("move"));
      this.canvas.addEventListener("pointerleave", h("leave"));
      window.addEventListener("pointerup", h("up"));
      return this;
    }
  }
  NB.Plot = Plot;

  /* ------------------------------------------------------------------ */
  /* Widget                                                              */
  /* ------------------------------------------------------------------ */
  /**
   * NB.widget(selector | element, {
   *   controls: [
   *     {key, label, min, max, step, value, unit, fmt:(v)=>string}                 // slider (default)
   *     {key, label, type:'select', options:[[value,label],...], value}
   *     {key, label, type:'check', value:true}
   *     {key, label, type:'text', value:'1011'}
   *     {type:'button', label:'Nuovo rumore', onClick:(W)=>{}}
   *   ],
   *   plots: [{height, x:[..], y:[..], xlog, ylog, equal, title, margin}],  // uno o più canvas
   *   row: true,                // grafici affiancati
   *   legend: [['c1','segnale'], ['c2','rumore']],
   *   html: '<div>...</div>',   // contenuto HTML libero (prima dei controlli)
   *   draw(v, P, W)             // v: valori, P: array di Plot, W: widget
   *   animate: true             // draw(v,P,W,t) a ogni frame se visibile
   *   init(W)                   // chiamato una volta
   * })
   */
  NB.widget = function (target, spec) {
    const fig = typeof target === "string" ? document.querySelector(target) : target;
    if (!fig) { console.warn("widget mancante", target); return null; }
    fig.classList.add("widget");
    const W = { el: fig, v: {}, P: [], state: {}, spec, t: 0 };

    if (spec.legend) {
      const lg = document.createElement("div");
      lg.className = "w-legend";
      lg.innerHTML = spec.legend.map(([c, l]) => `<span><i style="background:${NB.color(c)}"></i>${l}</span>`).join("");
      fig.appendChild(lg);
      document.addEventListener("nb-theme", () => {
        lg.querySelectorAll("i").forEach((i, k) => (i.style.background = NB.color(spec.legend[k][0])));
      });
    }
    if (spec.html) {
      const hb = document.createElement("div");
      hb.className = "w-body";
      hb.innerHTML = spec.html;
      fig.appendChild(hb);
      W.body = hb;
    }
    if (spec.plots && spec.plots.length) {
      const wrap = document.createElement("div");
      wrap.className = "w-plots" + (spec.row ? " row" : "");
      fig.appendChild(wrap);
      spec.plots.forEach((po) => {
        const box = document.createElement("div");
        box.className = "w-plot";
        wrap.appendChild(box);
        const p = new Plot(box, po);
        if (po.title) { const t = document.createElement("div"); t.className = "ptitle"; t.textContent = po.title; box.appendChild(t); }
        W.P.push(p);
      });
    }
    const ctlBox = document.createElement("div");
    ctlBox.className = "w-controls";
    let hasCtl = false;
    const btnRow = document.createElement("div");
    btnRow.className = "w-ctl btns";
    (spec.controls || []).forEach((c) => {
      hasCtl = true;
      const id = (fig.id || "w") + "-" + (c.key || Math.random().toString(36).slice(2, 7));
      if (c.type === "button") {
        const b = document.createElement("button");
        b.className = "btn"; b.type = "button"; b.innerHTML = c.label;
        b.addEventListener("click", () => { c.onClick && c.onClick(W, b); W.update(); });
        btnRow.appendChild(b);
        if (c.key) W["btn_" + c.key] = b;
        return;
      }
      const d = document.createElement("div");
      d.className = "w-ctl" + (c.type === "check" ? " check" : "");
      if (c.type === "select") {
        d.innerHTML = `<label for="${id}">${c.label}</label><output></output><select id="${id}">${c.options.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select>`;
        const s = d.querySelector("select"); s.value = String(c.value != null ? c.value : c.options[0][0]);
        const read = () => { const raw = s.value; W.v[c.key] = isNaN(+raw) || raw === "" ? raw : +raw; };
        read();
        s.addEventListener("change", () => { read(); W.update(); });
        W["ctl_" + c.key] = s;
      } else if (c.type === "check") {
        d.innerHTML = `<input type="checkbox" id="${id}"><label for="${id}">${c.label}</label>`;
        const s = d.querySelector("input"); s.checked = !!c.value; W.v[c.key] = s.checked;
        s.addEventListener("change", () => { W.v[c.key] = s.checked; W.update(); });
        W["ctl_" + c.key] = s;
      } else if (c.type === "text") {
        d.innerHTML = `<label for="${id}">${c.label}</label><output></output><input type="text" id="${id}" spellcheck="false" autocomplete="off">`;
        const s = d.querySelector("input"); s.value = c.value || ""; W.v[c.key] = s.value;
        s.addEventListener("input", () => { W.v[c.key] = s.value; W.update(); });
        W["ctl_" + c.key] = s;
      } else {
        d.innerHTML = `<label for="${id}">${c.label}</label><output></output><input type="range" id="${id}">`;
        const s = d.querySelector("input"), out = d.querySelector("output");
        s.min = c.min; s.max = c.max; s.step = c.step || (c.max - c.min) / 100; s.value = c.value;
        const show = () => { const v = +s.value; W.v[c.key] = v; out.textContent = c.fmt ? c.fmt(v) : NB.fmt(v, 3) + (c.unit ? " " + c.unit : ""); };
        show();
        s.addEventListener("input", () => { show(); W.update(); });
        W["ctl_" + c.key] = s;
        W["set_" + c.key] = (v) => { s.value = v; show(); };
      }
      ctlBox.appendChild(d);
    });
    if (spec.animate) {
      hasCtl = true;
      const b = document.createElement("button");
      b.className = "btn"; b.type = "button";
      W.playing = !NB.reducedMotion && spec.autoplay !== false;
      const lab = () => (b.textContent = W.playing ? "Pausa" : "Avvia animazione");
      lab();
      b.addEventListener("click", () => { W.playing = !W.playing; lab(); if (W.playing) loop(); });
      btnRow.appendChild(b);
    }
    if (btnRow.children.length) ctlBox.appendChild(btnRow);
    if (hasCtl) fig.appendChild(ctlBox);
    const out = document.createElement("div");
    out.className = "w-out";
    fig.appendChild(out);
    W.outEl = out;
    W.out = (html) => { out.innerHTML = html; NB.renderMath(out); };
    W.set = (k, v) => { W.v[k] = v; const el = W["ctl_" + k]; if (el) { if (el.type === "checkbox") el.checked = v; else el.value = v; } if (W["set_" + k]) W["set_" + k](v); };
    W.update = () => {
      if (!spec.draw) return;
      W.P.forEach((p) => { p._draw = () => {}; p.clear(); });
      spec.draw(W.v, W.P, W, W.t);
      // ridisegno automatico su resize/tema
      W.P.forEach((p) => { p._draw = () => { W._redrawAll(); }; });
    };
    let redrawing = false;
    W._redrawAll = () => {
      if (redrawing) return;
      redrawing = true;
      W.P.forEach((p) => p.clear());
      spec.draw(W.v, W.P, W, W.t);
      redrawing = false;
    };
    // render matematica nelle etichette
    NB.renderMath(fig);
    if (spec.init) spec.init(W);
    W.update();

    // animazione
    let visible = false, raf = 0, last = 0;
    function loop(ts) {
      if (!W.playing || !visible) { raf = 0; return; }
      if (ts && last) W.t += Math.min(0.05, (ts - last) / 1000);
      last = ts || 0;
      W._redrawAll();
      raf = requestAnimationFrame(loop);
    }
    if (spec.animate && "IntersectionObserver" in window) {
      new IntersectionObserver((ents) => {
        visible = ents[0].isIntersecting;
        if (visible && W.playing && !raf) { last = 0; raf = requestAnimationFrame(loop); }
      }).observe(fig);
    }
    W.play = () => { W.playing = true; if (!raf) raf = requestAnimationFrame(loop); };
    return W;
  };

  /* ------------------------------------------------------------------ */
  /* Avvio                                                               */
  /* ------------------------------------------------------------------ */
  const readyQ = [];
  NB.ready = (fn) => (NB._booted ? fn() : readyQ.push(fn));
  function boot() {
    if (document.getElementById("content")) buildChrome();
    setupEquations();
    NB.renderMath(document.getElementById("content") || document.body);
    linkEquations();
    setupTips();
    NB._booted = true;
    readyQ.forEach((f) => f());
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
