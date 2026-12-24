/* Pagina "Banco ottico libero" */
(function () {
  'use strict';
  Q.widget('banco-libero', host => {
    const N = { vuoto: 'Banco vuoto', bs: 'Un separatore', mz: 'Mach–Zehnder', mzaperto: 'Mach–Zehnder aperto', mzspia: 'Mach–Zehnder con spia', bomba: 'Misura senza interazione', polarizzatori: 'Tre polarizzatori', pbs: 'Lamina e PBS', analizzatore: 'Analizzatore completo', mzpol: 'Interferometro di polarizzazione' };
    const row = UI.row(host); UI.h('label', 'pick', row, 'Montaggio '); const s = UI.h('select', '', row.lastChild); Object.entries(N).forEach(([v, t]) => { const o = UI.h('option', '', s, t); o.value = v; }); s.value = 'mz';
    const box = UI.h('div', '', host), mk = () => { box.textContent = ''; Optics.board(box, { ...Optics.presets[s.value], rows: Math.max(7, Optics.presets[s.value].rows), cols: 11, editable: true, state: true }); }; s.onchange = mk; mk();
  });
  Q.widget('banco-sfide', host => {
    const L = Sfide.ottica, done = new Set(); let k = 0; const tab = UI.seg(UI.row(host), { label: 'Sfida', options: L.map((c, v) => ({ v, t: String(v + 1) })), value: 0, onChange: v => { k = v; mk(); } }), T = UI.h('h4', '', host), D = UI.h('p', '', host), box = UI.h('div', '', host), R = UI.h('p', 'esito', host), row = UI.row(host);
    R.setAttribute('role', 'status'); UI.button(row, 'Un suggerimento', () => { R.innerHTML = Q.mathHTML(L[k].hint); }); UI.button(row, 'Mostra una soluzione', () => { api.set(L[k].sol(L[k].els)); }); UI.button(row, 'Ricomincia', () => mk()); let api;
    const mk = () => { const c = L[k]; box.textContent = ''; T.textContent = c.t; D.innerHTML = Q.mathHTML(c.d); R.textContent = ''; api = Optics.board(box, { cols: c.cols, rows: c.rows, els: c.els, editable: true, palette: c.pal, step: false, onChange: (sim, els) => { const ok = c.ok(sim, els); if (ok && Sfide.intatta(c, els)) { done.add(k); R.innerHTML = '<strong>Riuscita.</strong> ' + Q.mathHTML(c.why); } else R.textContent = ok ? 'I fotoni arrivano dove serve, ma un pezzo della sfida non è più come all’inizio. Rimettilo a posto, oppure premi Ricomincia.' : ''; } }); }; mk();
  });
})();
