/* ui.js: controlli per i pannelli interattivi. Ogni funzione aggiunge un elemento a `p` e restituisce un piccolo oggetto. */
(function () {
  'use strict';
  const h = (tag, cls, p, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; p && p.append(e); return e; };
  let uid = 0;
  const it = (x, d = 0) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toFixed(d).replace('.', ',').replace('-', '−');
  const UI = {
    h, it,
    row: (p, cls = 'ctl') => h('div', cls, p),
    /* due o più colonne: UI.cols(host, 2) oppure UI.cols(host, 2, 'c21') con la prima più larga */
    cols: (p, n = 2, cls = '') => { const r = h('div', 'cols ' + cls, p); return Array.from({ length: n }, () => h('div', '', r)); },
    math: s => Q.mathHTML(s),
    /* cursore. fmt(v) -> testo; color = colore CSS. Ritorna {value, set(v, silent), el} */
    slider(p, { label, min = 0, max = 1, step = 0.01, value = 0, fmt, unit = '', digits, color, onInput }) {
      const id = 'u' + ++uid, d = digits ?? (step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step) - 1e-9))), f = fmt || (v => it(v, d) + unit);
      const e = h('div', 'sl', p, `<div class="hd"><label for="${id}">${UI.math(label)}</label><output for="${id}"></output></div><input type="range" id="${id}" min="${min}" max="${max}" step="${step}">`);
      const i = e.querySelector('input'), o = e.querySelector('output'); if (color) e.style.setProperty('--sc', color);
      const show = () => { const v = +i.value, t = f(v); o.innerHTML = t.includes('$') ? UI.math(t) : t; i.style.setProperty('--f', ((v - i.min) / (i.max - i.min || 1)) * 100 + '%'); i.setAttribute('aria-valuetext', t.replace(/\$/g, '')); };
      i.value = value; show(); i.addEventListener('input', () => { show(); onInput && onInput(+i.value); });
      return { el: e, input: i, get value() { return +i.value; }, set(v, silent) { i.value = v; show(); if (!silent && onInput) onInput(+i.value); } };
    },
    /* pulsanti alternativi. options: [{v, t}] oppure ['a','b'] */
    seg(p, { label, options, value, onChange }) {
      const f = h('fieldset', 'seg', p); if (label) h('legend', '', f, UI.math(label)); const w = h('div', '', f);
      const os = options.map(o => (typeof o === 'object' ? o : { v: o, t: String(o) })); let cur = value ?? os[0].v;
      const bs = os.map(o => { const b = h('button', '', w, UI.math(o.t)); b.type = 'button'; b.onclick = () => api.set(o.v); return b; });
      const show = () => bs.forEach((b, k) => b.setAttribute('aria-pressed', os[k].v === cur));
      const api = { el: f, get value() { return cur; }, set(v, silent) { cur = v; show(); if (!silent && onChange) onChange(v); } }; show(); return api;
    },
    toggle(p, { label, value = false, onChange }) {
      const l = h('label', 'tog', p, `<input type="checkbox" role="switch"><span>${UI.math(label)}</span>`), i = l.firstChild; i.checked = value; i.onchange = () => onChange && onChange(i.checked);
      return { el: l, get value() { return i.checked; }, set(v, silent) { i.checked = v; if (!silent && onChange) onChange(v); } };
    },
    button(p, label, onClick, primary) { const b = h('button', 'btn' + (primary ? ' go' : ''), p, UI.math(label)); b.type = 'button'; b.onclick = onClick; return b; },
    /* lettura: set('testo con $math$') */
    readout(p, label) { const r = h('div', 'ro', p), k = h('span', 'k', r, UI.math(label)), v = h('span', 'v', r); let last; return { el: r, set(s) { s = String(s); if (s !== last) { last = s; v.innerHTML = UI.math(s); } }, label(s) { k.innerHTML = UI.math(s); } }; },
    text(p, cls = 'msg') { const e = h('p', cls, p); e.setAttribute('aria-live', 'polite'); let last; return { el: e, set(s) { if (s !== last) { last = s; e.innerHTML = UI.math(s); } } }; },
    legend: (p, items) => h('div', 'legend', p, items.map(([c, t]) => `<span><i style="background:${c}"></i>${UI.math(t)}</span>`).join('')),
    /* ciclo di animazione che si ferma quando il pannello non è visibile. fn(dt secondi, t) ; ritorna {start, stop, running} */
    loop(el, fn) {
      let on = false, vis = false, id = 0, last = 0, t = 0;
      const tick = now => { id = 0; if (!on || !vis) return; const dt = Math.max(0, Math.min(0.05, (now - last) / 1000 || 0)); last = now; t += dt; fn(dt, t); id = requestAnimationFrame(tick); };
      const kick = () => { if (on && vis && !id) { last = performance.now(); id = requestAnimationFrame(tick); } };
      new IntersectionObserver(e => { vis = e[e.length - 1].isIntersecting; kick(); }, { rootMargin: '700px 0px' }).observe(el);
      return { start() { on = true; kick(); }, stop() { on = false; }, get running() { return on; } };
    },
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches
  };
  window.UI = UI;
})();
