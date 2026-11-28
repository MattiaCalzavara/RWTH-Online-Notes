(() => {
  const key = "graph-decompositions-theme";
  const preference = matchMedia("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  let saved;
  let toggle;
  try { saved = localStorage.getItem(key); } catch { /* Storage is optional. */ }

  function apply() {
    const dark = saved === "dark" || (saved !== "light" && preference.matches);
    const theme = dark ? "dark" : "light";
    const changed = root.dataset.theme !== theme;
    root.dataset.theme = theme;
    if (toggle) {
      toggle.textContent = dark ? "☀" : "☾";
      toggle.setAttribute("aria-pressed", String(dark));
    }
    if (changed) document.dispatchEvent(new Event("graph-themechange"));
  }

  apply();
  preference.addEventListener("change", apply);
  window.addEventListener("storage", event => {
    if (event.key !== key && event.key !== null) return;
    saved = event.newValue;
    apply();
  });
  document.addEventListener("DOMContentLoaded", () => {
    toggle = document.querySelector("[data-theme-toggle]");
    toggle.addEventListener("click", () => {
      saved = root.dataset.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem(key, saved); } catch { /* Keep the theme for this page. */ }
      apply();
    });
    apply();
    toggle.hidden = false;
  });
})();
