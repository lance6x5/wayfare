/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Motion: count-ups, the odometer wheels, bars that grow, staggered entrances,
// the car on the road, the burst of lane dashes and the chime. Each one checks
// prefers-reduced-motion and shows the final value at once when it's set.
import { h, svgEl } from "../app/dom.js";

/** @returns {boolean} */
export function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** @type {WeakMap<HTMLElement, number>} */
const counters = new WeakMap();

/**
 * Count from the last shown value to the new one (from zero the first time).
 * @param {HTMLElement} el
 * @param {number} to
 * @param {(n: number) => string} format
 * @param {number} [duration]
 */
export function countTo(el, to, format, duration = 900) {
  const previous = Number(el.dataset.value);
  const from = Number.isFinite(previous) ? previous : 0;
  el.dataset.value = String(to);
  const running = counters.get(el);
  if (running !== undefined) cancelAnimationFrame(running);
  if (reducedMotion() || from === to) {
    el.textContent = format(to);
    return;
  }
  const start = performance.now();
  /** @param {number} now */
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = format(from + (to - from) * eased);
    if (t < 1) counters.set(el, requestAnimationFrame(step));
    else counters.delete(el);
  };
  counters.set(el, requestAnimationFrame(step));
}

/**
 * A roll-over counter: each digit is a reel that turns into place.
 * Text without digits (commas, dots, spaces) is shown as it is.
 * @param {HTMLElement} el
 * @param {string} text
 */
export function odometer(el, text) {
  const mask = text.replace(/\d/g, "0");
  if (el.dataset.mask !== mask) {
    el.dataset.mask = mask;
    // Digits after the decimal mark sit on yellow wheels, like the tenths
    // wheel of a car's odometer.
    const decimalAt = text.lastIndexOf(decimalMark());
    const reels = [...text].map((ch, i) =>
      /\d/.test(ch)
        ? h("span", { className: decimalAt >= 0 && i > decimalAt ? "reel tenths" : "reel", "aria-hidden": "true" }, h("span", { className: "reel-strip" }, ...[..."0123456789"].map((d) => h("span", {}, d))))
        : h("span", { className: i === decimalAt ? "odo-sep odo-point" : "odo-sep", "aria-hidden": "true" }, ch),
    );
    el.replaceChildren(h("span", { className: "visually-hidden" }, text), ...reels);
  } else {
    const label = el.querySelector(".visually-hidden");
    if (label) label.textContent = text;
  }
  const strips = el.querySelectorAll(".reel-strip");
  let i = 0;
  for (const ch of text) {
    if (!/\d/.test(ch)) continue;
    const strip = strips[i++];
    if (strip instanceof HTMLElement) strip.style.setProperty("--d", ch);
  }
}

/** The reader's decimal mark, as formatNumber writes it. */
function decimalMark() {
  return new Intl.NumberFormat().formatToParts(1.5).find((p) => p.type === "decimal")?.value ?? ".";
}

/**
 * Build the bars once, then let their heights transition to each new value.
 * @param {HTMLElement} container
 * @param {{ label: string, value: number, text: string }[]} columns
 */
export function bars(container, columns) {
  const max = Math.max(...columns.map((c) => c.value), 0);
  if (container.childElementCount !== columns.length) {
    container.replaceChildren(
      ...columns.map((c, i) => {
        const fill = h("div", { className: "bar-fill" });
        fill.style.setProperty("--h", "0");
        fill.style.setProperty("--delay", `${i * 45}ms`);
        return h("div", { className: "bar" }, h("span", { className: "bar-value" }), h("div", { className: "bar-track" }, fill), h("span", { className: "bar-label" }, c.label));
      }),
    );
    // Force a style pass so the first real height is a transition from zero.
    void container.offsetWidth;
  }
  columns.forEach((c, i) => {
    const bar = container.children[i];
    const fill = bar?.querySelector(".bar-fill");
    const valueEl = bar?.querySelector(".bar-value");
    if (fill instanceof HTMLElement) fill.style.setProperty("--h", String(max > 0 ? (c.value / max) * 100 : 0));
    if (valueEl) valueEl.textContent = c.text;
    if (bar instanceof HTMLElement) bar.setAttribute("aria-label", `${c.label}: ${c.text}`);
  });
}

/**
 * Give each item a staggered entrance, in order.
 * @param {HTMLElement[]} items
 */
export function stagger(items) {
  items.forEach((el, i) => {
    el.classList.add("stagger-in");
    el.style.setProperty("--i", String(Math.min(i, 14)));
  });
}

/**
 * Replay a short highlight on an element (e.g. when a total changes).
 * @param {HTMLElement} el
 */
export function pulse(el) {
  el.classList.remove("pulse");
  void el.offsetWidth;
  el.classList.add("pulse");
}

/**
 * A small car drives along a lane-marked road at the bottom of the screen
 * after a save.
 */
export function carRun() {
  if (reducedMotion()) return;
  const car = svgEl("svg", { viewBox: "0 0 64 32", class: "car", "aria-hidden": "true", focusable: "false" }, [
    svgEl("path", { d: "M58 17l6-2v6l-6-1z", class: "car-beam" }),
    svgEl("path", { d: "M4 23V18l6-7h26l9 7h9q4 0 4 4v1z", class: "car-body" }),
    svgEl("path", { d: "M13 13h9v5H9z", class: "car-glass" }),
    svgEl("path", { d: "M25 13h10l6 5H25z", class: "car-glass" }),
    svgEl("circle", { cx: "16", cy: "24", r: "4.5", class: "car-wheel" }),
    svgEl("circle", { cx: "47", cy: "24", r: "4.5", class: "car-wheel" }),
  ]);
  const stage = h("div", { className: "car-stage", "aria-hidden": "true" }, car);
  document.body.append(stage);
  setTimeout(() => stage.remove(), 1800);
}

/**
 * A short particle burst from the top middle of the screen.
 */
export function burst() {
  if (reducedMotion()) return;
  const canvas = h("canvas", { className: "confetti", "aria-hidden": "true" });
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }
  // Lane-marking dashes in the road-sign colours of the current theme.
  const css = getComputedStyle(document.documentElement);
  const colours = ["--sign-yellow", "--sign-green", "--sign-blue", "--sign-orange", "--ink"]
    .map((name) => css.getPropertyValue(name).trim())
    .filter(Boolean);
  if (!colours.length) colours.push("currentColor");
  const particles = Array.from({ length: 110 }, () => ({
    x: canvas.width / 2,
    y: canvas.height * 0.3,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 12 - 3,
    spin: Math.random() * Math.PI,
    size: 5 + Math.random() * 5,
    colour: colours[Math.floor(Math.random() * colours.length)],
  }));
  const start = performance.now();
  /** @param {number} now */
  const frame = (now) => {
    const t = now - start;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of particles) {
      p.vy += 0.35;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.spin += 0.2;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t / 1600);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.fillStyle = p.colour;
      ctx.fillRect(-p.size, -p.size / 5, p.size * 2, p.size / 2.5);
      ctx.restore();
    }
    if (t < 1600) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}

/** Two soft notes. Only called when the person has turned sound on. */
/** @type {AudioContext | null} */
let audioCtx = null;

export function chime() {
  try {
    const Ctx = window.AudioContext ?? /** @type {typeof AudioContext | undefined} */ (/** @type {any} */ (window).webkitAudioContext);
    if (!Ctx) return;
    audioCtx ??= new Ctx();
    const ctx = audioCtx;
    const t0 = ctx.currentTime;
    for (const [freq, delay] of /** @type {[number, number][]} */ ([[659.25, 0], [987.77, 0.14]])) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0 + delay);
      gain.gain.exponentialRampToValueAtTime(0.1, t0 + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + 0.6);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + delay);
      osc.stop(t0 + delay + 0.65);
    }
  } catch {
    // No audio on this device: the celebration still shows.
  }
}

/**
 * Run a view change inside the View Transitions API where the browser has it,
 * otherwise just run it (the CSS fade covers the rest).
 * @param {() => void} change
 */
export function withViewTransition(change) {
  const doc = /** @type {Document & { startViewTransition?: (cb: () => void) => unknown }} */ (document);
  if (typeof doc.startViewTransition === "function" && !reducedMotion()) doc.startViewTransition(change);
  else change();
}
