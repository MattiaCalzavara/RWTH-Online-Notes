/* Formulario: modalità ripasso (formule nascoste finché non le clicchi) e link ai capitoli */
NB.ready(function () {
  const ids = {};
  NB.chapters.forEach((p) => p.items.forEach((it) => (ids[it.n] = it.id)));

  // trasforma "02 · 06" nel cartellino in link ai capitoli
  document.querySelectorAll(".eq .eq-name .tag").forEach((t) => {
    t.innerHTML = t.textContent.split("·").map((s) => s.trim()).map((n) => (ids[n] ? `<a href="${ids[n]}.html">cap. ${n}</a>` : n)).join(" · ");
  });

  const body = document.body;
  const btn = document.getElementById("review-btn");
  const rev = document.getElementById("reveal-btn");
  const cnt = document.getElementById("review-count");
  const eqs = Array.from(document.querySelectorAll(".eq"));
  const count = () => {
    if (!body.classList.contains("review")) { cnt.textContent = eqs.length + " formule"; return; }
    const s = eqs.filter((e) => e.classList.contains("shown")).length;
    cnt.textContent = `${s} di ${eqs.length} scoperte`;
  };
  btn.addEventListener("click", () => {
    const on = body.classList.toggle("review");
    btn.textContent = "Modalità ripasso: " + (on ? "accesa" : "spenta");
    btn.classList.toggle("on", on);
    eqs.forEach((e) => e.classList.remove("shown"));
    count();
  });
  rev.addEventListener("click", () => { eqs.forEach((e) => e.classList.add("shown")); count(); });
  eqs.forEach((e) => e.querySelector(".tex").addEventListener("click", () => {
    if (!body.classList.contains("review")) return;
    e.classList.toggle("shown");
    count();
  }));
  count();
});
