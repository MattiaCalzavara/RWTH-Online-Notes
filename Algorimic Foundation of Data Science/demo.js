"use strict";

const demoText = {
  entropy: ["Entropia di un bit", "Come cambia l’incertezza quando un esito diventa quasi certo?"],
  knn: ["Voto del vicinato", "Sposta la query con i cursori o tocca il grafico. Con quali k o metriche cambia la classe?"],
  kmeans: ["Iterazioni di k-means", "Confronta le inizializzazioni. Si arriva alla stessa partizione e allo stesso costo?"],
  pac: ["Quanti esempi servono?", "Dimezza ε e confronta come cambiano le due soglie di training per una classe finita."],
  mwu: ["Pesi degli esperti", "Quale esperto mantiene più peso? Fai avanzare i turni confrontando due valori di α."],
  shell: ["Massa vicino alla superficie", "In quale dimensione un guscio esterno spesso 0,1 contiene quasi tutto il volume?"],
  power: ["Direzione dominante", "A parità di iterazioni, come cambia l’angolo se il rapporto tra autovalori è quasi 1?"],
  pca: ["Proiezione su una retta", "Ruota la retta. Dove il residuo è più piccolo? Confronta con la direzione PCA."],
  pi: ["Stima di π", "Aumenta il numero di punti e ripeti con altri campioni. La stima migliora a ogni singola estrazione?"],
  markov: ["Ciclo periodico e ciclo lazy", "Confronta la legge a tempo t e la media dei passi. Che cosa cambia passando alla catena lazy?"]
};
const fmt = (value, digits = 3) => value.toLocaleString("it-IT", { maximumFractionDigits: digits });
const classNames = ["Blu", "Arancio", "Verde"];
const classColors = ["#688cff", "#e87732", "#23a98f"];

function makeDemo(id) {
  const [title, question] = demoText[id];
  const box = elem("section", "demo");
  box.dataset.demo = id;
  const heading = elem("h4", "", title);
  heading.id = "demo-" + id;
  box.setAttribute("aria-labelledby", heading.id);
  const controls = elem("div", "demo-controls");
  const visual = elem("div", "demo-visual");
  const output = elem("output");
  const note = elem("p", "demo-note", "Demo con dati illustrativi.");
  box.append(heading, paragraph(question), controls, visual, output, note);
  const redraw = demoBuilders[id]({ controls, visual, output, note });
  document.addEventListener("algfods-theme", redraw);
  redraw();
  return box;
}

function putSlider(parent, label, min, max, step, initial, onChange) {
  const wrapper = elem("label", "", label + " ");
  const input = elem("input");
  input.type = "range";
  Object.assign(input, { min, max, step, value: initial });
  const position = elem("span", "", fmt(initial));
  wrapper.append(input, position);
  parent.append(wrapper);
  input.addEventListener("input", () => {
    position.textContent = fmt(+input.value);
    onChange();
  });
  return input;
}
function putSelect(parent, label, options, onChange) {
  const wrapper = elem("label", "", label + " ");
  const select = elem("select");
  options.forEach((name, index) => {
    const option = elem("option", "", name);
    option.value = String(index);
    select.append(option);
  });
  wrapper.append(select);
  parent.append(wrapper);
  select.addEventListener("change", onChange);
  return select;
}
function addButton(parent, label, onClick) {
  const control = button(label);
  control.addEventListener("click", onClick);
  parent.append(control);
  return control;
}
function addMeter(parent) {
  const meter = elem("div", "meter");
  const bar = elem("span");
  meter.setAttribute("aria-hidden", "true");
  meter.append(bar);
  parent.append(meter);
  return fraction => { bar.style.width = Math.min(100, 100 * fraction) + "%"; };
}
function plot(parent, label, width = 480, height = 255) {
  const canvas = elem("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", label);
  canvas.textContent = label;
  parent.append(canvas);
  return canvas;
}
function clear(canvas) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  return ctx;
}
function dot(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}
function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function ink() {
  return document.documentElement.dataset.theme === "dark" ? "#f6f7ff" : "#222f49";
}
function grid(canvas, ctx, divisions = 8) {
  const color = document.documentElement.dataset.theme === "dark" ? "#34425a" : "#e6edf5";
  for (let i = 1; i < divisions; i++) {
    const x = canvas.width * i / divisions;
    const y = canvas.height * i / divisions;
    line(ctx, x, 0, x, canvas.height, color);
    line(ctx, 0, y, canvas.width, y, color);
  }
}
function drawCover(canvas) {
  const ctx = clear(canvas);
  for (let x = 30; x < 560; x += 36) line(ctx, x, 18, x - 35, 348, "#b9ceff21");
  for (let y = 22; y < 360; y += 36) line(ctx, 12, y, 540, y, "#b9ceff21");
  ctx.fillStyle = "#b5c9ff15";
  ctx.beginPath();
  ctx.moveTo(83, 211);
  ctx.lineTo(346, 103);
  ctx.lineTo(487, 164);
  ctx.lineTo(222, 274);
  ctx.closePath();
  ctx.fill();
  line(ctx, 34, 241, 504, 97, "#b8cdff", 2.25);
  line(ctx, 33, 210, 498, 67, "#95b2ff54");
  line(ctx, 36, 273, 507, 128, "#95b2ff54");
  for (let i = 0; i < 56; i++) {
    const x = 51 + ((i * 101) % 464);
    const mid = 241 - (x - 34) * (144 / 470);
    const top = i % 2 === 0;
    const y = mid + (top ? -1 : 1) * (20 + ((i * 83) % 105));
    if (y > 12 && y < 358) dot(ctx, x, y, i % 5 === 0 ? 5.2 : 3.4, top ? "#a5baff" : "#71e1c9");
  }
}

const demoBuilders = {
  entropy({ controls, visual, output }) {
    const meter = addMeter(visual);
    const prob = putSlider(controls, "Probabilità p", 0, 1, .01, .5, redraw);
    function redraw() {
      const p = +prob.value;
      const h = [p, 1 - p].reduce((sum, w) => w > 0 ? sum - w * Math.log2(w) : sum, 0);
      meter(h);
      output.textContent = "Entropia: " + fmt(h) + " bit";
    }
    return redraw;
  },
  knn({ controls, visual, output }) {
    const points = [
      [12,20,0],[24,29,0],[37,25,0],[29,57,0],[39,50,0],[49,36,0],
      [55,52,1],[68,44,1],[78,48,1],[61,69,1],[85,68,1],[69,82,1]
    ];
    const canvas = plot(visual, "Punti blu e arancio, con query e collegamenti ai vicini selezionati.");
    const x = putSlider(controls, "Query x", 0, 100, 1, 51, redraw);
    const y = putSlider(controls, "Query y", 0, 100, 1, 52, redraw);
    const k = putSlider(controls, "Vicini k", 1, 9, 1, 3, redraw);
    const metric = putSelect(controls, "Distanza", ["Euclidea", "Manhattan", "Chebyshev"], redraw);
    const px = a => 14 + a * (canvas.width - 28) / 100;
    const py = b => canvas.height - 14 - b * (canvas.height - 28) / 100;
    canvas.addEventListener("pointerup", event => {
      const rect = canvas.getBoundingClientRect();
      x.value = Math.round(100 * ((event.clientX - rect.left) * canvas.width / rect.width - 14) / (canvas.width - 28));
      y.value = Math.round(100 * ((rect.bottom - event.clientY) * canvas.height / rect.height - 14) / (canvas.height - 28));
      for (const input of [x, y]) input.dispatchEvent(new Event("input"));
    });
    function redraw() {
      const ctx = clear(canvas);
      grid(canvas, ctx);
      const dist = ([a,b]) => {
        const dx = Math.abs(a - +x.value);
        const dy = Math.abs(b - +y.value);
        return [Math.hypot(dx, dy), dx + dy, Math.max(dx, dy)][+metric.value];
      };
      const nearest = [...points].sort((a,b) => dist(a) - dist(b)).slice(0, +k.value);
      const votes = [0, 0];
      for (const [a,b,group] of nearest) {
        votes[group]++;
        line(ctx, px(a), py(b), px(+x.value), py(+y.value), classColors[group], 2);
      }
      for (const [a,b,group] of points) {
        if (group === 0) dot(ctx, px(a), py(b), 5, classColors[group]);
        else {
          ctx.fillStyle = classColors[group];
          ctx.fillRect(px(a) - 4, py(b) - 4, 8, 8);
        }
      }
      dot(ctx, px(+x.value), py(+y.value), 6, ink());
      const winner = votes[0] >= votes[1] ? 0 : 1;
      output.textContent = "Classe: " + classNames[winner] + " · Voti blu " + votes[0] + ", arancio " + votes[1]
        + (votes[0] === votes[1] ? " · Pareggio risolto in favore del blu" : "");
    }
    return redraw;
  },
  kmeans({ controls, visual, output, note }) {
    const x = [0,2,3,4,9,10,11,14,18];
    const initial = [[1,10,18], [0,3,6], [10,13,18]];
    let centers = [...initial[0]];
    let groups = [];
    let turn = 0;
    let stable = false;
    const canvas = plot(visual, "Punti su una retta raggruppati per centro.", 480, 150);
    const scenario = putSelect(controls, "Centri iniziali", initial.map(pair => pair.join(", ")), reset);
    const next = addButton(controls, "Esegui un’iterazione", step);
    addButton(controls, "Ricomincia", reset);
    note.textContent = "Punti: " + x.join(", ") + ". I rombi indicano i centri; i pareggi scelgono il primo centro.";
    function reset() {
      centers = [...initial[+scenario.value]];
      groups = [];
      stable = false;
      turn = 0;
      redraw();
    }
    function step() {
      const assigned = x.map(value => {
        const distances = centers.map(center => Math.abs(center - value));
        return distances.indexOf(Math.min(...distances));
      });
      stable = assigned.every((group,i) => group === groups[i]);
      groups = assigned;
      centers = centers.map((current, group) => {
        const values = x.filter((_, i) => assigned[i] === group);
        return values.length ? values.reduce((sum, a) => sum + a, 0) / values.length : current;
      });
      turn++;
      redraw();
    }
    function redraw() {
      const ctx = clear(canvas);
      const px = value => 20 + value * (canvas.width - 40) / 18;
      line(ctx, 20, 84, canvas.width - 20, 84, ink());
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      x.forEach((value, i) => {
        dot(ctx, px(value), 84, 5, classColors[groups[i]] ?? ink());
        ctx.fillStyle = ink();
        ctx.fillText(value, px(value), 106);
      });
      centers.forEach((center, i) => {
        ctx.save();
        ctx.translate(px(center), 48);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = classColors[i];
        ctx.fillRect(-5,-5,10,10);
        ctx.restore();
      });
      const cost = groups.length ? x.reduce((sum, value, i) => sum + (value - centers[groups[i]]) ** 2, 0) : null;
      output.textContent = "Iterazione " + turn + " · Centri: " + centers.map(c => fmt(c,2)).join(" / ")
        + (cost === null ? "" : " · Costo: " + fmt(cost, 2)) + (stable ? " · Partizione stabile" : "");
      next.disabled = stable;
    }
    return redraw;
  },
  pac({ controls, output, note }) {
    const hypotheses = putSlider(controls, "log₂ della taglia", 1, 32, 1, 8, redraw);
    const epsilon = putSlider(controls, "Errore ε", .02, .4, .01, .1, redraw);
    const delta = putSlider(controls, "Fallimento δ", .01, .2, .01, .05, redraw);
    note.textContent = "Il cursore della taglia usa una scala logaritmica. Le soglie sono arrotondate per eccesso.";
    function redraw() {
      const h = +hypotheses.value * Math.LN2;
      const e = +epsilon.value;
      const d = +delta.value;
      output.textContent = "Realizzabile: " + fmt(Math.ceil((h - Math.log(d)) / e), 0)
        + " esempi · Agnostico: " + fmt(Math.ceil(2 * (Math.LN2 + h - Math.log(d)) / e ** 2), 0) + " esempi";
    }
    return redraw;
  },
  mwu({ controls, visual, output, note }) {
    const alpha = putSlider(controls, "Penalizzazione α", .05, .5, .05, .25, redraw);
    const outcomes = [1,0,1,1,0,0,1,1];
    const advice = [[1,1,1,1,1,1,1,1],[0,0,0,0,0,0,0,0],[1,0,0,1,0,1,1,1]];
    let round = 0;
    const next = addButton(controls, "Avanza di un turno", () => { round++; redraw(); });
    addButton(controls, "Ricomincia", () => { round = 0; redraw(); });
    const meters = classNames.map((_, i) => {
      visual.append(elem("div", "", "Esperto " + (i + 1)));
      return addMeter(visual);
    });
    note.textContent = "Consigli fissi: sempre 1, sempre 0, oppure 1–0–0–1–0–1–1–1. Cambiare α ricalcola tutti i turni già osservati.";
    function redraw() {
      const weights = [1,1,1];
      let errors = 0;
      for (let i = 0; i < round; i++) {
        const yes = weights.reduce((sum, w, j) => sum + w * advice[j][i], 0);
        const no = weights.reduce((sum, w, j) => sum + w * (1 - advice[j][i]), 0);
        if (Number(yes >= no) !== outcomes[i]) errors++;
        weights.forEach((w, j) => { if (advice[j][i] !== outcomes[i]) weights[j] = w * (1 - +alpha.value); });
      }
      weights.forEach((w,i) => meters[i](w));
      next.disabled = round >= outcomes.length;
      output.textContent = "Turni: " + round + " · Pesi: " + weights.map(w => fmt(w)).join(" / ") + " · Errori del voto: " + errors;
    }
    return redraw;
  },
  shell({ controls, visual, output }) {
    const meter = addMeter(visual);
    const dimension = putSlider(controls, "Dimensione ℓ", 1, 200, 1, 10, redraw);
    const width = putSlider(controls, "Spessore ε", .01, .5, .01, .1, redraw);
    function redraw() {
      const inner = (1 - +width.value) ** +dimension.value;
      meter(1 - inner);
      output.textContent = "Volume relativo nel guscio: " + fmt(100 * (1 - inner), 4) + "% · Nell’interno: " + fmt(100 * inner, 4) + "%";
    }
    return redraw;
  },
  power({ controls, visual, output, note }) {
    const meter = addMeter(visual);
    const ratio = putSlider(controls, "|λ₂| / λ₁", .05, .99, .01, .5, redraw);
    const steps = putSlider(controls, "Passi", 0, 40, 1, 5, redraw);
    note.textContent = "Matrice diagonale con λ₁ = 1, λ₂ positivo e vettore iniziale (1, 1) normalizzato.";
    function redraw() {
      const remaining = (+ratio.value) ** +steps.value;
      const angle = Math.atan(remaining) * 180 / Math.PI;
      meter(angle / 45);
      output.textContent = "Seconda / prima coordinata: " + fmt(remaining, 6) + " · Angolo dalla direzione dominante: " + fmt(angle, 5) + "°";
    }
    return redraw;
  },
  pca({ controls, visual, output, note }) {
    const points = [[-4,-1],[-3,-2],[-2,0],[-1,-1],[1,1],[2,0],[3,2],[4,1]];
    const [xx,xy,yy] = points.reduce(([a,b,c],[x,y]) => [a+x*x,b+x*y,c+y*y], [0,0,0]);
    const best = .5 * Math.atan2(2 * xy, xx - yy);
    const canvas = plot(visual, "Nuvola di punti centrata e residui delle proiezioni sulla retta.");
    const angle = putSlider(controls, "Angolo in gradi", -90, 90, .1, 0, redraw);
    addButton(controls, "Allinea alla PCA", () => {
      angle.value = (best * 180 / Math.PI).toFixed(1);
      angle.dispatchEvent(new Event("input"));
    });
    note.textContent = "I punti sono centrati. I segmenti azzurri sono gli scarti ortogonali dalla retta.";
    function redraw() {
      const ctx = clear(canvas);
      grid(canvas, ctx);
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const scale = 29;
      const radians = +angle.value * Math.PI / 180;
      const ux = Math.cos(radians);
      const uy = Math.sin(radians);
      line(ctx, cx - 280 * ux, cy + 280 * uy, cx + 280 * ux, cy - 280 * uy, ink(), 2);
      let variance = 0;
      for (const [x,y] of points) {
        const proj = x * ux + y * uy;
        variance += proj * proj;
        line(ctx, cx + x * scale, cy - y * scale, cx + proj * ux * scale, cy - proj * uy * scale, "#779af0", 1.5);
        dot(ctx, cx + x * scale, cy - y * scale, 4.5, classColors[0]);
      }
      output.textContent = "Varianza proiettata: " + fmt(variance) + " / " + fmt(xx + yy)
        + " · Residuo ai quadrati: " + fmt(xx + yy - variance) + " · Angolo PCA: " + fmt(best * 180 / Math.PI, 1) + "°";
    }
    return redraw;
  },
  pi({ controls, visual, output, note }) {
    const canvas = plot(visual, "Punti casuali nel quadrato, con il disco unitario al centro.", 320, 320);
    const count = putSlider(controls, "Campioni", 100, 5000, 100, 500, redraw);
    let points = drawPoints();
    addButton(controls, "Genera un nuovo campione", () => { points = drawPoints(); redraw(); });
    note.textContent = "Spostando il cursore estendi o riduci lo stesso campione. I punti nel disco sono verdi.";
    function drawPoints() {
      return Array.from({ length: 5000 }, () => [2 * Math.random() - 1, 2 * Math.random() - 1]);
    }
    function redraw() {
      const ctx = clear(canvas);
      const center = canvas.width / 2;
      const scale = center - 10;
      ctx.strokeStyle = ink();
      ctx.strokeRect(10,10,2 * scale,2 * scale);
      ctx.beginPath();
      ctx.arc(center,center,scale,0,2*Math.PI);
      ctx.stroke();
      const size = +count.value;
      let hits = 0;
      for (const [x,y] of points.slice(0,size)) {
        const inside = x*x + y*y <= 1;
        hits += Number(inside);
        dot(ctx, center + x * scale, center - y * scale, size > 1000 ? 1.05 : 2, inside ? classColors[2] : classColors[1]);
      }
      output.textContent = hits + " punti nel disco su " + size + " · Stima di π: " + fmt(4 * hits / size, 5);
    }
    return redraw;
  },
  markov({ controls, visual, output, note }) {
    const type = putSelect(controls, "Catena", ["Ciclo deterministico", "Ciclo lazy (α = ½)"], redraw);
    const start = putSelect(controls, "Partenza", ["r", "b", "g"], redraw);
    const steps = putSlider(controls, "Passi t", 0, 30, 1, 3, redraw);
    addButton(controls, "Un passo", () => {
      steps.value = +steps.value + 1;
      steps.dispatchEvent(new Event("input"));
    });
    const canvas = plot(visual, "Barre per la legge al passo t nei tre stati.", 480, 190);
    note.textContent = "Esempi 6.13 e 6.17 del PDF. La linea tratteggiata indica l’uniforme. TV qui è calcolata dalla partenza scelta.";
    function redraw() {
      const alpha = +type.value === 0 ? 1 : .5;
      const tValue = +steps.value;
      let p = [0,1,2].map(i => Number(i === +start.value));
      const sum = [0,0,0];
      for (let j = 0; j < tValue; j++) {
        p = p.map((v,i) => (1 - alpha) * v + alpha * p[(i+2)%3]);
        p.forEach((v,i) => { sum[i] += v; });
      }
      const ctx = clear(canvas);
      const h = 134;
      const axis = 154;
      p.forEach((mass,i) => {
        const x = 76 + 139*i;
        ctx.fillStyle = classColors[i];
        ctx.fillRect(x,axis-h*mass,54,h*mass);
        ctx.fillStyle = ink();
        ctx.font = "16px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(["r","b","g"][i], x+27,178);
      });
      ctx.setLineDash([5,4]);
      line(ctx,35,axis-h/3,445,axis-h/3,ink());
      ctx.setLineDash([]);
      const average = tValue ? sum.map(v => fmt(v / tValue)) : [];
      const tv = .5 * p.reduce((acc,v) => acc + Math.abs(v - 1/3),0);
      output.textContent = "pₜ: (" + p.map(v => fmt(v)).join("; ") + ") · aₜ: "
        + (average.length ? "(" + average.join("; ") + ")" : "definita da t = 1")
        + " · Distanza TV dall’uniforme: " + fmt(tv);
    }
    return redraw;
  }
};
