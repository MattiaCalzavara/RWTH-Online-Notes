/* =========================================================================
   notes.js — renders the math (KaTeX), makes every symbol hoverable,
   builds the table of contents, scroll-spy, and mounts the demos.
   ========================================================================= */
(function () {
  /* ------------------------------------------------------------------
     1. KaTeX macros.  \sy{key}{tex} wraps tex in a hoverable span whose
        explanation lives in GLOSSARY[key].  Most course notation has a
        dedicated macro that is already wrapped, so formulas written with
        these macros are interactive automatically.
     ------------------------------------------------------------------ */
  const M = {
    "\\sy": "\\htmlClass{sym sym-#1}{#2}",
    // graphs
    "\\G": "\\sy{G}{G}",
    "\\H": "\\sy{H}{H}",
    "\\T": "\\sy{T}{T}",
    "\\VG": "\\sy{VG}{V(G)}",
    "\\EG": "\\sy{EG}{E(G)}",
    "\\VT": "\\sy{VT}{V(T)}",
    "\\ET": "\\sy{ET}{E(T)}",
    "\\Nb": "\\sy{N}{N}",
    "\\deg": "\\sy{deg}{\\operatorname{deg}}",
    "\\pw": "\\sy{pow}{2^{#1}}",
    "\\binomset": "\\sy{binomset}{\\binom{#1}{#2}}",
    // tree decompositions
    "\\B": "\\sy{beta}{\\beta}",
    "\\Binv": "\\sy{betainv}{\\beta^{-1}}",
    "\\cone": "\\sy{gamma}{\\gamma}",
    "\\sep": "\\sy{sigma}{\\sigma}",
    "\\Tst": "\\sy{Tst}{T_{(#1,#2)}}",
    "\\wd": "\\sy{wd}{\\operatorname{wd}}",
    "\\ad": "\\sy{ad}{\\operatorname{ad}}",
    "\\tw": "\\sy{tw}{\\operatorname{tw}}",
    "\\TD": "\\sy{TD}{(T,\\beta)}",
    "\\LT": "\\sy{leaves}{L(T)}",
    // simplicial
    "\\ssum": "\\mathbin{\\sy{oplus}{\\oplus}}",
    "\\Ssum": "\\sy{bigoplus}{\\bigoplus}",
    "\\fam": "\\sy{fam}{\\mathcal{F}}",
    "\\atoms": "\\sy{atoms}{\\mathcal{A}_G}",
    // elimination orders
    "\\ord": "\\sy{order}{\\le}",
    "\\Gi": "\\sy{Gi}{G^{\\le}_{#1}}",
    "\\Fi": "\\sy{Fi}{F^{\\le}_{#1}}",
    "\\Fill": "\\sy{Fill}{F^{\\le}}",
    "\\Vi": "\\sy{Vi}{V^{\\le}_{#1}}",
    // ch2
    "\\anc": "\\mathrel{\\sy{anc}{\\trianglelefteq_T}}",
    "\\sanc": "\\mathrel{\\sy{sanc}{\\vartriangleleft_T}}",
    "\\low": "\\sy{low}{\\operatorname{low}}",
    "\\FG": "\\sy{FG}{F_G}",
    // ch3
    "\\had": "\\sy{had}{h}",
    "\\Gmn": "\\sy{grid}{G_{#1,#2}}",
    "\\Br": "\\sy{branch}{B_{#1}}",
    // ch4
    "\\CR": "\\sy{CR}{\\mathrm{CR}}",
    "\\cn": "\\sy{cn}{\\operatorname{cn}}",
    "\\mcn": "\\sy{mcn}{\\operatorname{mcn}}",
    "\\bn": "\\sy{bn}{\\operatorname{bn}}",
    "\\comp": "\\sy{comp}{\\operatorname{comp}}",
    "\\Bram": "\\sy{bramble}{\\mathcal{B}}",
    "\\bord": "\\sy{bord}{\\operatorname{ord}}",
    "\\strat": "\\sy{strat}{\\mathcal{S}}",
    "\\arena": "\\sy{arena}{\\mathcal{A}}",
    "\\Nout": "\\sy{nout}{N^{+}}",
    "\\Nin": "\\sy{nin}{N^{-}}",
    "\\Oh": "\\sy{bigO}{O}",
    // ch5
    "\\TWp": "\\sy{TWp}{\\textsf{TW}}",
    "\\gc": "\\sy{gcopies}{\\gamma}",
    "\\Gphi": "\\sy{Gphi}{G_{\\varphi}}",
    "\\Fphi": "\\sy{Fphi}{F(G_{\\varphi})}",
    "\\Bx": "\\sy{BX}{B(#1)}",
    "\\Cx": "\\sy{CX}{C(#1)}",
    "\\ac": "\\sy{ac}{a_{#1}}",
    "\\asg": "\\sy{asg}{\\mathfrak{A}}",
    "\\sord": "\\sy{sord}{\\operatorname{ord}}",
    "\\TDec": "\\sy{TDec}{\\mathrm{TDec}}",
    // ch6
    "\\Dt": "\\sy{Dt}{D_{#1}}",
    "\\Tt": "\\sy{Tt}{T_{#1}}",
    "\\gat": "\\sy{gammat}{\\gamma_{#1}}",
    "\\Gt": "\\sy{Gt}{G_{#1}}",
    "\\wt": "\\sy{zeta}{\\zeta}",
    "\\Vt": "\\sy{Vt}{V_{#1}}",
    "\\Kt": "\\sy{Kt}{K_{#1}}",
    "\\Kst": "\\sy{Kst}{K^{*}_{#1}}",
    "\\Pit": "\\sy{Pit}{\\Pi_{#1}}",
    "\\symb": "\\sy{symb}{\\operatorname{symb}}",
    "\\clau": "\\sy{clau}{\\operatorname{clau}}",
  };

  /* ------------------------------------------------------------------
     2. Glossary: what each symbol means.  h = header (may contain $tex$),
        d = explanation (HTML, may contain $tex$).
     ------------------------------------------------------------------ */
  const GLOSSARY = {
    G: { h: "$G$ — il grafo", d: "Il grafo (finito, semplice, non orientato) che stiamo decomponendo." },
    H: { h: "$H$ — un altro grafo", d: "Di solito un sottografo o un minore di $G$." },
    T: { h: "$T$ — l'albero della decomposizione", d: "Un albero astratto: i suoi <b>nodi</b> (non vertici!) portano le bag. Non è un sottografo di $G$." },
    VG: { h: "$V(G)$ — vertici di $G$", d: "L'insieme dei vertici del grafo. $|G| = |V(G)| = n$." },
    EG: { h: "$E(G)$ — archi di $G$", d: "Gli archi, coppie non ordinate $vw$. $\\|G\\| = |E(G)| = m$." },
    VT: { h: "$V(T)$ — nodi dell'albero", d: "I nodi dell'albero $T$; ad ognuno è associata una bag $\\beta(t)$." },
    ET: { h: "$E(T)$ — archi dell'albero", d: "Ogni arco $st$ dell'albero corrisponde a un <b>separatore</b> $\\sigma(st)=\\beta(s)\\cap\\beta(t)$ di $G$." },
    N: { h: "$N(v)$ — vicinato", d: "I vicini di $v$. Per un insieme $W$: $N(W)=\\bigcup_{w\\in W} N(w)\\setminus W$ (i vicini <i>fuori</i> da $W$)." },
    deg: { h: "$\\deg(v)$ — grado", d: "Numero di vicini: $\\deg(v)=|N(v)|$." },
    pow: { h: "$2^{V}$ — insieme delle parti", d: "Tutti i sottoinsiemi di $V$. Una bag è un elemento di $2^{V(G)}$." },
    binomset: { h: "$\\binom{V}{k}$ — sottoinsiemi di taglia $k$", d: "Tutti i sottoinsiemi di $V$ con esattamente $k$ elementi; $\\binom{V}{\\le k}$ quelli con al più $k$. Gli archi sono elementi di $\\binom{V}{2}$." },
    beta: { h: "$\\beta$ — funzione bag", d: "Assegna ad ogni nodo $t$ dell'albero un insieme di vertici $\\beta(t)\\subseteq V(G)$, la <b>bag</b> in $t$. Pensa: «quali pezzi del grafo vivono in questo nodo»." },
    betainv: { h: "$\\beta^{-1}(v)$ — dove vive $v$", d: "L'insieme dei nodi dell'albero la cui bag contiene $v$. La condizione (T.2) chiede che sia <b>non vuoto e connesso</b> in $T$: ogni vertice occupa un <i>sottoalbero</i>. Per un insieme $X$: nodi la cui bag tocca $X$." },
    gamma: { h: "$\\gamma(s,t)$ — cono", d: "Tutti i vertici che compaiono nelle bag dal lato di $t$ quando tagli l'arco $st$: $\\gamma(s,t)=\\beta(V(T_{(s,t)}))$. Il «cono» guarda da $s$ verso $t$." },
    sigma: { h: "$\\sigma(st)$ — separatore", d: "L'intersezione delle due bag adiacenti: $\\sigma(st)=\\beta(s)\\cap\\beta(t)$. Separa i due coni (Lemma 1.2)." },
    Tst: { h: "$T_{(s,t)}$ — metà dell'albero", d: "La componente connessa di $T - st$ che contiene $t$ (l'indice si legge «da $s$ verso $t$»)." },
    wd: { h: "$\\operatorname{wd}(T,\\beta)$ — width", d: "Taglia della bag più grande <b>meno 1</b>. Il «−1» serve perché gli alberi abbiano width 1." },
    ad: { h: "$\\operatorname{ad}(T,\\beta)$ — adhesion", d: "Taglia del separatore $\\sigma(e)$ più grande: quanto «spesso» è l'incollaggio tra bag vicine." },
    tw: { h: "$\\operatorname{tw}(G)$ — tree width", d: "La minima width su <b>tutte</b> le tree decomposition di $G$. Misura quanto $G$ assomiglia a un albero: 1 per le foreste, $n-1$ per $K_n$." },
    TD: { h: "$(T,\\beta)$ — tree decomposition", d: "Coppia albero + funzione bag che soddisfa (T.1) ogni arco in una bag e (T.2) ogni vertice in un sottoalbero connesso non vuoto." },
    leaves: { h: "$L(T)$ — foglie", d: "I nodi dell'albero di grado ≤ 1." },
    oplus: { h: "$\\oplus$ — somma simpliciale", d: "$G=G_1\\oplus G_2$: $G$ è l'unione di $G_1,G_2$ e la loro intersezione è una <b>cricca</b> (eventualmente vuota). «Incolla due grafi lungo una cricca»." },
    bigoplus: { h: "$\\bigoplus\\mathcal F$ — somma simpliciale di una famiglia", d: "Si incollano i grafi della famiglia uno alla volta, in qualche ordine, sempre lungo cricche." },
    fam: { h: "$\\mathcal F$ — famiglia di sottografi", d: "Una collezione di sottografi di $G$ (i «pezzi»)." },
    atoms: { h: "$\\mathcal A_G$ — atomi simpliciali", d: "I pezzi indecomponibili (senza cricche separatrici) in cui $G$ si scompone in modo <b>unico</b> (Teorema 1.15)." },
    order: { h: "$\\le$ — ordine di eliminazione", d: "Un ordine lineare $v_1<\\dots<v_n$ dei vertici: li eliminiamo in quest'ordine." },
    Gi: { h: "$G^{\\le}_i$ — grafo dopo $i$ eliminazioni", d: "Si ottiene da $G^{\\le}_{i-1}$ cancellando $v_i$ e rendendo una cricca il suo vicinato." },
    Fi: { h: "$F^{\\le}_i$ — fill-in al passo $i$", d: "Gli archi <b>nuovi</b> aggiunti tra vicini di $v_i$ che non erano già adiacenti." },
    Fill: { h: "$F^{\\le}$ — fill-in totale", d: "Unione di tutti gli $F^{\\le}_i$. Se è vuoto, l'ordine è <b>perfetto</b>." },
    Vi: { h: "$V^{\\le}_i$ — vertici rimasti", d: "$\\{v_{i+1},\\dots,v_n\\}$: quelli non ancora eliminati dopo $i$ passi." },
    anc: { h: "$\\trianglelefteq_T$ — antenato (o uguale)", d: "$w\\trianglelefteq_T v$: $w$ sta sul cammino dalla radice a $v$ nell'albero DFS (antenato o uguale). «Più piccolo» = più vicino alla radice." },
    sanc: { h: "$\\vartriangleleft_T$ — antenato stretto", d: "Antenato e diverso." },
    low: { h: "$\\operatorname{low}(v)$", d: "Il punto più alto (più vicino alla radice) raggiungibile dal sottoalbero di $v$ usando <b>un solo</b> backedge. Se low$(w)$ non sale sopra il genitore $v$, allora $v$ è un cutvertex." },
    FG: { h: "$F_G$ — block graph", d: "Grafo bipartito: un nodo $s_v$ per ogni cutvertex, un nodo $t_B$ per ogni blocco, archi «$v\\in B$». È sempre una foresta (Thm 2.7)." },
    had: { h: "$h(G)$ — numero di Hadwiger", d: "Il più grande $n$ tale che $K_n$ è un minore di $G$." },
    grid: { h: "$G_{m,n}$ — griglia", d: "Vertici $[m]\\times[n]$, archi tra celle adiacenti orizzontalmente o verticalmente. Il grafo «più anti-albero» che ci sia: tw$=\\min(m,n)$." },
    branch: { h: "$B_u$ — branch set", d: "Il sottografo connesso di $G$ che viene «contratto» nel vertice $u$ del minore $H$." },
    CR: { h: "$\\mathrm{CR}(G,k)$ — Cops & Robber", d: "Gioco con $k$ poliziotti in elicottero e un ladro velocissimo che vede tutto." },
    cn: { h: "$\\operatorname{cn}(G)$ — cop number", d: "Il minimo $k$ tale che i poliziotti hanno una strategia vincente in $\\mathrm{CR}(G,k)$." },
    mcn: { h: "$\\operatorname{mcn}(G)$ — monotone cop number", d: "Come cn ma con strategie <b>monotone</b>: lo spazio di fuga del ladro non cresce mai. Vale mcn$(G)=$ tw$(G)+1$." },
    bn: { h: "$\\operatorname{bn}(G)$ — bramble number", d: "Il massimo ordine di un bramble in $G$. È l'oggetto <b>duale</b> della tree decomposition: certifica lower bound sul tree width." },
    comp: { h: "$\\operatorname{comp}(X,y)$ — spazio di fuga", d: "La componente connessa di $G\\setminus X$ che contiene il ladro $y$ (vuota se $y\\in X$, cioè se è catturato)." },
    bramble: { h: "$\\mathcal B$ — bramble", d: "Famiglia di insiemi connessi che si <b>toccano</b> a due a due (si intersecano o sono collegati da un arco)." },
    bord: { h: "$\\operatorname{ord}(\\mathcal B)$ — ordine del bramble", d: "La taglia minima di un hitting set: un insieme che interseca ogni elemento del bramble." },
    strat: { h: "$\\mathcal S$ — strategia", d: "Una funzione che dice al giocatore la prossima mossa data la posizione corrente (strategia <i>posizionale</i>)." },
    arena: { h: "$\\mathcal A$ — arena", d: "Grafo diretto le cui posizioni sono divise tra giocatore 0 ($V_0$) e giocatore 1 ($V_1$)." },
    nout: { h: "$N^+(v)$ — out-vicini", d: "Le posizioni raggiungibili con una mossa da $v$." },
    nin: { h: "$N^-(v)$ — in-vicini", d: "Le posizioni da cui si arriva a $v$ con una mossa." },
    bigO: { h: "$O(\\cdot)$", d: "Notazione asintotica: limite superiore a meno di costanti." },
    // generic keys used via \sy{key}{...}
    v: { h: "$v, w, x$ — vertici", d: "Vertici del grafo $G$." },
    t: { h: "$s, t, u$ — nodi", d: "Nodi dell'albero $T$ (le «scatole» che contengono le bag)." },
    e: { h: "$e$ — arco", d: "Un arco del grafo, cioè un insieme di due vertici $\\{v,w\\}$." },
    X: { h: "$X$ — insieme di vertici", d: "Un sottoinsieme di $V(G)$." },
    S: { h: "$S$", d: "Un insieme: di nodi di $T$ (in $\\beta(S)$) oppure un separatore in $G$ (nei teoremi sui separatori)." },
    W: { h: "$W$ — insieme da bilanciare / cricca", d: "Un insieme di vertici: una cricca (Lemma 1.6), oppure l'insieme che un separatore bilanciato deve spezzare in parti ≤ |W|/2." },
    k: { h: "$k$", d: "Un parametro intero: di solito il limite sulla width / numero di poliziotti / connettività." },
    n: { h: "$n = |G|$", d: "Numero di vertici." },
    m: { h: "$m = \\|G\\|$", d: "Numero di archi." },
    C: { h: "$C$ — componente", d: "Una componente connessa (di $G - S$, $G\\setminus X$, ...)." },
    Kn: { h: "$K_n$ — grafo completo", d: "$n$ vertici tutti adiacenti tra loro." },
    half: { h: "$|W|/2$ — metà", d: "Ogni componente può contenere al più metà dei vertici di $W$." },
    ksep: { h: "$k+1$", d: "La taglia di una bag in una decomposizione di width $k$." },
    threek: { h: "$3k+3$", d: "Perdita costante: separatori bilanciati di ordine $k+1$ danno tw ≤ 3k+3 (approssimazione di fattore ~3)." },
    play: { h: "una partita", d: "Successione di posizioni $(X_0,y_0),(X_1,y_1),\\dots$." },
    Xi: { h: "$X_i$ — posizione dei poliziotti", d: "L'insieme di vertici occupati dai poliziotti dopo il round $i$ (al più $k$)." },
    yi: { h: "$y_i$ — posizione del ladro", d: "Il vertice del ladro dopo il round $i$." },
    flight: { h: "$X_{i-1}\\cap X_i$", d: "I poliziotti che <b>restano fermi</b>. Mentre gli altri sono in volo (elicottero), il ladro può correre lungo cammini che evitano solo questi." },
    hit: { h: "hitting set", d: "Un insieme $X$ che interseca ogni elemento del bramble." },
    touch: { h: "si toccano", d: "$B\\cap B'\\neq\\emptyset$ oppure esiste un arco con un estremo in $B$ e uno in $B'$." },
    flap: { h: "$k$-flap", d: "Ciò che una foglia «troppo grande» aggiunge rispetto al vicino: $\\beta(\\ell)\\setminus\\beta(t)$ con $|\\beta(\\ell)|>k$." },
    // ch5
    TWp: { h: "$\\textsf{TW}$ — il problema", d: "Dati $G$ e $k$, decidere se $\\operatorname{tw}(G)\\le k$. È in NP (certificato: una TD small) ed è NP-completo (Arnborg–Corneil–Proskurowski)." },
    gcopies: { h: "$\\gamma$ — numero di copie", d: "Ogni faccia $B(X)$, $C(X)$ ha $\\gamma$ vertici gemelli. Si sceglie $\\gamma\\ge$ numero di vicini in $A$ di una faccia, così sostituire una faccia con i suoi vicini in $A$ non costa mai di più. Con ≤ λ occorrenze per variabile basta $\\gamma=4\\lambda$. <i>(Da non confondere con il cono $\\gamma(s,t)$.)</i>" },
    Gphi: { h: "$G_\\varphi$ — grafo della formula", d: "Cap. 5: il grafo della riduzione (cricche $A$, $B$, $C$ + archi speciali). Cap. 6: il <b>grafo di incidenza</b> (variabili e clausole, arco se la variabile compare nella clausola)." },
    Fphi: { h: "$F(G_\\varphi)$ — archi speciali", d: "Gli archi fuori dalle tre cricche: $a_c$ verso le facce che sceglie, e i $K_{\\gamma,\\gamma}$ tra $B(X)$ e $C(X)$. Visti come insiemi di 2 vertici formano un <b>bramble</b>; i suoi hitting set sono i vertex cover." },
    BX: { h: "$B(X)$ — faccia «vero»", d: "$\\gamma$ copie che rappresentano «la variabile $X$ è vera». Tutto $B=\\bigcup B(X_i)$ è una cricca." },
    CX: { h: "$C(X)$ — faccia «falso»", d: "$\\gamma$ copie che rappresentano «la variabile $X$ è falsa». Tutto $C=\\bigcup C(X_i)$ è una cricca." },
    ac: { h: "$a_c(\\ell_1,\\ell_2,\\ell_3)$ — soluzione locale", d: "Uno dei 7 vertici della clausola $c$: «rendo veri $\\ell_1,\\ell_2,\\ell_3$» (un modo di soddisfare $c$). È adiacente alle facce che sceglie." },
    asg: { h: "$\\mathfrak A$ — assegnamento", d: "Una funzione variabili → $\\{0,1\\}$. Nel Lemma 5.3 determina la faccia vera di ogni variabile e quali vertici di $A$ sono coerenti." },
    sord: { h: "$\\operatorname{ord}(X,Y)$ — ordine della separazione", d: "$|X\\cap Y|$: quanti vertici stanno su entrambi i lati." },
    TDec: { h: "$\\mathrm{TDec}(G,W,k)$", d: "L'algoritmo ricorsivo del Thm 5.18: restituisce una TD di width ≤ 4k+1 con $W$ in una bag, oppure ⊥ (e allora tw > k)." },
    // ch6
    Dt: { h: "$D_t$ — tabella di programmazione dinamica", d: "Una riga per ogni «aspetto» possibile della soluzione sull'interfaccia $\\beta(t)$; il valore riassume il miglior completamento dentro $G_t$." },
    Tt: { h: "$T_t$ — sottoalbero", d: "Il sottoalbero della nice TD radicato in $t$." },
    gammat: { h: "$\\gamma_t$ — vertici già visti", d: "Tutti i vertici nelle bag del sottoalbero di $t$ (il cono $\\gamma(s,t)$ verso $t$). Quelli fuori da $\\beta(t)$ sono già stati dimenticati." },
    Gt: { h: "$G_t=G[\\gamma_t]$", d: "La parte di grafo già elaborata sotto $t$. Il resto la vede solo attraverso $\\beta(t)$." },
    zeta: { h: "$\\zeta$ — pesi", d: "Pesi sui vertici: $\\zeta(Z)=\\sum_{v\\in Z}\\zeta(v)$." },
    Vt: { h: "$V_t$ — variabili viste", d: "$\\gamma_t\\cap\\operatorname{symb}(\\varphi)$: le variabili nel sottoalbero di $t$." },
    Kt: { h: "$K_t$ — clausole viste", d: "$\\gamma_t\\cap\\operatorname{clau}(\\varphi)$." },
    Kst: { h: "$K^*_t$ — clausole chiuse", d: "Clausole viste di cui conosciamo già <b>tutte</b> le variabili: devono essere già soddisfatte." },
    Pit: { h: "$\\Pi_t$ — pattern", d: "Tutte le funzioni $\\pi:\\beta(t)\\to\\{0,1\\}$: valore delle variabili nella bag, e per le clausole nella bag il bit «già soddisfatta da $V_t$»." },
    symb: { h: "$\\operatorname{symb}$ — variabili", d: "Le variabili (simboli) di una formula o di una clausola." },
    clau: { h: "$\\operatorname{clau}$ — clausole", d: "Le clausole di una formula CNF." },
  };

  /* ------------------------------------------------------------------ */
  function texToHTML(s) {
    // render $...$ fragments inside glossary strings
    return s.replace(/\$([^$]+)\$/g, (_, tex) => {
      try { return katex.renderToString(tex, { throwOnError: false }); } catch (e) { return tex; }
    });
  }
  const glossCache = {};
  function glossHTML(key) {
    if (glossCache[key]) return glossCache[key];
    const g = GLOSSARY[key];
    if (!g) return null;
    return (glossCache[key] = `<div class="t-head">${texToHTML(g.h)}</div>${texToHTML(g.d)}`);
  }

  function renderMath() {
    if (!window.renderMathInElement) return;
    renderMathInElement(document.querySelector("main") || document.body, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "\\[", right: "\\]", display: true },
        { left: "$", right: "$", display: false },
      ],
      macros: M,
      trust: (ctx) => ctx.command === "\\htmlClass",
      strict: "ignore",
      throwOnError: false,
      ignoredClasses: ["demo", "no-math"],
    });
  }

  function wireSymbols() {
    const root = document.querySelector("main") || document.body;
    let lit = [];
    const clear = () => { lit.forEach((e) => e.classList.remove("sym-on")); lit = []; };
    root.addEventListener("mouseover", (e) => {
      const s = e.target.closest && e.target.closest(".sym");
      if (!s) return;
      const key = [...s.classList].find((c) => c.startsWith("sym-") && c !== "sym-on");
      if (!key) return;
      const k = key.slice(4);
      clear();
      // highlight every occurrence of the same symbol in this formula
      const scope = s.closest(".katex-display") || s.closest(".katex") || s;
      scope.querySelectorAll(".sym-" + CSS.escape(k)).forEach((x) => { x.classList.add("sym-on"); lit.push(x); });
    });
    root.addEventListener("mousemove", (e) => {
      const s = e.target.closest && e.target.closest(".sym");
      if (!s) return;
      const key = [...s.classList].find((c) => c.startsWith("sym-") && c !== "sym-on");
      const html = key && glossHTML(key.slice(4));
      if (html) GL.showTip(html, e.clientX, e.clientY);
    });
    root.addEventListener("mouseout", (e) => {
      const s = e.target.closest && e.target.closest(".sym");
      if (s && !(e.relatedTarget && s.contains(e.relatedTarget))) { clear(); GL.hideTip(); }
    });
  }

  /* ------------------------------------------------------------------
     3. Table of contents + scroll spy + progress bar
     ------------------------------------------------------------------ */
  function buildTOC() {
    const toc = document.getElementById("toc");
    if (!toc) return;
    const heads = document.querySelectorAll("main .chapter-title[id], main h2.section[id]");
    let curChap = null;
    heads.forEach((h) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = "#" + h.id;
      a.textContent = h.dataset.toc || h.textContent.trim();
      li.appendChild(a);
      if (h.classList.contains("chapter-title")) { li.className = "chap"; toc.appendChild(li); curChap = li; }
      else { li.className = "sub"; toc.appendChild(li); }
    });
    const links = [...toc.querySelectorAll("a")];
    const byId = Object.fromEntries(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const headArr = [...heads];
    let current = null, ticking = false;
    const spy = () => {
      ticking = false;
      // the active section is the last heading whose top is above 30% of the viewport
      const line = window.innerHeight * 0.3;
      let h = null;
      for (const x of headArr) { if (x.getBoundingClientRect().top <= line) h = x; else break; }
      const a = h ? byId[h.id] : null;
      if (a === current) return;
      links.forEach((l) => l.classList.remove("active"));
      current = a;
      if (!a) return;
      a.classList.add("active");
      // keep the active link visible inside the sidebar without scrolling the page
      const sb = document.querySelector(".sidebar");
      if (sb) {
        const top = a.getBoundingClientRect().top - sb.getBoundingClientRect().top + sb.scrollTop;
        if (top < sb.scrollTop + 40 || top > sb.scrollTop + sb.clientHeight - 60) sb.scrollTop = top - sb.clientHeight / 3;
      }
    };
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
    spy();
    toc.addEventListener("click", (e) => { if (e.target.tagName === "A") document.querySelector(".sidebar").classList.remove("open"); });
  }
  function progress() {
    const bar = document.querySelector(".progress-bar");
    if (!bar) return;
    const upd = () => {
      const h = document.documentElement;
      bar.style.width = (100 * h.scrollTop) / Math.max(1, h.scrollHeight - h.clientHeight) + "%";
    };
    window.addEventListener("scroll", upd, { passive: true }); upd();
  }

  /* boxes with an id get a link to the theorem map */
  const MAP_IDS = new Set(("def-1.1 lemma-1.2 cor-1.3 def-width lemma-1.4 lemma-1.5 lemma-1.6 def-1.7 lemma-1.8 def-1.9 def-1.10 lemma-1.11 def-1.12 thm-1.13 def-1.14 thm-1.15 def-1.16 lemma-1.17 thm-1.18 def-1.19 def-1.20 lemma-1.21 thm-1.22 def-kconn def-2.1 def-2.2 lemma-2.3 lemma-2.4 cor-2.5 def-2.6 thm-2.7 thm-2.8 lemma-2.9 thm-2.10 def-2.11 def-low lemma-2.12 lemma-2.13 cor-2.14 alg-colouring lemma-2.15 def-3.1 obs-3.2 def-minor lemma-3.3 lemma-3.4 lemma-3.5 def-hadwiger thm-tw1 thm-tw2 def-sp lemma-3.6 lemma-3.7 lemma-3.8 def-grid def-3.9 def-kmax lemma-3.10 lemma-3.11 cor-partial-ktree thm-3.12 lemma-3.13 thm-excluded-grid thm-graph-minor def-3.14 thm-3.15 thm-3.16 def-4.1 def-4.2 def-4.3 lemma-4.4 def-4.5 obs-4.6 obs-4.7 thm-4.8 def-4.9 thm-4.10 thm-4.11 def-arena obs-4.12 lemma-4.13 thm-4.14 cor-4.15 thm-4.16 def-4.17 ex-grid-bramble lemma-4.18 def-4.19 def-4.20 obs-4.21 ex-4.22 lemma-4.23 lemma-4.24 thm-menger obs-5.1 thm-5.2 def-gphi lemma-5.3 lemma-5.4 obs-5.5 thm-5.6 thm-acp thm-5.7 def-5.8 def-5.9 obs-5.10 obs-5.13 lemma-5.14 lemma-5.15 cor-5.16 cor-5.17 thm-5.18 def-6.1 lemma-6.2 cor-6.3 def-dp-scheme def-6.4 def-dp-is lemma-6.7 thm-6.8 def-incidence ex-6.9 lemma-6.10 def-6.11 def-6.14 thm-6.17 def-6.18 thm-6.24 def-6.30 lemma-6.38 thm-6.33 thm-6.41 thm-6.43").split(" "));
  function mapLinks() {
    document.querySelectorAll("main .box[id]").forEach((b) => {
      const lab = b.querySelector(".label");
      if (!lab || !MAP_IDS.has(b.id)) return;
      const a = document.createElement("a");
      a.className = "ref"; a.href = "theorems.html#" + b.id; a.title = "Apri nella mappa dei teoremi";
      a.textContent = "↗ mappa";
      a.style.textDecoration = "none";
      lab.appendChild(a);
    });
  }

  /* open a <details> proof if the URL targets something inside it */
  function openTarget() {
    const id = location.hash.slice(1);
    if (!id) return;
    const el = document.getElementById(id);
    if (el) { const d = el.closest("details"); if (d) d.open = true; }
  }

  function mountDemos() {
    const D = window.DEMOS || {};
    document.querySelectorAll(".demo[data-demo]").forEach((root) => {
      const f = D[root.dataset.demo];
      if (!f) { root.innerHTML = `<div class="demo-help">Demo «${root.dataset.demo}» non disponibile.</div>`; return; }
      try { f(root); } catch (err) {
        console.error("demo " + root.dataset.demo, err);
        root.insertAdjacentHTML("beforeend", `<div class="bad">Errore nella demo: ${err.message}</div>`);
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderMath();
    wireSymbols();
    buildTOC();
    progress();
    mapLinks();
    mountDemos();
    openTarget();
    const btn = document.querySelector(".menu-btn");
    if (btn) btn.addEventListener("click", () => document.querySelector(".sidebar").classList.toggle("open"));
  });
  window.NOTES = { GLOSSARY, MACROS: M };
})();
