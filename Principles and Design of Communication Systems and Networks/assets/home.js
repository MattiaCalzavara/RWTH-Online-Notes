/* Home: oscilloscopio animato + elenco capitoli */
(function () {
  // elenco capitoli
  const list = document.getElementById("chapter-list");
  if (list) {
    let html = "";
    NB.chapters.forEach((p) => {
      html += `<h3>${p.part}</h3><ul class="chapter-list">`;
      p.items.forEach((it) => {
        html += `<li><a href="chapters/${it.id}.html"><span class="n">${it.n}</span><b>${it.title}</b><span class="d">${it.d}</span></a></li>`;
      });
      html += `</ul>`;
    });
    list.innerHTML = html;
  }

  // oscilloscopio
  const box = document.getElementById("scope");
  if (!box) return;
  const cv = box.querySelector("canvas");
  const ctx = cv.getContext("2d");
  const rnd = NB.rng(7);
  const bits = Array.from({ length: 400 }, () => (rnd() > 0.5 ? 1 : 0));
  const noise = Array.from({ length: 6000 }, () => rnd.n());
  let W = 0, H = 0, t = 0, last = 0, playing = !NB.reducedMotion, visible = true;

  function size() {
    const dpr = window.devicePixelRatio || 1;
    W = box.clientWidth; H = Math.max(220, Math.min(330, W * 0.36));
    cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const tr = ["#FFC23D", "#5AA2FF", "#3FD9B0"];
  function draw() {
    ctx.fillStyle = "#081018"; ctx.fillRect(0, 0, W, H);
    // griglia da oscilloscopio
    ctx.strokeStyle = "rgba(140,170,200,0.10)"; ctx.lineWidth = 1;
    const gx = W / 10, gy = H / 6;
    ctx.beginPath();
    for (let i = 1; i < 10; i++) { ctx.moveTo(Math.round(i * gx) + 0.5, 0); ctx.lineTo(Math.round(i * gx) + 0.5, H); }
    for (let j = 1; j < 6; j++) { ctx.moveTo(0, Math.round(j * gy) + 0.5); ctx.lineTo(W, Math.round(j * gy) + 0.5); }
    ctx.stroke();

    const bitW = Math.max(26, W / 22);        // pixel per bit
    const symW = 2 * bitW;                     // QPSK: 2 bit per simbolo
    const off = t * 55;                        // scorrimento in pixel
    const cyc = 3;                             // cicli di portante per simbolo
    const rows = [H * 0.17, H * 0.5, H * 0.83], amp = H * 0.11;

    for (let ch = 0; ch < 3; ch++) {
      ctx.strokeStyle = tr[ch]; ctx.lineWidth = 1.8; ctx.shadowColor = tr[ch]; ctx.shadowBlur = 6;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 1) {
        const u = x + off;
        let y;
        if (ch === 0) {
          const b = bits[Math.floor(u / bitW) % bits.length];
          y = rows[0] - (b ? amp : -amp) * 0.8;
        } else {
          const k = Math.floor(u / symW);
          const b1 = bits[(2 * k) % bits.length], b2 = bits[(2 * k + 1) % bits.length];
          const I = b1 ? 1 : -1, Q = b2 ? 1 : -1;
          const ph = (2 * Math.PI * cyc * u) / symW;
          let s = (I * Math.cos(ph) - Q * Math.sin(ph)) / Math.SQRT2;
          if (ch === 2) s = 0.6 * s + 0.25 * noise[Math.floor(u) % noise.length];
          y = rows[ch] - amp * s;
        }
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }
  function loop(ts) {
    if (!playing || !visible) return;
    if (last) t += Math.min(0.05, (ts - last) / 1000);
    last = ts;
    draw();
    requestAnimationFrame(loop);
  }
  size(); draw();
  new ResizeObserver(() => { size(); draw(); }).observe(box);
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible && playing) { last = 0; requestAnimationFrame(loop); } }).observe(box);
  box.addEventListener("click", () => { playing = !playing; if (playing) { last = 0; requestAnimationFrame(loop); } });
  box.title = "Clic per mettere in pausa o riprendere";
})();
