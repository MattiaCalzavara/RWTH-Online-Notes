(() => {
  window.bindSidebar = (button, mobileQuery, { closeOnOutside = true } = {}) => {
    const panel = document.getElementById(button.getAttribute("aria-controls"));
    const mobile = matchMedia(mobileQuery);

    function setOpen(open) {
      if (!open && panel.contains(document.activeElement)) button.focus({ preventScroll: true });
      panel.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
    }

    button.addEventListener("click", () => setOpen(panel.hidden));
    mobile.addEventListener("change", () => setOpen(!mobile.matches));
    setOpen(!mobile.matches);

    panel.addEventListener("click", event => {
      if (!mobile.matches || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest("a[href]");
      if (!link) return;

      const href = link.getAttribute("href");
      if (href.startsWith("#")) {
        const section = document.getElementById(href.slice(1));
        const destination = section?.querySelector("h1, h2, h3") ?? section;
        if (destination) {
          if (destination.tabIndex < 0) destination.tabIndex = -1;
          destination.focus({ preventScroll: true });
        }
      }
      setOpen(false);
    });

    document.addEventListener("keydown", event => {
      if (event.key !== "Escape" || event.defaultPrevented || panel.hidden || event.target.closest("dialog[open]")) return;
      if (!mobile.matches && event.target !== button && !panel.contains(event.target)) return;
      setOpen(false);
      button.focus({ preventScroll: true });
    });

    if (closeOnOutside) {
      document.addEventListener("pointerdown", event => {
        if (mobile.matches && !panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) setOpen(false);
      });
    }

    return setOpen;
  };
})();
