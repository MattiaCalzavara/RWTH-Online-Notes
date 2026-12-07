(() => {
  const formats = {
    choice: "Scelta multipla",
    fill: "Completamento",
    number: "Risposta numerica",
    order: "Ordinamento"
  };
  const labels = { pass: "Verificata", retry: "Da ripassare", fresh: "Da provare" };
  const choice = (topic, prompt, options, answer, explanation) => ({ topic, type: "choice", prompt, options, answer, explanation });
  const fill = (topic, prompt, answer, explanation) => ({ topic, type: "fill", prompt, answer, explanation });
  const numeric = (topic, prompt, answer, explanation, tolerance = 0) => ({ topic, type: "number", prompt, answer, explanation, tolerance });
  const order = (topic, prompt, options, answer, explanation) => ({ topic, type: "order", prompt, options, answer, explanation });

  function node(tag, value, className) {
    const element = document.createElement(tag);
    if (value) element.textContent = value;
    if (className) element.className = className;
    return element;
  }

  function button(label, action) {
    const control = node("button", label);
    control.type = "button";
    if (action) control.addEventListener("click", action);
    return control;
  }

  function link(label, href) {
    const anchor = node("a", label);
    anchor.href = href;
    return anchor;
  }

  const normalize = value => value.normalize("NFKC").replace(/\s+/gu, "").toLocaleLowerCase("it");

  function numberAnswer(value) {
    const cleaned = value.trim().replaceAll("−", "-").replaceAll(",", ".");
    const decimal = "[+-]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)(?:e[+-]?[0-9]+)?";
    const match = cleaned.match(new RegExp("^(" + decimal + ")(?:\\s*/\\s*(" + decimal + "))?$", "i"));
    if (!match) return NaN;
    return match[2] === undefined ? Number(match[1]) : Number(match[1]) / Number(match[2]);
  }

  function buildOrder(quiz, fields) {
    const list = node("ol", "", "study-order");
    fields.append(list);
    const rows = quiz.options.map((option, index) => {
      const row = node("li");
      row.dataset.value = index;
      const up = button("↑", () => move(row, up, -1));
      const down = button("↓", () => move(row, down, 1));
      up.setAttribute("aria-label", "Sposta su: " + option);
      down.setAttribute("aria-label", "Sposta giù: " + option);
      row.append(node("span", option), up, down);
      return row;
    });
    if (quiz.answer.every((index, position) => index === position)) rows.push(rows.shift());

    function update() {
      for (const row of list.children) {
        row.children[1].disabled = !row.previousElementSibling;
        row.children[2].disabled = !row.nextElementSibling;
      }
    }

    function move(row, control, direction) {
      const neighbor = direction < 0 ? row.previousElementSibling : row.nextElementSibling;
      if (!neighbor) return;
      if (direction < 0) neighbor.before(row);
      else neighbor.after(row);
      update();
      (control.disabled ? row.children[direction < 0 ? 2 : 1] : control).focus();
    }

    function reset() {
      list.replaceChildren(...rows);
      update();
    }

    reset();
    return { reset, read: () => [...list.children].map(row => Number(row.dataset.value)) };
  }

  function buildQuiz(quiz, onAnswer) {
    const form = node("form", "", "study-form");
    form.dataset.quizType = quiz.type;
    form.dataset.topic = quiz.topic;
    const fields = node("fieldset");
    fields.append(node("legend", quiz.prompt));
    let readAnswer;
    let resetOrder;

    if (quiz.type === "choice") {
      quiz.options.forEach((option, index) => {
        const radio = node("input");
        radio.type = "radio";
        radio.name = "answer";
        radio.value = index;
        const label = node("label", "", "study-choice");
        label.append(radio, node("span", option));
        fields.append(label);
      });
      readAnswer = () => {
        const selected = fields.querySelector("input:checked");
        return selected ? Number(selected.value) === quiz.answer : undefined;
      };
    } else if (quiz.type === "order") {
      fields.append(node("p", "Usa i pulsanti ↑ e ↓ per spostare i passaggi.", "study-order-help"));
      const ordering = buildOrder(quiz, fields);
      resetOrder = ordering.reset;
      readAnswer = () => ordering.read().every((index, position) => index === quiz.answer[position]);
    } else {
      const input = node("input");
      input.type = "text";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.setAttribute("aria-label", "La tua risposta");
      fields.append(input);
      if (quiz.type === "number") {
        input.inputMode = "decimal";
        readAnswer = () => {
          const value = numberAnswer(input.value);
          const tolerance = Math.max(quiz.tolerance, Number.EPSILON * 4 * Math.abs(quiz.answer));
          return Number.isFinite(value) ? Math.abs(value - quiz.answer) <= tolerance : undefined;
        };
      } else {
        readAnswer = () => {
          const value = normalize(input.value);
          return value ? quiz.answer.some(answer => normalize(answer) === value) : undefined;
        };
      }
    }

    const submit = node("button", "Verifica la risposta", "study-primary");
    submit.type = "submit";
    const feedback = node("p", "", "study-feedback");
    feedback.setAttribute("role", "status");
    const retry = button("Riprova", () => {
      form.reset();
      resetOrder?.();
      feedback.replaceChildren();
      delete feedback.dataset.result;
      retry.hidden = true;
      fields.disabled = false;
      submit.disabled = false;
      fields.querySelector("input, button:not(:disabled)").focus();
    });
    retry.hidden = true;
    const actions = node("div", "", "study-controls");
    actions.append(submit, retry);
    form.append(fields, actions, feedback);

    form.addEventListener("submit", event => {
      event.preventDefault();
      const correct = readAnswer();
      if (correct === undefined) {
        feedback.dataset.result = "invalid";
        feedback.textContent = quiz.type === "number"
          ? "Inserisci un numero valido, per esempio 0,5 oppure 1/2."
          : "Inserisci o seleziona una risposta.";
        return;
      }
      const result = correct ? "pass" : "retry";
      feedback.dataset.result = result;
      feedback.replaceChildren(node("strong", correct ? "Risposta corretta. " : "Risposta da ripassare. "), quiz.explanation);
      fields.disabled = true;
      submit.disabled = true;
      retry.hidden = false;
      retry.focus({ preventScroll: true });
      onAnswer(result);
    });
    return form;
  }

  function mount(course, chapters) {
    const overview = document.querySelector("[data-study-overview]");
    const review = document.querySelector("[data-study-review]");
    const prefix = "rwth-study:" + course + ":";
    const progress = new Map();
    const items = [];
    let storage;
    try { storage = window.localStorage; } catch { /* Storage is optional. */ }

    const summary = node("span");
    const warning = node("span", "I progressi si conservano per questa sessione.", "study-warning");
    warning.hidden = Boolean(storage);
    if (overview && review) {
      overview.append(summary, link("Vai al ripasso", "#" + review.id), warning);
      overview.hidden = false;
    }

    const filter = node("select");
    filter.id = "study-chapter-filter";
    filter.append(new Option("Tutti i capitoli", ""));
    for (const [chapter, quizzes, page] of chapters) {
      const heading = document.getElementById(chapter);
      const title = page?.title || (heading && (heading.dataset.short || heading.dataset.toc || heading.textContent));
      if (review && title) filter.append(new Option(title, chapter));
      for (const quiz of quizzes) {
        const anchor = document.getElementById(quiz.topic);
        if (!anchor && !(review && page)) continue;
        let saved;
        try { saved = storage?.getItem(prefix + quiz.topic); }
        catch { warning.hidden = false; }
        if (saved === "pass" || saved === "retry") progress.set(quiz.topic, saved);

        const href = (page?.href || "") + "#" + quiz.topic;
        let badge;
        if (anchor) {
          const details = node("details", "", "study-check");
          const header = node("summary", "Verifica · " + formats[quiz.type]);
          badge = node("span", "", "study-state");
          header.append(badge);
          details.append(header, buildQuiz(quiz, result => save(quiz, result)));
          let end = anchor;
          if (anchor.matches("h1, h2, h3")) {
            while (end.nextElementSibling && !end.nextElementSibling.matches("h1, h2, h3, [data-study-review]")) {
              end = end.nextElementSibling;
            }
          } else {
            while (end.nextElementSibling?.matches("details.proof, .intuition")) {
              end = end.nextElementSibling;
            }
          }
          end.after(details);
        }
        items.push({ quiz, chapter, href, badge });
      }
    }
    if (items.every(item => item.badge)) {
      items.sort((a, b) => a.badge.compareDocumentPosition(b.badge) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    }

    function save(quiz, result) {
      progress.set(quiz.topic, result);
      try { storage?.setItem(prefix + quiz.topic, result); }
      catch { warning.hidden = false; }
      update();
    }

    const label = node("label", "Capitolo");
    label.htmlFor = filter.id;
    const controls = node("div", "", "study-controls");
    const reviewSummary = node("p", "", "study-totals");
    const region = node("div", "", "study-review-question");
    const start = button("Inizia il ripasso", () => {
      const pending = selectedItems().filter(({ quiz }) => progress.get(quiz.topic) !== "pass");
      queue = pending.filter(({ quiz }) => progress.get(quiz.topic) === "retry")
        .concat(pending.filter(({ quiz }) => !progress.has(quiz.topic)));
      showNext();
    });
    start.className = "study-primary";
    let queue = [];

    function selectedItems() {
      return items.filter(item => !filter.value || item.chapter === filter.value);
    }

    function update() {
      for (const { quiz, badge } of items) {
        if (!badge) continue;
        const state = progress.get(quiz.topic) || "fresh";
        badge.textContent = labels[state];
        badge.dataset.state = state;
      }
      const passed = items.filter(({ quiz }) => progress.get(quiz.topic) === "pass").length;
      summary.textContent = `${passed} su ${items.length} verifiche superate`;
      const selected = selectedItems();
      const done = selected.filter(({ quiz }) => progress.get(quiz.topic) === "pass").length;
      const errors = selected.filter(({ quiz }) => progress.get(quiz.topic) === "retry").length;
      reviewSummary.textContent = `${done} superate · ${errors} da ripassare · ${selected.length - done - errors} da provare`;
    }

    function showNext() {
      const item = queue.find(({ quiz }) => progress.get(quiz.topic) !== "pass");
      if (!item) {
        const message = selectedItems().every(({ quiz }) => progress.get(quiz.topic) === "pass")
          ? "Hai superato tutte le verifiche della selezione."
          : "Hai concluso il giro. Avvia un nuovo ripasso per riprovare le domande rimaste.";
        const status = node("p", message);
        status.tabIndex = -1;
        region.replaceChildren(status);
        status.focus();
        start.textContent = "Inizia il ripasso";
        return;
      }
      queue = queue.slice(queue.indexOf(item) + 1);
      start.textContent = "Ricomincia il ripasso";
      const next = button("Domanda successiva", showNext);
      next.hidden = true;
      const kind = node("p", formats[item.quiz.type], "study-format");
      kind.tabIndex = -1;
      const form = buildQuiz(item.quiz, result => {
        save(item.quiz, result);
        next.hidden = false;
      });
      const navigation = node("div", "", "study-controls");
      navigation.append(link("Rileggi la spiegazione", item.href), next);
      region.replaceChildren(kind, form, navigation);
      kind.focus();
    }

    filter.addEventListener("change", () => {
      queue = [];
      region.replaceChildren();
      start.textContent = "Inizia il ripasso";
      update();
    });
    window.addEventListener("storage", event => {
      if (event.storageArea !== storage) return;
      if (event.key === null) progress.clear();
      else if (event.key.startsWith(prefix)) {
        const topic = event.key.slice(prefix.length);
        if (event.newValue === "pass" || event.newValue === "retry") progress.set(topic, event.newValue);
        else progress.delete(topic);
      } else return;
      update();
    });
    if (review) {
      controls.append(label, filter, start);
      review.append(controls, reviewSummary, region);
      review.hidden = false;
    }
    update();
  }

  window.studyQuizzes = { mount, choice, fill, numeric, order };
})();
