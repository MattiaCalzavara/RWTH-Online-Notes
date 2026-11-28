/* =========================================================================
   demo_pairs.js — 2-WL vs folklore 2-WL, step by step, with named colours.
   Click a cell (u,v): the table lists every replacement w, the two
   neighbouring pairs (w,v) and (u,w), their colours, and how they are
   collected (two separate multisets vs one multiset of pairs).
   ========================================================================= */
(function () {
  'use strict';
  const D = window.Draw, GR = window.Graphs, PW = window.PairWL, U = window.U;

  const MEANING = {
    'D,D': 'w = u = v', 'E,E': '<b>w è vicino comune</b> di u e v', 'N,N': 'w lontano da entrambi',
    'D,E': 'w = v (e v ~ u)', 'E,D': 'w = u (e u ~ v)', 'D,N': 'w = v (v ≁ u)', 'N,D': 'w = u (u ≁ v)',
    'E,N': 'w ~ v ma w ≁ u', 'N,E': 'w ~ u ma w ≁ v'
  };

  function demoPairs(root) {
    const sets = {
      c6: { gs: ['C6', 'twoC3'], name: 'C6 vs 2C3 (triangoli?)' },
      p3: { gs: ['P3'], name: 'solo P3 (esempio del testo)' },
      p4: { gs: ['P4', 'star'], name: 'P4 vs stella K1,3' },
      k33: { gs: ['K33', 'prism'], name: 'K3,3 vs Prisma' }
    };
    const make = k => {
      if (k === 'P3') { const g = GR.path(3); g.names = ['a', 'b', 'c']; return g; }
      if (k === 'P4') { const g = GR.path(4); g.names = ['a', 'b', 'c', 'd']; g.title = 'P4'; return g; }
      if (k === 'star') return GR.mk(4, [[0, 1], [0, 2], [0, 3]], { names: ['a', 'b', 'c', 'd'], pos: [[0.5, 0.5], [0.5, 0.08], [0.12, 0.88], [0.88, 0.88]], title: 'K1,3' });
      const g = GR.PRESETS[k]();
      if (k === 'twoC3') g.names = ['a', 'b', 'c', 'd', 'e', 'f'];
      return g;
    };
    let key = 'c6', variant = 'kwl', t = 0, graphs, res, sel = { gi: 0, i: 0, j: 1 }, hw = null;
    root.classList.add('pairs-demo');
    root.innerHTML = `<div class="demo-head"><b>2-WL e folklore 2-WL passo per passo</b><span class="hint">clicca una cella (u,v) di una matrice · passa sopra le righe della tabella</span></div>
      <div class="ctrl btnrow"></div><div class="pd-verdict"></div>
      <div class="demo-grid two pd-main"></div>
      <div class="pd-detail"></div>
      <h5 class="pd-dict-h"></h5><div class="pd-dict"></div>`;
    const ctrl = root.querySelector('.ctrl');
    ctrl.appendChild(U.select(Object.entries(sets).map(([k, v]) => [k, v.name]), key, v => { key = v; sel = { gi: 0, i: 0, j: 1 }; load(); }));
    const bk = U.btn('2-WL ordinario', () => { variant = 'kwl'; bk.classList.add('on'); bf.classList.remove('on'); run(); }, 'on');
    const bf = U.btn('folklore 2-WL', () => { variant = 'fwl'; bf.classList.add('on'); bk.classList.remove('on'); run(); });
    ctrl.appendChild(bk); ctrl.appendChild(bf);
    ctrl.appendChild(U.btn('◀', () => { t = Math.max(0, t - 1); show(); }, 'icon'));
    const rl = U.h('<span class="round-lab">round 0</span>'); ctrl.appendChild(rl);
    ctrl.appendChild(U.btn('▶', () => { t = Math.min(res.rounds.length - 1, t + 1); show(); }, 'icon'));
    const main = root.querySelector('.pd-main');
    let views = [];

    function load() {
      graphs = sets[key].gs.map(make);
      main.innerHTML = graphs.map((_, gi) => `<div class="side-g"><div class="pg${gi}"></div><div class="pm${gi}"></div></div>`).join('');
      main.classList.toggle('two', graphs.length === 2);
      views = graphs.map((g, gi) => D.GraphView(main.querySelector('.pg' + gi), g, { w: 260, h: 150, r: 12, title: gi ? 'H' : 'G' }));
      run();
    }
    function run() { res = PW.runPairs(graphs, variant, 12); t = Math.min(t, res.rounds.length - 1); show(); }
    const nm = id => res.name(id);
    function palOf(round, id) {
      // palette index = order of the colour within its round
      const ids = Array.from(res.rounds[round].names.keys());
      const k = ids.indexOf(id); return D.pal(k < 0 ? 0 : k);
    }
    function show() {
      const R = res.rounds[t];
      rl.textContent = 'round ' + t + ' / ' + (res.rounds.length - 1);
      const vd = root.querySelector('.pd-verdict');
      const vn = variant === 'fwl' ? 'Folklore 2-WL' : '2-WL ordinario';
      if (graphs.length === 1) vd.innerHTML = `<div class="verdict neutral">${vn}, round ${t}: ${R.nColors} colori di coppia${t === res.rounds.length - 1 ? ' — partizione stabile' : ''}.</div>`;
      else if (R.differ) vd.innerHTML = `<div class="verdict bad-good">${vn}, round ${t}: le due matrici hanno un numero diverso di celle di qualche colore ⇒ <b>G e H distinti</b>.</div>`;
      else if (res.distinguishedAt < 0 && t === res.rounds.length - 1) vd.innerHTML = `<div class="verdict warn">${vn}: stabile con istogrammi uguali ⇒ <b>non distingue</b> G e H.</div>`;
      else vd.innerHTML = `<div class="verdict neutral">${vn}, round ${t}: stesse quantità di celle per ogni colore. Vai avanti ▶</div>`;
      graphs.forEach((g, gi) => {
        const n = g.n, cols = R.colors[gi];
        const S = sel.gi === gi ? sel : null;
        D.drawMatrix(main.querySelector('.pm' + gi), n, (a, b) => {
          let cls = '';
          if (S) {
            if (a === S.i && b === S.j) cls = 'self';
            else if (b === S.j && (hw === null || a === hw)) cls = 'n1';
            else if (a === S.i && (hw === null || b === hw)) cls = 'n2';
            else cls = 'fade';
          }
          return { fill: palOf(t, cols[a * n + b]), text: nm(cols[a * n + b]), cls };
        }, { names: g.names, cs: 34, onClick: c => { sel = { gi, i: c[0], j: c[1] }; hw = null; show(); } });
        views[gi].set({
          sub: S ? g.names.map((_, v) => [v === S.i ? 'u' : '', v === S.j ? 'v' : '', v === hw ? 'w' : ''].filter(Boolean).join('=') || null) : null,
          nodeClass: v => (S ? (v === S.i || v === S.j ? 'hl' : v === hw ? 'nb' : '') : '')
        });
      });
      detail(); dict();
    }
    function detail() {
      const P = root.querySelector('.pd-detail');
      const g = graphs[sel.gi], n = g.n, u = sel.i, v = sel.j, N = g.names;
      if (t >= res.rounds.length - 1) {
        P.innerHTML = `<div class="callout-mini">Ultimo round: la partizione non cambia più. Torna indietro ◀ per vedere come si è calcolato ogni colore.</div>`; return;
      }
      const c = res.rounds[t].colors[sel.gi], cn = res.rounds[t + 1].colors[sel.gi];
      const chip = id => `<span class="chip" style="background:${palOf(t, id)};color:${D.textOn(palOf(t, id))}">${nm(id)}</span>`;
      const rows = [];
      for (let w = 0; w < n; w++) {
        const a = c[w * n + v], b = c[u * n + w];
        const mean = t === 0 ? (MEANING[nm(a) + ',' + nm(b)] || '') : '';
        rows.push(`<tr data-w="${w}" class="${hw === w ? 'cur' : ''}"><td><b>${N[w]}</b></td><td>(${N[w]},${N[v]})</td><td>${chip(a)}</td><td>(${N[u]},${N[w]})</td><td>${chip(b)}</td>${variant === 'fwl' ? `<td>(${chip(a)}, ${chip(b)})</td>` : ''}${t === 0 ? `<td class="small">${mean}</td>` : ''}</tr>`);
      }
      const sig = res.rounds[t + 1].sigs.get(cn[u * n + v]);
      let collect;
      if (variant === 'fwl') {
        collect = `<div class="pd-collect"><b>Folklore:</b> si tiene <b>una sola</b> lista, una voce per ogni w con <b>entrambi</b> i colori insieme:
          <div class="pd-ms">J = ⦃ ${sig.J.map(p => `(${chip(p[0])},${chip(p[1])})`).join(' ')} ⦄</div></div>`;
      } else {
        collect = `<div class="pd-collect"><b>Ordinario:</b> la colonna «(w,${N[v]})» e la colonna «(${N[u]},w)» si ordinano <b>separatamente</b>: il legame «stesso w» si perde.
          <div class="pd-ms">M₁ = ⦃ ${sig.M1.map(chip).join(' ')} ⦄ &nbsp; (cambio la 1ª coordinata: colonna ${N[v]} della matrice)</div>
          <div class="pd-ms">M₂ = ⦃ ${sig.M2.map(chip).join(' ')} ⦄ &nbsp; (cambio la 2ª coordinata: riga ${N[u]} della matrice)</div></div>`;
      }
      P.innerHTML = `<div class="callout-mini"><b>Come si calcola il nuovo colore di (${N[u]}, ${N[v]})</b> in ${sel.gi ? 'H' : 'G'}, round ${t} → ${t + 1}
        <div class="tblwrap"><table class="tbl compact pd-t"><tr><th>w</th><th>φ₁ = (w,v)</th><th>colore</th><th>φ₂ = (u,w)</th><th>colore</th>${variant === 'fwl' ? '<th>voce di J</th>' : ''}${t === 0 ? '<th>significato</th>' : ''}</tr>${rows.join('')}</table></div>
        ${collect}
        <div class="pd-ms">nuovo colore = HASH( ${chip(c[u * n + v])} , ${variant === 'fwl' ? 'J' : 'M₁, M₂'} ) = <b class="chip big" style="background:${palOf(t + 1, cn[u * n + v])};color:${D.textOn(palOf(t + 1, cn[u * n + v]))}">${nm(cn[u * n + v])}</b></div></div>`;
      P.querySelectorAll('tr[data-w]').forEach(tr => {
        tr.addEventListener('mouseenter', () => { if (hw === +tr.dataset.w) return; hw = +tr.dataset.w; show(); });
      });
      P.querySelector('table').addEventListener('mouseleave', () => { if (hw !== null) { hw = null; show(); } });
    }
    function dict() {
      const H = root.querySelector('.pd-dict-h'), B = root.querySelector('.pd-dict');
      if (t >= res.rounds.length - 1) { H.textContent = ''; B.innerHTML = ''; return; }
      const R1 = res.rounds[t + 1];
      H.textContent = `Dizionario condiviso del round ${t + 1} (firma → nuovo colore, celle in ${graphs.length > 1 ? 'G | H' : 'G'})`;
      const chip = id => `<span class="chip" style="background:${palOf(t, id)};color:${D.textOn(palOf(t, id))}">${nm(id)}</span>`;
      const rows = Array.from(R1.sigs.entries()).map(([id, s]) => {
        const body = variant === 'fwl' ? `⦃${s.J.map(p => `(${chip(p[0])},${chip(p[1])})`).join('')}⦄` : `⦃${s.M1.map(chip).join('')}⦄, ⦃${s.M2.map(chip).join('')}⦄`;
        const cnt = R1.hist.map(h => h.get(id) || 0);
        return `<tr><td>(${chip(s.old)}, ${body})</td><td><span class="chip" style="background:${palOf(t + 1, id)};color:${D.textOn(palOf(t + 1, id))}">${nm(id)}</span></td><td class="${cnt.length > 1 && cnt[0] !== cnt[1] ? 'diff' : ''}">${cnt.join(' | ')}</td></tr>`;
      }).join('');
      B.innerHTML = `<div class="tblwrap"><table class="tbl compact pd-t"><tr><th>firma</th><th>colore</th><th>#celle</th></tr>${rows}</table></div>`;
    }
    load();
  }

  const prev = window.initDemos;
  window.initDemos = function () {
    if (prev) prev();
    document.querySelectorAll('[data-demo="demo-pairs"]').forEach(el => {
      try { demoPairs(el); } catch (e) { console.error(e); el.innerHTML = '<div class="verdict bad">Errore nella demo: ' + e.message + '</div>'; }
    });
  };
})();
