/* core.js: impalcatura della pagina (indice, tema, ricerca), formule interattive, glossario, domande. */
(function () {
  'use strict';
  const Q = (window.Q = window.Q || {});
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('qic.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('qic.' + k, JSON.stringify(v)); } catch { /* memoria non disponibile */ } } };
  const base = document.documentElement.dataset.base || '';                         // "../" nelle pagine dei capitoli
  Q.base = base; Q.store = store; Q.$ = $; Q.$$ = $$;
  document.documentElement.dataset.theme = store.get('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

  /* ---------- matematica ---------- */
  Q.macros = {
    '\\sy': '\\htmlData{k=#1}{#2}', '\\ketbra': '|#1\\rangle\\!\\langle#2|', '\\op': '\\hat{#1}', '\\Tr': '\\operatorname{Tr}', '\\id': '\\mathbf{1}',
    '\\abs': '\\left|#1\\right|', '\\norm': '\\left\\|#1\\right\\|', '\\avg': '\\langle#1\\rangle', '\\dd': '\\mathrm{d}', '\\e': '\\mathrm{e}', '\\ii': 'i', '\\cost': '\\text{costante}'
  };
  const kopt = display => ({ displayMode: display, macros: { ...Q.macros }, throwOnError: false, strict: 'ignore', trust: x => x.command === '\\htmlData' });
  /* \min e \max a pedice generano MathML che Firefox rifiuta: stesso aspetto, codice valido */
  const clean = tex => tex.replace(/_\{\\(min|max)\}/g, '_{\\mathrm{$1}}');
  Q.tex = (el, tex, display = false) => { katex.render(clean(tex), el, kopt(display)); return el; };
  Q.texStr = (tex, display = false) => katex.renderToString(clean(tex), kopt(display));
  /* la punteggiatura dopo una formula resta sulla stessa riga dell'ultimo pezzo della formula */
  const PUN = /^[.,;:!?)”’»…]+/;
  const stick = (html, pun) => { const t = document.createElement('template'); t.innerHTML = html; const b = t.content.querySelectorAll('.katex-html > .katex-base'); if (!b.length) return html + pun; const s = document.createElement('span'); s.className = 'pun'; s.textContent = pun; b[b.length - 1].append(s); return t.innerHTML; };
  /* testo con $...$ e $$...$$ -> HTML sicuro */
  Q.mathHTML = s => s.split(/(\$\$[\s\S]+?\$\$|\$(?:\\\$|[^$])+?\$)/g).map((p, i, all) => {
    if (i % 2) { const d = p.startsWith('$$'), t = Q.texStr(p.slice(d ? 2 : 1, d ? -2 : -1), d), m = !d && (all[i + 1] || '').match(PUN); return m ? stick(t, m[0]) : t; }
    if (i && !all[i - 1].startsWith('$$')) p = p.replace(PUN, '');
    return p.replace(/\\\$/g, '$').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  }).join('');
  Q.math = function (rootEl) {
    const skip = 'script,style,code,textarea,.katex,.fx-tex', w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT), list = [];
    while (w.nextNode()) { const n = w.currentNode; if (n.data.includes('$') && !n.parentElement.closest(skip)) list.push(n); }
    list.forEach(n => { const t = document.createElement('template'); t.innerHTML = Q.mathHTML(n.data); n.replaceWith(t.content); });
  };

  /* ---------- suggerimento flottante ---------- */
  const tip = document.createElement('div'); tip.id = 'tip'; tip.setAttribute('role', 'tooltip');
  Q.tip = {
    show(html, x, y, below) { tip.innerHTML = html; tip.classList.add('on'); const r = tip.getBoundingClientRect(), m = 10; let ty = y - r.height - 12; if (ty < 62 || below) ty = y + 22;
      tip.style.left = Math.max(m, Math.min(innerWidth - r.width - m, x - r.width / 2)) + 'px'; tip.style.top = Math.min(innerHeight - r.height - m, ty) + 'px'; },
    at(html, el) { const r = el.getBoundingClientRect(); Q.tip.show(html, r.left + r.width / 2, r.top); if (parseFloat(tip.style.top) > r.top) tip.style.top = r.bottom + 10 + 'px'; },
    hide() { tip.classList.remove('on'); }
  };

  /* ---------- formule che si leggono simbolo per simbolo ----------
     <figure class="fx"><div class="fx-tex">\sy{p}{P}=...</div><dl><dt data-k="p">$P$</dt><dd>...</dd></dl><figcaption>...</figcaption></figure> */
  function setupFx(fx) {
    const box = $('.fx-tex', fx), dl = $('dl', fx), src = box.textContent.trim();
    box.dataset.tex = src; box.textContent = ''; Q.tex(box, src, true);
    if (!dl) return;
    const items = $$('dt', dl).map(dt => ({ k: dt.dataset.k, dt, dd: dt.nextElementSibling, els: $$(`[data-k="${CSS.escape(dt.dataset.k || '')}"]`, box) }));
    items.filter(t => !t.els.length).forEach(t => console.warn('[fx] simbolo della legenda assente nella formula:', t.k, src.slice(0, 60)));
    $$('[data-k]', box).forEach(e => { if (!items.some(t => t.k === e.dataset.k)) console.warn('[fx] simbolo senza spiegazione:', e.dataset.k, src.slice(0, 60)); });
    const bar = document.createElement('div'); bar.className = 'fx-bar';
    bar.innerHTML = '<button type="button" class="rd">Leggila un pezzo alla volta</button><button type="button" class="lg" aria-expanded="false">Tutti i simboli</button><span class="fx-now" aria-live="polite" hidden></span>';
    (dl.previousElementSibling === box ? box : dl.previousElementSibling).after(bar);
    const now = $('.fx-now', bar), rd = $('.rd', bar), lg = $('.lg', bar);
    const light = t => { box.classList.toggle('lit', !!t); items.forEach(u => { const on = u === t; u.els.forEach(e => e.classList.toggle('on', on)); u.dt.classList.toggle('on', on); u.dd.classList.toggle('on', on); }); };
    const html = t => `<b>${t.dt.innerHTML}</b>&ensp;${t.dd.innerHTML}`;
    let i = -1;
    const stop = () => { i = -1; light(null); now.hidden = true; rd.textContent = 'Leggila un pezzo alla volta'; };
    rd.onclick = () => { if (++i >= items.length) return stop(); light(items[i]); now.hidden = false; now.innerHTML = html(items[i]); rd.textContent = i === items.length - 1 ? 'Fine' : `Avanti (${i + 1} di ${items.length})`; items[i].els[0]?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
    lg.onclick = () => { const o = fx.classList.toggle('open'); lg.setAttribute('aria-expanded', o); lg.textContent = o ? 'Nascondi i simboli' : 'Tutti i simboli'; };
    items.forEach(t => {
      t.els.forEach(e => {
        const on = ev => { ev.stopPropagation(); if (i >= 0) stop(); light(t); Q.tip.at(html(t), e); }, off = () => { if (i < 0) { light(null); Q.tip.hide(); } };
        e.addEventListener('pointerover', on); e.addEventListener('pointerout', off); e.addEventListener('click', on);
        e.tabIndex = 0; e.addEventListener('focus', on); e.addEventListener('blur', off);
      });
      [t.dt, t.dd].forEach(e => { e.addEventListener('pointerenter', () => { if (i < 0) light(t); }); e.addEventListener('pointerleave', () => { if (i < 0) light(null); }); });
    });
  }

  /* ---------- glossario ---------- */
  Q.glossary = Q.glossary || {};
  Q.gloss = o => Object.assign(Q.glossary, o);
  function setupGloss(el) {
    const g = Q.glossary[el.dataset.g]; if (!g) { console.warn('[glossario] voce mancante:', el.dataset.g); el.classList.remove('gl'); return; }
    const html = `<b>${g.t}</b>${g.en ? ` <i>(${g.en})</i>` : ''}<br>${Q.mathHTML(g.d)}`; el.tabIndex = 0;
    const on = () => Q.tip.at(html, el); ['pointerenter', 'focus', 'click'].forEach(e => el.addEventListener(e, on)); ['pointerleave', 'blur'].forEach(e => el.addEventListener(e, Q.tip.hide));
  }

  /* ---------- domande ---------- */
  function setupQuiz(q) {
    $$('li', q).forEach(li => {
      const why = $('.why', li), b = document.createElement('button'); b.type = 'button';
      [...li.childNodes].filter(n => n !== why).forEach(n => b.append(n)); li.prepend(b);
      b.onclick = () => { li.classList.toggle('sel'); li.classList.add('ok' in li.dataset ? 'ok' : 'ko'); b.setAttribute('aria-expanded', li.classList.contains('sel')); };
    });
  }

  /* ---------- pannelli interattivi ----------
     <div class="bench" data-w="nome" data-altro="..."><h3>Titolo</h3><p>...</p><ol class="try">...</ol></div>
     Q.widget('nome', (host, opts, bench) => { ... })  host = area di lavoro, opts = dataset */
  const reg = {}; Q.widget = (name, fn) => { reg[name] = fn; };
  function mountBench(b) {
    const name = b.dataset.w; if (b._mounted) return; b._mounted = true;
    const host = document.createElement('div'); host.className = 'bench-body'; const t = $(':scope > .try', b); t ? t.before(host) : b.append(host);
    if (!reg[name]) { host.textContent = 'Pannello non disponibile: ' + name; console.error('[bench] widget non registrato:', name); return; }
    try { reg[name](host, b.dataset, b); } catch (e) { host.textContent = 'Il pannello non si è avviato. Ricarica la pagina.'; console.error('[bench]', name, e); }
  }
  Q.mountAll = () => $$('.bench[data-w]').forEach(mountBench);

  /* ---------- navigazione ---------- */
  const flat = () => Q.course.flatMap(p => p.items);
  function shell() {
    const id = document.body.dataset.ch, main = $('main'), done = store.get('done', {});
    const top = document.createElement('header'); top.className = 'top';
    const mk = (k, v) => `<marker id="mk-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.2" markerHeight="5.2" orient="auto-start-reverse"><path d="M0 .6 9.4 5 0 9.4 2.2 5z" style="fill:var(${v});stroke:none"/></marker>`;
    document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${mk('i', '--ink')}${mk('i2', '--ink-2')}${mk('b', '--blue')}${mk('g', '--green')}${mk('r', '--red')}<filter id="sk" x="-5%" y="-5%" width="110%" height="110%" filterUnits="objectBoundingBox"><feTurbulence type="fractalNoise" baseFrequency=".028" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G"/></filter></defs></svg>`);
    top.innerHTML = `<button type="button" class="menu-btn" aria-expanded="false" aria-controls="side">Indice</button><a class="brand" href="${base}index.html">Quantum Information and Computing</a><span class="sp"></span><button type="button" class="find">Cerca <span>negli appunti</span></button><button type="button" class="theme"></button>`;
    const nav = document.createElement('nav'); nav.className = 'side'; nav.id = 'side'; nav.setAttribute('aria-label', 'Capitoli');
    nav.innerHTML = Q.course.map(p => `<h4>${p.part}</h4><ul>${p.items.map(c => `<li><a href="${base}${c.href}" ${c.id === id ? 'aria-current="page"' : ''} class="${done[c.id] ? 'done' : ''}"><span class="n">${/^\d+$/.test(c.id) ? +c.id : ''}</span><span>${c.title}</span></a>${c.id === id ? '<ul class="toc"></ul>' : ''}</li>`).join('')}</ul>`).join('');
    const sh = document.createElement('div'); sh.className = 'shell'; main.before(top, sh); sh.append(nav, main); document.body.append(tip);
    const th = $('.theme', top), lab = () => { th.textContent = document.documentElement.dataset.theme === 'dark' ? 'Tema chiaro' : 'Tema scuro'; }; lab();
    th.onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; store.set('theme', t); lab(); dispatchEvent(new Event('themechange')); };
    const menuButton = $('.menu-btn', top);
    bindSidebar(menuButton, '(max-width: 1080px)');
    const centerCurrentChapter = () => {
      if (nav.hidden) return;
      const chapter = $('[aria-current=page]', nav);
      if (chapter) nav.scrollTop = chapter.offsetTop - (nav.clientHeight - chapter.offsetHeight) / 2;
    };
    menuButton.addEventListener('click', centerCurrentChapter);
    centerCurrentChapter();
    scrollTo(0, 0);
    addEventListener('keydown', e => { if (e.key === 'Escape') Q.tip.hide(); });
    /* indice interno */
    const toc = $('.toc', nav), hs = $$('main h2[id], main section[id] > h2').filter(h => !h.closest('.goals,.bench'));
    if (toc) {
      hs.forEach(h => { const i = h.id || h.closest('section[id]').id, li = document.createElement('li'); li.innerHTML = `<a href="#${i}">${h.innerHTML}</a>`; toc.append(li); h._a = li.firstChild; });
      const spy = new IntersectionObserver(() => { const y = 140; let cur = hs[0]; hs.forEach(h => { if (h.getBoundingClientRect().top < y) cur = h; }); hs.forEach(h => h._a.classList.toggle('on', h === cur)); }, { rootMargin: '-80px 0px -60% 0px', threshold: [0, 1] }); hs.forEach(h => spy.observe(h));
    }
    /* avanti e indietro */
    const all = flat(), k = all.findIndex(c => c.id === id);
    if (k >= 0) {
      const c = all[k];
      if (/^\d+$/.test(id)) { const b = document.createElement('button'); b.className = 'donebtn'; b.type = 'button'; const s = () => { const d = store.get('done', {})[id]; b.setAttribute('aria-pressed', !!d); b.textContent = d ? 'Capitolo studiato' : 'Segna come studiato'; $(`nav.side a[aria-current=page]`)?.classList.toggle('done', !!d); }; b.onclick = () => { const d = store.get('done', {}); d[id] = !d[id]; store.set('done', d); s(); }; s(); main.append(b); }
      const pg = document.createElement('div'); pg.className = 'pager'; const a = all[k - 1], z = all[k + 1];
      pg.innerHTML = (a ? `<a href="${base}${a.href}"><span>Prima</span>${a.title}</a>` : '') + (z ? `<a href="${base}${z.href}"><span>Poi</span>${z.title}</a>` : ''); main.append(pg);
      if (!document.title) document.title = c.title;
    }
    search(top);
  }
  function search(top) {
    const d = document.createElement('dialog'); d.className = 'search'; d.innerHTML = '<input type="search" placeholder="Cerca un argomento, per esempio traccia parziale" aria-label="Cerca negli appunti"><ul></ul>'; document.body.append(d);
    const inp = $('input', d), ul = $('ul', d); let loaded = false;
    const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const go = () => { const ws = norm(inp.value).split(/\s+/).filter(Boolean), idx = Q.searchIndex || []; if (!ws.length) { ul.innerHTML = ''; return; }
      const res = idx.map(e => { const t = norm(e.h), x = norm(e.x), c = norm(e.c); let s = 0; for (const w of ws) { const v = (t.includes(w) ? 10 : 0) + (c.includes(w) ? 3 : 0) + (x.includes(w) ? 1 : 0); if (!v) return null; s += v; } return { e, s }; }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 14);
      ul.innerHTML = res.map(({ e }) => { const x = norm(e.x), p = Math.max(0, x.indexOf(ws[0]) - 40); return `<li><a href="${base}${e.u}">${e.h}<small>${e.c}${e.x ? ': ' + (p ? '…' : '') + e.x.slice(p, p + 130).replace(/</g, '&lt;') + '…' : ''}</small></a></li>`; }).join('') || '<li><small>Nessun risultato. Prova con un termine più breve o con il nome inglese.</small></li>'; };
    inp.oninput = go; ul.addEventListener('click', e => { if (e.target.closest('a')) d.close(); }); d.addEventListener('click', e => { if (e.target === d) d.close(); });
    const open = () => { if (!loaded) { loaded = true; const s = document.createElement('script'); s.src = base + 'js/data/search.js'; s.onload = go; document.head.append(s); } d.showModal(); inp.focus(); inp.select(); };
    $('.find', top).onclick = open; addEventListener('keydown', e => { if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) { e.preventDefault(); open(); } });
  }

  Q.start = function () {
    const main = $('main'); shell(); $$('details.proof > summary', main).forEach(s => { if (s.childNodes.length > 1 || s.textContent.includes('$')) { const w = document.createElement('span'); w.append(...s.childNodes); s.append(w); } }); $$('figure.fig svg[viewBox]', main).forEach(s => s.style.setProperty('--mw', Math.round(+s.getAttribute('viewBox').split(/[ ,]+/)[2] * 0.8) + 'px'));
    $$('.fx', main).forEach(setupFx); Q.math(main); $$('nav.side .toc').forEach(Q.math);
    $$('.gl[data-g]', main).forEach(setupGloss); $$('.quiz', main).forEach(setupQuiz);
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); mountBench(e.target); } }), { rootMargin: '900px 0px' });
    $$('.bench[data-w]', main).forEach(b => io.observe(b));
    const jump = () => { const t = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) { let d = t.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); }
      /* salto immediato, poi riallineo finché i pannelli vicini si montano; se chi legge si muove, smetto */
      const go = () => t.scrollIntoView({ behavior: 'instant' }), pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0; let n = 0, stop = false; const off = () => { stop = true; };
      ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(e => addEventListener(e, off, { once: true, passive: true })); go();
      const iv = setInterval(() => { if (stop || ++n > 14) return clearInterval(iv); if (Math.abs(t.getBoundingClientRect().top - pad) > 4) go(); }, 120); } };
    addEventListener('hashchange', jump); document.fonts?.ready.then(jump); addEventListener('scroll', Q.tip.hide, { passive: true });
    document.documentElement.dataset.ready = '1';
  };
  addEventListener('DOMContentLoaded', Q.start);
})();
