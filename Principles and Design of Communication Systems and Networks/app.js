(() => {
  const byId = id => document.getElementById(id);
  const format = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });
  const number = value => format.format(value);

  if (window.katex) {
    for (const element of document.querySelectorAll("[data-math]")) {
      window.katex.render(element.textContent.trim(), element, {
        displayMode: element.dataset.math === "display",
        throwOnError: false
      });
    }
  }

  function range(id, unit) {
    const input = byId(id);
    const output = document.querySelector('output[for="' + id + '"]');
    function read() {
      const value = input.valueAsNumber;
      output.value = number(value) + " " + unit;
      input.setAttribute("aria-valuetext", output.value);
      return value;
    }
    return read;
  }

  const bandwidth = range("capacity-band", "MHz");
  const snr = range("capacity-snr", "dB");
  function showCapacity() {
    const band = bandwidth();
    const ratio = 10 ** (snr() / 10);
    const efficiency = Math.log2(1 + ratio);
    byId("capacity-result").textContent =
      number(band * efficiency) + " Mbit/s di capacità · " + number(efficiency) + " bit/s/Hz";
  }
  byId("demo-capacita").addEventListener("input", showCapacity);
  showCapacity();

  const distance = range("link-distance", "km");
  const frequency = range("link-frequency", "GHz");
  const power = range("link-power", "dBm");
  const rate = range("link-rate", "Mbit/s");
  const linkResult = byId("link-result");
  function showLinkBudget() {
    const distanceMetres = distance() * 1e3;
    const carrierHertz = frequency() * 1e9;
    const transmitPower = power();
    const bitsPerSecond = rate() * 1e6;
    const lightSpeed = 299_792_458;
    const pathLoss = 20 * Math.log10(4 * Math.PI * distanceMetres * carrierHertz / lightSpeed);
    const receivedPower = transmitPower + 6 + 4 - 2 - pathLoss;
    const sensitivity = -174 + 6 + 10 * Math.log10(bitsPerSecond) + 7;
    const margin = receivedPower - sensitivity;

    linkResult.dataset.negative = String(margin < 0);
    linkResult.textContent = "Perdita " + number(pathLoss) + " dB · Ricezione " + number(receivedPower)
      + " dBm · Sensibilità " + number(sensitivity) + " dBm · Margine " + number(margin) + " dB";
  }
  byId("demo-link").addEventListener("input", showLinkBudget);
  showLinkBudget();

  const hamming = byId("demo-hamming");
  const dataBits = [...hamming.querySelectorAll('input[type="checkbox"]')];
  const dataPositions = [3, 5, 6, 7];
  const checkPositions = [1, 2, 4];
  const syndrome = bits => bits.reduce((value, bit, index) => bit ? value ^ (index + 1) : value, 0);

  function showHamming() {
    const sent = Array(7).fill(0);
    dataPositions.forEach((position, index) => { sent[position - 1] = Number(dataBits[index].checked); });
    const dataSyndrome = syndrome(sent);
    for (const position of checkPositions) sent[position - 1] = Number(Boolean(dataSyndrome & position));

    const received = [...sent];
    const error = Number(byId("hamming-error").value);
    if (error) received[error - 1] ^= 1;
    const correction = syndrome(received);
    const corrected = [...received];
    if (correction) corrected[correction - 1] ^= 1;
    const decoded = dataPositions.map(position => corrected[position - 1]).join("");

    byId("hamming-sent").textContent = sent.join("");
    byId("hamming-received").textContent = received.join("");
    byId("hamming-corrected").textContent = corrected.join("");
    const binary = correction.toString(2).padStart(3, "0");
    const decision = correction ? "inverti la posizione " + correction : "nessuna correzione";
    byId("hamming-result").textContent = "Sindrome " + binary + " · " + decision + " · Dati " + decoded;
  }
  hamming.addEventListener("change", showHamming);
  showHamming();

  const qam = byId("demo-qam");
  const canvas = byId("qam-plot");
  const context = canvas.getContext("2d");
  const phaseAngle = range("qam-phase", "°");
  const symbolDrift = range("qam-drift", "°");
  function constellation(size) {
    const side = Math.sqrt(size);
    const scale = Math.sqrt(2 * (size - 1) / 3);
    const levels = Array.from({ length: side }, (_, index) => (2 * index - side + 1) / scale);
    return levels.flatMap(i => levels.map(q => [i, q]));
  }

  function nearestPoint(i, q, points) {
    let nearest;
    let closest = Infinity;
    for (const point of points) {
      const squaredDistance = (i - point[0]) ** 2 + (q - point[1]) ** 2;
      if (squaredDistance < closest) {
        nearest = point;
        closest = squaredDistance;
      }
    }
    return nearest;
  }

  function drawAxes(color) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    const middle = canvas.width / 2;
    const inset = 23;

    context.beginPath();
    context.moveTo(inset, middle);
    context.lineTo(canvas.width - inset, middle);
    context.moveTo(middle, canvas.height - inset);
    context.lineTo(middle, inset);
    context.strokeStyle = color("--line");
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = color("--ink-soft");
    context.font = "700 15px system-ui";
    context.fillText("I", canvas.width - inset + 4, middle + 5);
    context.fillText("Q", middle - 5, inset - 6);
  }

  function showConstellation() {
    const points = constellation(Number(byId("qam-order").value));
    const initialPhase = phaseAngle();
    const drift = symbolDrift();
    const style = getComputedStyle(canvas);
    const color = name => style.getPropertyValue(name).trim();
    const middle = canvas.width / 2;
    const units = (middle - 25) / 1.85;
    if (context) drawAxes(color);

    for (const [i, q] of points) {
      if (!context) break;
      context.beginPath();
      context.arc(middle + units * i, middle - units * q, 5.5, 0, 2 * Math.PI);
      context.strokeStyle = color("--ink-soft");
      context.stroke();
    }

    let errors = 0;
    points.forEach((sent, index) => {
      const [i, q] = sent;
      const angle = (initialPhase + index * drift) * Math.PI / 180;
      const observedI = i * Math.cos(angle) - q * Math.sin(angle);
      const observedQ = i * Math.sin(angle) + q * Math.cos(angle);
      const wrong = nearestPoint(observedI, observedQ, points) !== sent;
      if (wrong) errors += 1;
      if (!context) return;

      const x = middle + units * observedI;
      const y = middle - units * observedQ;
      context.beginPath();
      if (wrong) {
        context.moveTo(x - 3.5, y - 3.5);
        context.lineTo(x + 3.5, y + 3.5);
        context.moveTo(x + 3.5, y - 3.5);
        context.lineTo(x - 3.5, y + 3.5);
        context.strokeStyle = color("--red");
        context.stroke();
      } else {
        context.arc(x, y, 3.5, 0, 2 * Math.PI);
        context.fillStyle = color("--accent");
        context.fill();
      }
    });

    byId("qam-result").textContent = Math.log2(points.length) + " bit per simbolo · "
      + errors + " decisioni errate su " + points.length;
    byId("qam-result").dataset.negative = String(errors > 0);
  }

  qam.addEventListener("input", showConstellation);
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", showConstellation);
  showConstellation();
})();
