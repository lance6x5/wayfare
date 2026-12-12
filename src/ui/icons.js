/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Inline SVG icons on one 24px grid with a 2px stroke, plus the route shield
// used for favourite routes. Icons are decorative (aria-hidden); the text
// next to them carries the meaning.
import { h, svgEl } from "../app/dom.js";

/** Path data for each icon. Every shape is stroked, none filled. */
const PATHS = {
  log: ["M4 20h4L19 9l-4-4L4 16v4z", "M14 6l4 4"],
  year: ["M4 6h16v14H4z", "M4 10h16", "M8 3v5", "M16 3v5"],
  vehicles: ["M3 16v-4l2.5-5h13L21 12v4", "M3 12h18", "M9 16h6", "M7 18.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z", "M17 18.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"],
  report: ["M6 3h9l4 4v14H6z", "M14 3v5h5", "M9 13h7", "M9 17h7"],
  data: ["M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3z", "M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6", "M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"],
  sun: ["M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M12 2v2", "M12 20v2", "M4.9 4.9l1.4 1.4", "M17.7 17.7l1.4 1.4", "M2 12h2", "M20 12h2", "M4.9 19.1l1.4-1.4", "M17.7 6.3l1.4-1.4"],
  moon: ["M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"],
  auto: ["M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z", "M12 4v16", "M12 8h4", "M12 12h6", "M12 16h4"],
  soundOn: ["M4 9h4l5-4v14l-5-4H4z", "M16.5 9a4 4 0 0 1 0 6", "M19 6.5a7.5 7.5 0 0 1 0 11"],
  soundOff: ["M4 9h4l5-4v14l-5-4H4z", "M16 9.5l5 5", "M21 9.5l-5 5"],
  check: ["M5 12.5l4.5 4.5L19 7"],
  edit: ["M4 20h4L19 9l-4-4L4 16v4z"],
  trash: ["M4 7h16", "M9 7V4h6v3", "M6.5 7l1 13h9l1-13", "M10 11v5", "M14 11v5"],
  close: ["M6 6l12 12", "M18 6L6 18"],
  print: ["M7 9V3h10v6", "M5 17H3V9h18v8h-2", "M7 14h10v7H7z"],
  download: ["M12 4v11", "M7 10l5 5 5-5", "M5 20h14"],
  plus: ["M12 5v14", "M5 12h14"],
  arrow: ["M4 12h15", "M13 6l6 6-6 6"],
  star: ["M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"],
};

/** @typedef {keyof typeof PATHS} IconName */

/**
 * @param {IconName} name
 * @param {string} [extraClass]
 * @returns {SVGElement}
 */
export function icon(name, extraClass = "") {
  return svgEl(
    "svg",
    { viewBox: "0 0 24 24", class: `icon ${extraClass}`.trim(), "aria-hidden": "true", focusable: "false", "data-icon": name },
    PATHS[name].map((d) => svgEl("path", { d })),
  );
}

/**
 * Button contents: an icon and a text label that can be changed later.
 * @param {IconName} name
 * @param {string} text
 * @returns {[SVGElement, HTMLSpanElement]}
 */
export function iconLabel(name, text) {
  return [icon(name), h("span", { className: "btn-label" }, text)];
}

/**
 * Change a button's label without removing its icon.
 * @param {HTMLElement} btn
 * @param {string} text
 */
export function setLabel(btn, text) {
  const label = btn.querySelector(".btn-label");
  if (label) label.textContent = text;
  else btn.textContent = text;
}

/**
 * Swap the icon inside a button or link.
 * @param {HTMLElement} el
 * @param {IconName} name
 */
export function setIcon(el, name) {
  const current = el.querySelector("svg.icon");
  if (current?.getAttribute("data-icon") === name) return;
  const next = icon(name);
  if (current) current.replaceWith(next);
  else el.prepend(next);
}

/**
 * A route shield (sign blue, reflective white border and number), drawn for
 * each favourite route.
 * @param {string} label  one to three characters
 * @returns {SVGElement}
 */
export function routeShield(label) {
  const text = svgEl("text", { x: "20", y: "27", class: "shield-num", "text-anchor": "middle" });
  text.textContent = label;
  return svgEl("svg", { viewBox: "0 0 40 44", class: "shield", "aria-hidden": "true", focusable: "false" }, [
    svgEl("path", { class: "shield-plate", d: "M4 3.5C11 6.5 29 6.5 36 3.5c3.2 11.5 2.6 24-16 37C1.4 27.5.8 15 4 3.5z" }),
    svgEl("path", { class: "shield-rim", d: "M6.6 7c7 2.2 19.8 2.2 26.8 0 2 9.6.6 19.8-13.4 30.2C6 26.8 4.6 16.6 6.6 7z" }),
    text,
  ]);
}

/**
 * A distance marker post, like the small plates beside a motorway: the unit
 * on top and the distance below. Decorative; the trip's text gives the
 * exact figure.
 * @param {string} distance  already formatted
 * @param {string} unit      "mi", "km" or ""
 * @returns {HTMLSpanElement}
 */
export function distanceMarker(distance, unit) {
  return h("span", { className: "km-marker", "aria-hidden": "true" },
    h("span", { className: "km-unit" }, unit || "dist"),
    h("span", { className: "km-num" }, distance),
  );
}

/**
 * A trip's route as a destination sign reads: From, an arrow, To. The arrow
 * is spoken as "to".
 * @param {string} from
 * @param {string} to
 * @returns {HTMLParagraphElement}
 */
export function routeTitle(from, to) {
  return h("p", { className: "trip-title" },
    h("span", {}, from),
    icon("arrow", "route-arrow"),
    h("span", { className: "visually-hidden" }, " to "),
    h("span", {}, to),
  );
}
