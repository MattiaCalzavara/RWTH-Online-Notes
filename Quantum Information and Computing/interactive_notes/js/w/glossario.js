/* Pagina del glossario: elenco alfabetico filtrabile */
addEventListener('DOMContentLoaded', () => {
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), by = Object.fromEntries(Q.course.flatMap(p => p.items).map(c => [c.id, c])), L = document.getElementById('lista'), q = document.getElementById('q'), n = document.getElementById('quanti');
  const rows = Object.values(Q.glossary).sort((a, b) => a.t.localeCompare(b.t, 'it')).map(g => { const d = document.createElement('div'), c = by[g.c]; d.innerHTML = `<dt>${Q.mathHTML(g.t)}${g.en ? ` <i lang="en">${g.en}</i>` : ''}</dt><dd>${Q.mathHTML(g.d)}${c ? ` <a href="${c.href}">Capitolo ${+c.id}</a>` : ''}</dd>`; d._k = norm(g.t + ' ' + g.en + ' ' + g.d); L.append(d); return d; });
  const f = () => { const w = norm(q.value).split(/\s+/).filter(Boolean); let k = 0; rows.forEach(r => { r.hidden = !w.every(x => r._k.includes(x)); k += !r.hidden; }); n.textContent = k ? `${k} ${k === 1 ? 'termine' : 'termini'}` : 'Nessun termine corrisponde. Prova con la parola inglese o con un pezzo più corto.'; }; q.oninput = f; f();
});
