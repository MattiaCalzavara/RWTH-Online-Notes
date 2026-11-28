"use strict";

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const storageKey = "algfods-progress-v1";
const themeKey = "algfods-theme";
const quizLabels = { choice: "Scelta multipla", number: "Risposta numerica", fill: "Completamento", order: "Ordinamento" };
const byChapter = new Map(chapters.map(item => [item.id, item]));
const items = chapters.flatMap(ch => ch.concepts.map(concept => ({ ch, concept })));
const statuses = new Set(["pass", "retry"]);
const mathDetails = new WeakMap();
let progress = {};

function readLocal(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    $("#storage-warning").hidden = false;
    return null;
  }
}
function writeLocal(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    $("#storage-warning").hidden = false;
  }
}
try {
  const saved = JSON.parse(readLocal(storageKey));
  if (saved && typeof saved === "object") {
    for (const { concept } of items) {
      const id = concept.quiz.id;
      if (statuses.has(saved[id])) progress[id] = saved[id];
    }
  }
} catch {
  // Invalid or old local data should not prevent access to the notes.
}
window.addEventListener("storage", event => {
  if (event.key !== storageKey) return;
  try {
    const incoming = JSON.parse(event.newValue) || {};
    progress = Object.fromEntries(items.map(({ concept }) => concept.quiz.id)
      .filter(id => statuses.has(incoming[id])).map(id => [id, incoming[id]]));
    updateCounts();
  } catch {
    // Keep the current view if another tab wrote invalid data.
  }
});

function elem(tag, className = "", label = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label) node.textContent = label;
  return node;
}
function link(href, title, className = "") {
  const node = elem("a", className, title);
  node.href = href;
  return node;
}
function button(title, className = "") {
  const node = elem("button", className, title);
  node.type = "button";
  return node;
}
function math(tex, displayMode = false, interactive = false) {
  const node = elem("span", "math");
  const trust = context => interactive && context.command === "\\htmlData"
    && Object.keys(context.attributes).length === 1
    && /^[a-z]+$/.test(context.attributes["data-symbol"] ?? "");
  katex.render(tex, node, { displayMode, trust, strict: interactive ? "ignore" : "warn", throwOnError: false });
  return node;
}
function describeMath(node, title, explanation) {
  node.classList.add("math-inspect");
  mathDetails.set(node, { title, explanation });
  return node;
}
function rich(node, content, context) {
  const parts = content.split(/\$([^$]+)\$/g);
  let sentences;
  if (context && parts.length > 1) {
    // Keep sentence offsets stable while hiding punctuation inside TeX.
    const masked = parts.map((part, i) => i % 2 ? "x".repeat(part.length + 2) : part).join("");
    sentences = [...masked.matchAll(/[\s\S]*?(?:[.!?]+(?=\s|$)|$)/g)];
  }
  let offset = 0;
  parts.forEach((part, index) => {
    if (index % 2 === 0) {
      part.split(/\*\*([^*]+)\*\*/g).forEach((fragment, i) => {
        node.append(i % 2 ? elem("strong", "", fragment) : fragment);
      });
      offset += part.length;
      return;
    }
    const rendered = math(part);
    if (context) {
      const symbol = context.symbols?.find(([tex]) => tex === part);
      const known = symbol?.[1] ?? inlineFormulaDescriptions.get(part);
      const sentence = sentences?.find(({ index, 0: text }) => index <= offset && index + text.length > offset);
      const excerpt = sentence ? content.slice(sentence.index, sentence.index + sentence[0].length).trim() : content;
      describeMath(rendered, context.title, known ?? excerpt);
    }
    node.append(rendered);
    offset += part.length + 2;
  });
  return node;
}
function paragraph(content, className = "", context) {
  return rich(elem("p", className), content, context);
}
function callout(label, content, kind, context) {
  const node = elem("div", "callout " + kind);
  node.append(elem("div", "label", label), paragraph(content, "", context));
  return node;
}
function definitionBox(content, context, interactiveFormula) {
  const node = elem("div", "callout definition");
  node.append(elem("div", "label", "Definizione o risultato"));
  const blocks = content.trim().split(/\n\s*\n/);
  for (const [index, block] of blocks.entries()) {
    if (block === "@formula" && interactiveFormula) {
      node.append(interactiveFormula);
      continue;
    }
    const tex = block.match(/^\$\$([\s\S]+)\$\$$/)?.[1];
    if (tex) {
      const nearby = blocks[index - 1] ?? blocks[index + 1] ?? context.title;
      const equation = describeMath(elem("div", "definition-equation"), context.title, nearby);
      equation.tabIndex = 0;
      equation.setAttribute("role", "group");
      equation.setAttribute("aria-label", "Formula · " + context.title);
      equation.append(math(tex, true));
      node.append(equation);
    } else {
      node.append(paragraph(block, "", context));
    }
  }
  return node;
}
function citations(ch, concept) {
  const node = elem("p", "citations");
  const refs = [[concept.source ?? ch.pdf, concept.pages], ...(concept.extraSources ?? [])];
  refs.forEach(([pdf, pages], index) => {
    if (index) node.append(" · ");
    const pageLabels = pages.split(",").map(part => {
      const range = part.trim();
      return (range.includes("–") ? "pp. " : "p. ") + range;
    });
    node.append(pdf + " · " + pageLabels.join(", "));
  });
  return node;
}

function formulaBox({ tex, symbols }, title, explanation) {
  const box = elem("div", "formula");
  const viewport = describeMath(elem("div", "formula-scroll"), title, explanation);
  viewport.tabIndex = 0;
  viewport.setAttribute("role", "group");
  viewport.setAttribute("aria-label", title);
  viewport.append(math(tex, true, true));
  const controls = elem("div", "symbol-controls");
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Simboli della formula");
  const help = elem("p", "symbol-help sr-only");
  help.setAttribute("role", "status");
  const buttons = new Map();
  const glyphs = $$("[data-symbol]", viewport);
  let hovered;
  let focused;
  let selected;
  function highlight() {
    const active = hovered ?? focused ?? selected;
    for (const glyph of glyphs) {
      glyph.classList.toggle("symbol-active", glyph.dataset.symbol === active);
    }
    for (const [id, control] of buttons) {
      control.classList.toggle("symbol-linked", id === active);
      control.setAttribute("aria-pressed", String(id === selected));
    }
  }
  function select(key) {
    selected = selected === key ? undefined : key;
    help.textContent = selected ? symbols[key][1] : "Selezione rimossa.";
    highlight();
  }
  function bindHover(node, key) {
    node.addEventListener("pointerenter", event => {
      if (event.pointerType === "touch") return;
      hovered = key;
      highlight();
    });
    node.addEventListener("pointerleave", () => {
      if (hovered !== key) return;
      hovered = undefined;
      highlight();
    });
  }
  for (const [key, [symbol, definition]] of Object.entries(symbols)) {
    const control = button("", "symbol-definition");
    control.append(math(symbol), elem("span", "", definition));
    control.addEventListener("click", () => select(key));
    control.addEventListener("focus", () => {
      if (control.matches(":focus-visible")) {
        hovered = undefined;
        focused = key;
      }
      highlight();
    });
    control.addEventListener("blur", () => { focused = undefined; highlight(); });
    bindHover(control, key);
    buttons.set(key, control);
    controls.append(control);
  }
  for (const glyph of glyphs) {
    const key = glyph.dataset.symbol;
    describeMath(glyph, title, symbols[key][1]);
    bindHover(glyph, key);
    glyph.addEventListener("click", () => select(key));
  }
  box.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    hovered = focused = selected = undefined;
    highlight();
  });
  highlight();
  box.append(viewport, controls, help);
  return box;
}

function bindMathTooltips() {
  const tooltip = elem("div", "math-tooltip");
  tooltip.id = "math-tooltip";
  tooltip.setAttribute("role", "tooltip");
  tooltip.hidden = true;
  document.body.append(tooltip);
  let origin;
  let pinned = false;
  let timer;
  const trigger = target => target instanceof Element ? target.closest(".math-inspect") : null;

  function hide() {
    clearTimeout(timer);
    origin?.removeAttribute("aria-describedby");
    origin = undefined;
    pinned = false;
    tooltip.hidden = true;
  }
  function show(node, keepOpen = false) {
    clearTimeout(timer);
    if (origin !== node) {
      origin?.removeAttribute("aria-describedby");
      origin = node;
      const { title, explanation } = mathDetails.get(node);
      tooltip.replaceChildren(elem("strong", "", title), paragraph(explanation));
    }
    pinned = keepOpen;
    tooltip.hidden = false;
    origin.setAttribute("aria-describedby", tooltip.id);
    const rect = node.getBoundingClientRect();
    const margin = 8;
    const left = Math.max(margin, Math.min(rect.left, innerWidth - tooltip.offsetWidth - margin));
    const above = rect.top - tooltip.offsetHeight - margin;
    const top = above >= margin ? above : Math.min(rect.bottom + margin, innerHeight - tooltip.offsetHeight - margin);
    tooltip.style.left = left + "px";
    tooltip.style.top = Math.max(margin, top) + "px";
  }
  function scheduleHide() {
    if (pinned || document.activeElement === origin) return;
    clearTimeout(timer);
    timer = setTimeout(hide, 140);
  }
  document.addEventListener("pointerover", event => {
    if (event.pointerType === "touch") return;
    const node = trigger(event.target);
    if (node && node !== trigger(event.relatedTarget)) show(node, pinned && origin === node);
  });
  document.addEventListener("pointerout", event => {
    const node = trigger(event.target);
    if (node && node !== trigger(event.relatedTarget)) scheduleHide();
  });
  tooltip.addEventListener("pointerenter", () => clearTimeout(timer));
  tooltip.addEventListener("pointerleave", scheduleHide);
  document.addEventListener("focusin", event => {
    const node = trigger(event.target);
    if (node === event.target) show(node);
  });
  document.addEventListener("focusout", event => {
    if (event.target === origin && !pinned) hide();
  });
  document.addEventListener("click", event => {
    const node = trigger(event.target);
    if (node) {
      if (pinned && origin === node) hide();
      else show(node, true);
    } else if (!tooltip.contains(event.target)) hide();
  });
  document.addEventListener("keydown", event => { if (event.key === "Escape") hide(); });
  window.addEventListener("resize", hide);
  window.addEventListener("scroll", hide, { passive: true });
}

const normalize = (value, sensitive) => {
  const cleaned = value.normalize("NFKC").replace(/\s+/gu, "").trim();
  return sensitive ? cleaned : cleaned.toLocaleLowerCase("it");
};
function numberAnswer(value) {
  const cleaned = value.trim().replace("−", "-").replace(",", ".");
  const decimal = "[+-]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)(?:e[+-]?[0-9]+)?";
  const match = cleaned.match(new RegExp("^(" + decimal + ")(?:\\s*/\\s*(" + decimal + "))?$", "i"));
  if (!match) return NaN;
  return match[2] === undefined ? Number(match[1]) : Number(match[1]) / Number(match[2]);
}

function buildOrder(quiz) {
  const list = elem("ol", "sort-list");
  const sorted = quiz.options.map((_, index) => index);
  if (sorted.every((item, pos) => item === quiz.answer[pos])) sorted.push(sorted.shift());
  const rows = sorted.map(index => {
    const row = elem("li");
    row.dataset.value = String(index);
    const title = rich(elem("span"), quiz.options[index]);
    const up = button("↑");
    const down = button("↓");
    up.setAttribute("aria-label", "Sposta su: " + quiz.options[index]);
    down.setAttribute("aria-label", "Sposta giù: " + quiz.options[index]);
    up.addEventListener("click", () => move(row, up, -1));
    down.addEventListener("click", () => move(row, down, 1));
    row.append(title, up, down);
    return row;
  });
  function update() {
    const current = [...list.children];
    for (const [index, row] of current.entries()) {
      row.children[1].disabled = index === 0;
      row.children[2].disabled = index === current.length - 1;
    }
  }
  function move(row, control, direction) {
    const neighbour = direction < 0 ? row.previousElementSibling : row.nextElementSibling;
    if (!neighbour) return;
    if (direction < 0) neighbour.before(row);
    else neighbour.after(row);
    update();
    (control.disabled ? row.children[direction < 0 ? 2 : 1] : control).focus();
  }
  const reset = () => { list.replaceChildren(...rows); update(); };
  reset();
  return { list, reset, read: () => [...list.children].map(row => Number(row.dataset.value)) };
}

function buildQuiz(concept, mode = "read", onAnswer = () => {}) {
  const { quiz } = concept;
  const id = mode === "read" ? quiz.id : "review-" + quiz.id;
  const form = elem("form", "quiz");
  form.id = id;
  form.dataset.kind = quiz.type;
  form.dataset.quizId = quiz.id;
  const fields = elem("fieldset");
  const legend = rich(elem("legend"), quiz.prompt);
  const kind = elem("span", "quiz-kind", "Verifica · " + quizLabels[quiz.type]);
  fields.append(legend);
  let input;
  let ordering;
  if (quiz.type === "choice") {
    quiz.options.forEach((answer, index) => {
      const label = elem("label", "choice");
      const radio = elem("input");
      radio.type = "radio";
      radio.name = id + "-choice";
      radio.value = String(index);
      label.append(radio, rich(elem("span"), answer));
      fields.append(label);
    });
  } else if (quiz.type === "order") {
    ordering = buildOrder(quiz);
    fields.append(ordering.list);
  } else {
    input = elem("input");
    input.type = "text";
    input.autocomplete = "off";
    input.setAttribute("aria-label", "La tua risposta");
    input.spellcheck = false;
    if (quiz.type === "number") {
      input.inputMode = "decimal";
      input.placeholder = "Es. 0,5";
    }
    fields.append(input);
  }
  const actions = elem("div", "quiz-actions");
  const submit = button("Verifica la risposta");
  submit.type = "submit";
  const retry = button("Riprova");
  retry.hidden = true;
  const feedback = elem("p", "feedback");
  feedback.setAttribute("role", "status");
  feedback.hidden = true;
  actions.append(submit, retry);
  form.append(kind, fields, actions, feedback);

  form.addEventListener("submit", event => {
    event.preventDefault();
    let correct;
    if (quiz.type === "number") {
      const value = numberAnswer(input.value);
      if (Number.isFinite(value)) correct = Math.abs(value - quiz.answer) <= Math.max(quiz.tolerance, Number.EPSILON * 4 * Math.abs(quiz.answer));
    } else if (quiz.type === "fill") {
      const value = normalize(input.value, quiz.caseSensitive);
      if (value) correct = quiz.answer.some(answer => normalize(answer, quiz.caseSensitive) === value);
    } else if (quiz.type === "choice") {
      const checked = $("input:checked", fields);
      if (checked) correct = Number(checked.value) === quiz.answer;
    } else {
      correct = ordering.read().every((value, index) => value === quiz.answer[index]);
    }
    feedback.hidden = false;
    if (correct === undefined) {
      feedback.className = "feedback invalid";
      feedback.textContent = quiz.type === "number" ? "Inserisci un numero valido, per esempio 0,5 oppure 1/2." : "Inserisci o seleziona una risposta.";
      return;
    }
    progress[quiz.id] = correct ? "pass" : "retry";
    writeLocal(storageKey, JSON.stringify(progress));
    updateCounts();
    feedback.className = "feedback " + (correct ? "good" : "bad");
    feedback.replaceChildren(elem("strong", "", correct ? "Risposta corretta. " : "Risposta da ripassare. "), rich(elem("span"), quiz.why));
    fields.disabled = true;
    submit.disabled = true;
    retry.hidden = false;
    retry.focus();
    onAnswer();
  });
  retry.addEventListener("click", () => {
    form.reset();
    if (ordering) ordering.reset();
    fields.disabled = false;
    submit.disabled = false;
    retry.hidden = true;
    feedback.hidden = true;
    feedback.replaceChildren();
    (input ?? $("input, button:not([disabled])", fields) ?? submit).focus();
  });
  return form;
}

function updateCounts() {
  let pending = 0;
  let verified = 0;
  for (const ch of chapters) {
    const counts = { fresh: 0, retry: 0, pass: 0 };
    for (const { quiz } of ch.concepts) counts[progress[quiz.id] ?? "fresh"]++;
    for (const [key, value] of Object.entries(counts)) {
      $("#" + ch.id + ' [data-count="' + key + '"]').textContent = value;
    }
    pending += counts.fresh + counts.retry;
    verified += counts.pass;
    for (const { id, quiz } of ch.concepts) {
      $("#" + id + " .concept-status").textContent =
        { pass: "Verificata", retry: "Da ripassare" }[progress[quiz.id]] ?? "Da provare";
    }
  }
  $("#study-summary").textContent = verified + " di " + items.length + " nozioni verificate";
  $("#study-fill").style.width = (100 * verified / items.length) + "%";
  $("#review-count").textContent = pending;
}

function renderChapter(ch) {
  const section = elem("section", "chapter anchor");
  section.id = ch.id;
  const head = elem("div", "chapter-head");
  const heading = elem("h2", "", ch.title);
  heading.id = ch.id + "-title";
  section.setAttribute("aria-labelledby", heading.id);
  head.append(elem("span", "kicker", ch.number ? "Capitolo " + ch.number : "Prima di iniziare"), heading, paragraph(ch.summary));
  const counts = elem("div", "chapter-count");
  for (const [key, label] of Object.entries({ fresh: "da provare", retry: "da ripassare", pass: "verificate" })) {
    const item = elem("span");
    const number = elem("strong");
    number.dataset.count = key;
    item.append(number, " " + label);
    counts.append(item);
  }
  head.append(counts);
  section.append(head);
  const toc = elem("details", "chapter-toc");
  const subnav = elem("nav");
  subnav.setAttribute("aria-label", "Nozioni di " + ch.title);
  for (const concept of ch.concepts) subnav.append(link("#" + concept.id, concept.title));
  toc.append(elem("summary", "", "Nozioni del capitolo (" + ch.concepts.length + ")"), subnav);
  section.append(toc);
  for (const concept of ch.concepts) {
    const article = elem("article", "concept");
    article.id = concept.id;
    const title = elem("h3", "", concept.title);
    title.id = concept.id + "-title";
    article.setAttribute("aria-labelledby", title.id);
    const mainFormula = concept.formula ?? mainFormulas[concept.id];
    const context = { title: concept.title, symbols: mainFormula && Object.values(mainFormula.symbols) };
    const caption = formulaCaptions[concept.id] ?? [concept.title, concept.question];
    const interactiveFormula = mainFormula && formulaBox(mainFormula, ...caption);
    article.append(title, paragraph(concept.question, "concept-question", context));
    const definition = definitionBox(concept.definition, context, interactiveFormula);
    article.append(definition);
    article.append(callout("Intuizione", concept.intuition, "intuition", context));
    if (interactiveFormula && !definition.contains(interactiveFormula)) article.append(interactiveFormula);
    article.append(callout("Esempio", concept.example, "example", context));
    if (concept.note) article.append(callout("Nota sulle fonti", concept.note, "source-note", context));
    article.append(citations(ch, concept));
    if (concept.proof) {
      const proof = elem("details", "proof");
      proof.append(elem("summary", "", "Apri la dimostrazione"), paragraph(concept.proof, "", context));
      article.append(proof);
    }
    if (concept.demo) article.append(makeDemo(concept.demo));
    const status = elem("span", "concept-status");
    status.dataset.statusFor = concept.quiz.id;
    article.append(buildQuiz(concept), status);
    section.append(article);
  }
  return section;
}

function render() {
  const map = $("#course-map");
  const nav = $("#nav");
  nav.append(link("#mappa", "Mappa del corso"));
  for (const ch of chapters) {
    const item = elem("li");
    const card = link("#" + ch.id, "", "map-card");
    const tag = ch.number ? "Capitolo " + ch.number : "Preparazione";
    const dependency = ch.depends.length
      ? "Dopo " + ch.depends.map(id => byChapter.get(id).number || "prerequisiti").join(" · ")
      : "Base per l’intero percorso";
    card.append(elem("span", "map-kicker", tag), elem("strong", "", ch.title), elem("span", "", ch.subtitle), elem("span", "map-depends", dependency));
    item.append(card);
    map.append(item);
    const entry = link("#" + ch.id, "");
    entry.append(elem("span", "index-num", ch.number ? "0" + ch.number : "—"), elem("span", "", ch.title));
    nav.append(entry);
    const option = elem("option", "", ch.title);
    option.value = ch.id;
    $("#review-chapter").append(option);
    $("#chapters").append(renderChapter(ch));
  }
  nav.append(link("#ripasso", "Ripasso e formulario"), link("#fonti", "Fonti e criteri"));
  for (const [pdf, pages, role] of sources) {
    const row = elem("li", "", pdf + " · " + role + " (" + pages + " pagine)");
    $("#source-list").append(row);
  }
  const table = elem("table");
  const header = elem("tr");
  for (const label of ["Tema", "Relazione", "Quando usarla"]) {
    const cell = elem("th", "", label);
    cell.scope = "col";
    header.append(cell);
  }
  table.createTHead().append(header);
  const body = table.createTBody();
  for (const [title, relation, usage] of revision) {
    const tr = body.insertRow();
    tr.insertCell().textContent = title;
    const formulaCell = tr.insertCell();
    rich(formulaCell, relation);
    for (const node of $$(".math", formulaCell)) describeMath(node, title, usage);
    rich(tr.insertCell(), usage, { title });
  }
  $("#formula-sheet").append(table);
  updateCounts();
  drawCover($("#cover-plot"));
}

function bindReview() {
  let queue = [];
  let cursor = 0;
  const start = $("#review-start");
  const filter = $("#review-chapter");
  const next = $("#review-next");
  const region = $("#review-quiz");
  const meta = $("#review-meta");
  function show() {
    const item = queue[cursor];
    region.replaceChildren();
    next.hidden = true;
    if (!item) {
      meta.textContent = queue.length ? "Sessione terminata. Avvia di nuovo il ripasso per rivedere le domande ancora aperte." : "Non ci sono domande aperte per la selezione corrente.";
      start.focus();
      return;
    }
    const { ch, concept } = item;
    meta.textContent = "Domanda " + (cursor + 1) + " di " + queue.length + " · " + ch.title;
    const heading = elem("h4", "", concept.title);
    heading.tabIndex = -1;
    const quiz = buildQuiz(concept, "review", () => { next.hidden = false; });
    region.append(heading, quiz, link("#" + concept.id, "Rileggi la spiegazione"));
    heading.focus({ preventScroll: true });
  }
  start.addEventListener("click", () => {
    queue = items.filter(({ ch, concept }) => (!filter.value || filter.value === ch.id) && progress[concept.quiz.id] !== "pass");
    queue.sort((a, b) => Number(progress[b.concept.quiz.id] === "retry") - Number(progress[a.concept.quiz.id] === "retry"));
    cursor = 0;
    show();
  });
  next.addEventListener("click", () => { cursor++; show(); });
  filter.addEventListener("change", () => {
    queue = [];
    region.replaceChildren();
    meta.textContent = "";
    next.hidden = true;
  });
}

function bindNavigation() {
  const menu = $("#toggle-index");
  const sidebar = $("#sidebar");
  function setIndex(open) {
    sidebar.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
  }
  menu.addEventListener("click", () => setIndex(!sidebar.classList.contains("open")));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && sidebar.classList.contains("open")) {
      setIndex(false);
      menu.focus();
    }
  });
  document.addEventListener("pointerdown", event => {
    if (sidebar.classList.contains("open") && !sidebar.contains(event.target) && !menu.contains(event.target)) setIndex(false);
  });
  const navLinks = $$("#nav a");
  const anchors = navLinks.map(anchor => document.getElementById(anchor.hash.slice(1)));
  const reading = $("#reading-progress");
  let frame = null;
  function update() {
    frame = null;
    const maxScroll = document.documentElement.scrollHeight - innerHeight;
    const percent = maxScroll > 0 ? Math.round(Math.max(0, Math.min(1, scrollY / maxScroll)) * 100) : 0;
    reading.style.width = percent + "%";
    reading.setAttribute("aria-valuenow", String(percent));
    const boundary = $(".topbar").offsetHeight + 80;
    let section = 0;
    anchors.forEach((item, index) => { if (item.getBoundingClientRect().top <= boundary) section = index; });
    if (percent === 100) section = anchors.length - 1;
    navLinks.forEach((item, index) => {
      if (section === index) item.setAttribute("aria-current", "location");
      else item.removeAttribute("aria-current");
    });
  }
  function schedule() {
    if (frame === null) frame = requestAnimationFrame(update);
  }
  for (const anchor of navLinks) {
    anchor.addEventListener("click", () => {
      if (!sidebar.classList.contains("open")) return;
      setIndex(false);
      const target = document.querySelector(anchor.hash);
      const heading = $("h1, h2", target);
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    });
  }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  window.addEventListener("hashchange", schedule);
  new ResizeObserver(schedule).observe($("#main"));
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  schedule();
}

function bindTheme() {
  const theme = $("#theme");
  const media = matchMedia("(prefers-color-scheme: dark)");
  const current = () => readLocal(themeKey) ?? (media.matches ? "dark" : "light");
  function setTheme(value) {
    document.documentElement.dataset.theme = value;
    theme.setAttribute("aria-pressed", String(value === "dark"));
    theme.firstElementChild.textContent = value === "dark" ? "☀" : "☾";
    document.dispatchEvent(new Event("algfods-theme"));
  }
  setTheme(current());
  theme.addEventListener("click", () => {
    const value = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    writeLocal(themeKey, value);
    setTheme(value);
  });
  media.addEventListener("change", () => setTheme(current()));
}

render();
bindMathTooltips();
bindReview();
bindNavigation();
bindTheme();
