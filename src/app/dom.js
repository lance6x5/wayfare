/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Small DOM helpers. Text always goes in with textContent (never innerHTML),
// so names and notes typed by the person can't inject markup.

/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {Record<string, unknown>} [attrs]
 * @param {...unknown} children  nodes, text, or false/null (skipped)
 * @returns {HTMLElementTagNameMap[K]}
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "className") el.className = String(value);
    else if (key === "value" || key === "checked" || key === "disabled") /** @type {any} */ (el)[key] = value;
    else if (key.startsWith("on") && typeof value === "function") el.addEventListener(key.slice(2), /** @type {EventListener} */ (value));
    else if (key === "dataset" && typeof value === "object") Object.assign(el.dataset, value);
    else el.setAttribute(key, value === true ? "" : String(value));
  }
  for (const child of /** @type {unknown[]} */ (children).flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

/**
 * The element children of a node, typed as HTMLElements.
 * @param {Element} parent
 * @returns {HTMLElement[]}
 */
export function childElements(parent) {
  return /** @type {HTMLElement[]} */ ([...parent.children]);
}

/**
 * An SVG element. Children are optional.
 * @param {string} tag
 * @param {Record<string, string>} [attrs]
 * @param {SVGElement[]} [children]
 * @returns {SVGElement}
 */
export function svgEl(tag, attrs = {}, children = []) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...children);
  return el;
}

/**
 * Save text as a file the person can keep. The object URL is released after
 * the download has started.
 * @param {string} filename
 * @param {string} text
 * @param {string} [type]
 */
export function downloadText(filename, text, type = "text/plain;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h("a", { href: url, download: filename, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Replace the children of an element with a message for an empty list.
 * @param {string} text
 * @param {...Node} extra
 */
export function emptyState(text, ...extra) {
  return h("div", { className: "empty-state" }, h("p", {}, text), ...extra);
}
