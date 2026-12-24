/* Pagina "Circuiti liberi" */
(function () {
  'use strict';
  Q.widget('circuiti-libero', host => {
    const s = 180, C = { vuoto: ['Circuito vuoto', { n: 3, ops: [] }], bell: ['Coppia di Bell', { n: 2, ops: [{ g: 'H', q: [0] }, { g: 'X', c: [0], q: [1] }] }], ghz: ['Stato GHZ', { n: 3, ops: [{ g: 'H', q: [0] }, { g: 'X', c: [0], q: [1] }, { g: 'X', c: [1], q: [2] }] }],
      dense: ['Codifica superdensa (messaggio 11)', { n: 2, ops: [{ g: 'H', q: [0] }, { g: 'X', c: [0], q: [1] }, { g: 'X', q: [0] }, { g: 'Z', q: [0] }, { g: 'X', c: [0], q: [1] }, { g: 'H', q: [0] }] }],
      qft3: ['Trasformata di Fourier su 3 qubit', Circuit.presets.qft3], grover: ['Grover su 2 qubit, cerca 11', { n: 2, ops: [{ g: 'H', q: [0] }, { g: 'H', q: [1] }, { g: 'Z', c: [0], q: [1] }, { g: 'H', q: [0] }, { g: 'H', q: [1] }, { g: 'Z', q: [0] }, { g: 'Z', q: [1] }, { g: 'Z', c: [0], q: [1] }, { g: 'H', q: [0] }, { g: 'H', q: [1] }] }],
      tele: ['Teletrasporto senza misure', { n: 3, ops: [{ g: 'Ry', q: [0], v: 60 }, { g: 'H', q: [1] }, { g: 'X', c: [1], q: [2] }, { g: 'X', c: [0], q: [1] }, { g: 'H', q: [0] }, { g: 'X', c: [1], q: [2] }, { g: 'Z', c: [0], q: [2] }] }] };
    const row = UI.row(host); UI.h('label', 'pick', row, 'Circuito '); const sel = UI.h('select', '', row.lastChild); Object.entries(C).forEach(([v, [t]]) => { UI.h('option', '', sel, t).value = v; }); sel.value = 'bell';
    const box = UI.h('div', '', host), mk = () => { box.textContent = ''; Circuit.editor(box, { ...C[sel.value][1], editable: true, maxN: 5 }); }; sel.onchange = mk; mk();
  });
  Q.widget('circuiti-sfide', host => {
    const L = Sfide.circuiti; let k = 0, api; UI.seg(UI.row(host), { label: 'Sfida', options: L.map((c, v) => ({ v, t: String(v + 1) })), value: 0, onChange: v => { k = v; mk(); } }); const T = UI.h('h4', '', host), D = UI.h('p', '', host), box = UI.h('div', '', host), R = UI.h('p', 'esito', host), row = UI.row(host); R.setAttribute('role', 'status');
    UI.button(row, 'Un suggerimento', () => { R.innerHTML = Q.mathHTML(L[k].hint); }); UI.button(row, 'Mostra una soluzione', () => { api.set({ n: L[k].n, ops: L[k].sol }); test(L[k].sol); }); UI.button(row, 'Ricomincia', () => mk());
    const test = ops => { const c = L[k]; if (ops.length && Sfide.verifica(c, ops, Circuit, QM)) R.innerHTML = '<strong>Riuscita.</strong> ' + Q.mathHTML(c.why); else R.textContent = ''; };
    const mk = () => { const c = L[k]; box.textContent = ''; T.textContent = c.t; D.innerHTML = Q.mathHTML(c.d); R.textContent = ''; api = Circuit.editor(box, { n: c.n, ops: [], editable: true, maxN: c.n, palette: c.pal, sample: false, show: ['ket', 'amps'], onChange: (v, cir) => test(cir.ops.filter(o => o.g !== '|')) }); }; mk();
  });
})();
