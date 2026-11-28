/* =========================================================================
   core.js — KaTeX rendering with hoverable symbols, tooltips, legends,
   table of contents, scroll-spy, theme toggle.
   ========================================================================= */
(function () {
  'use strict';

  const MACROS = {
    '\\T': '\\htmlData{tip=#1}{#2}',
    '\\mset': '\\{\\!\\{#1\\}\\!\\}',
    '\\bv': '\\boldsymbol{v}',
    '\\bw': '\\boldsymbol{w}',
    '\\bu': '\\boldsymbol{u}',
    '\\R': '\\mathbb{R}',
    '\\Nat': '\\mathbb{N}'
  };
  const KOPTS = {
    throwOnError: false,
    strict: 'ignore',
    trust: ctx => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
    macros: MACROS
  };

  function renderTeX(tex, el, display) {
    try { katex.render(tex, el, Object.assign({ displayMode: !!display }, KOPTS)); }
    catch (e) { el.textContent = tex; console.warn('KaTeX', e, tex); }
  }
  /* render a string that contains $...$ segments into HTML */
  function texToHTML(str) {
    return String(str).replace(/\$([^$]+)\$/g, (_, t) => {
      try { return katex.renderToString(t, Object.assign({ displayMode: false }, KOPTS)); }
      catch (e) { return t; }
    });
  }
  window.texToHTML = texToHTML;
  window.renderTeX = renderTeX;

  /* ---------------- formulas ---------------- */
  function renderAll(root = document) {
    root.querySelectorAll('.eq:not([data-done])').forEach(el => {
      const tex = el.textContent.trim();
      el.setAttribute('data-done', '1');
      el.innerHTML = '';
      const box = document.createElement('div'); box.className = 'eq-render';
      el.appendChild(box);
      renderTeX(tex, box, true);
      const keys = uniqueKeys(box);
      if (keys.length && !el.hasAttribute('data-nolegend')) {
        const btn = document.createElement('button');
        btn.className = 'eq-legend-btn'; btn.type = 'button';
        btn.innerHTML = '<span>simboli</span><b>' + keys.length + '</b>';
        btn.title = 'Mostra il significato di ogni simbolo';
        const leg = document.createElement('div'); leg.className = 'eq-legend'; leg.hidden = true;
        btn.addEventListener('click', () => {
          if (!leg.dataset.built) {
            leg.innerHTML = keys.map(k => {
              const t = TIPS[k]; if (!t) return '';
              const sym = katex.renderToString(t.s, Object.assign({}, KOPTS));
              return `<div class="leg-row" data-key="${k}"><span class="leg-sym">${sym}</span><span class="leg-txt"><b>${t.t}.</b> ${texToHTML(t.d)}</span></div>`;
            }).join('');
            leg.dataset.built = '1';
            leg.querySelectorAll('.leg-row').forEach(row => {
              row.addEventListener('mouseenter', () => highlightKey(box, row.dataset.key, true));
              row.addEventListener('mouseleave', () => highlightKey(box, row.dataset.key, false));
            });
          }
          leg.hidden = !leg.hidden; btn.classList.toggle('on', !leg.hidden);
        });
        el.appendChild(btn); el.appendChild(leg);
      }
    });
    root.querySelectorAll('.m:not([data-done])').forEach(el => {
      const tex = el.textContent;
      el.setAttribute('data-done', '1');
      renderTeX(tex, el, false);
    });
  }
  window.renderMath = renderAll;

  function uniqueKeys(el) {
    const seen = new Set(), out = [];
    el.querySelectorAll('[data-tip]').forEach(s => {
      const k = s.getAttribute('data-tip');
      if (!seen.has(k)) { seen.add(k); out.push(k); }
      if (!TIPS[k]) console.warn('Missing tip key:', k);
    });
    return out;
  }
  function highlightKey(scope, key, on) {
    scope.querySelectorAll('[data-tip="' + key + '"]').forEach(s => s.classList.toggle('tip-hl', on));
  }

  /* ---------------- tooltip ---------------- */
  let tipEl, pinned = null;
  function ensureTip() {
    if (tipEl) return tipEl;
    tipEl = document.createElement('div'); tipEl.id = 'tip'; tipEl.setAttribute('role', 'tooltip');
    document.body.appendChild(tipEl); return tipEl;
  }
  function showTip(target) {
    const key = target.getAttribute('data-tip'); const t = TIPS[key];
    if (!t) return;
    const el = ensureTip();
    el.innerHTML = `<div class="tip-head"><span class="tip-sym">${katex.renderToString(t.s, KOPTS)}</span><span class="tip-title">${t.t}</span></div><div class="tip-body">${texToHTML(t.d)}</div>`;
    el.classList.add('show');
    const r = target.getBoundingClientRect();
    const W = el.offsetWidth, Hh = el.offsetHeight;
    let x = r.left + r.width / 2 - W / 2; x = Math.max(8, Math.min(x, window.innerWidth - W - 8));
    let y = r.top - Hh - 10; if (y < 8) y = r.bottom + 10;
    el.style.left = x + 'px'; el.style.top = y + 'px';
    const scope = target.closest('.katex') || document;
    document.querySelectorAll('.tip-hl').forEach(s => s.classList.remove('tip-hl'));
    highlightKey(scope, key, true);
    target.classList.add('tip-hl');
  }
  function hideTip() {
    if (tipEl) tipEl.classList.remove('show');
    document.querySelectorAll('.tip-hl').forEach(s => s.classList.remove('tip-hl'));
  }
  document.addEventListener('mouseover', e => {
    if (pinned) return;
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (t) showTip(t); else hideTip();
  });
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (t) { pinned = t; showTip(t); e.stopPropagation(); }
    else if (pinned) { pinned = null; hideTip(); }
  });
  window.addEventListener('scroll', () => { if (!pinned) hideTip(); }, { passive: true });

  /* ---------------- TOC + scrollspy ---------------- */
  function buildTOC() {
    const toc = document.getElementById('toc-list'); if (!toc) return;
    const heads = Array.from(document.querySelectorAll('main h2[id], main h3[id]'));
    toc.innerHTML = heads.map(h => {
      const lvl = h.tagName === 'H2' ? 'l2' : 'l3';
      const num = h.dataset.num ? `<span class="toc-num">${h.dataset.num}</span>` : '';
      return `<a class="${lvl}" href="#${h.id}" data-id="${h.id}">${num}${h.dataset.short || h.textContent}</a>`;
    }).join('');
    const links = new Map(Array.from(toc.querySelectorAll('a')).map(a => [a.dataset.id, a]));
    let current = null, ticking = false;
    function spy() {
      ticking = false;
      let best = heads[0];
      for (const h of heads) { if (h.getBoundingClientRect().top < 140) best = h; else break; }
      if (best && best !== current) {
        current = best;
        toc.querySelectorAll('a.active').forEach(a => a.classList.remove('active'));
        const a = links.get(best.id);
        if (a) {
          a.classList.add('active');
          const tr = toc.parentElement.getBoundingClientRect(), ar = a.getBoundingClientRect();
          if (ar.top < tr.top + 40 || ar.bottom > tr.bottom - 40) toc.parentElement.scrollTop += ar.top - tr.top - tr.height / 3;
        }
      }
    }
    const bar = document.getElementById('progress');
    window.addEventListener('scroll', () => {
      const p = window.scrollY / Math.max(1, document.body.scrollHeight - window.innerHeight);
      if (bar) bar.style.transform = `scaleX(${p})`;
      if (!ticking) { ticking = true; requestAnimationFrame(spy); }
    }, { passive: true });
    spy();
    const tgl = document.getElementById('toc-toggle');
    if (tgl) tgl.addEventListener('click', () => document.body.classList.toggle('toc-open'));
    toc.addEventListener('click', e => { if (e.target.closest('a')) document.body.classList.remove('toc-open'); });
  }

  /* ---------------- theme ---------------- */
  function initTheme() {
    const btn = document.getElementById('theme-toggle'); if (!btn) return;
    let saved = null; try { saved = localStorage.getItem('fog-theme'); } catch (e) { }
    if (saved) document.documentElement.setAttribute('data-theme', saved);
    btn.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') ||
        (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      const nxt = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', nxt);
      try { localStorage.setItem('fog-theme', nxt); } catch (e) { }
      document.dispatchEvent(new CustomEvent('themechange'));
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderAll();
    buildTOC();
    initTheme();
    if (window.initDemos) window.initDemos();
    renderAll();
    if (location.hash) { const t = document.querySelector(location.hash); if (t) setTimeout(() => t.scrollIntoView(), 50); }
  });
})();
