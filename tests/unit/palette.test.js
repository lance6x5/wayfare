/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const css = fs.readFileSync(path.join(ROOT, "src", "ui", "styles.css"), "utf8");

/**
 * The custom properties declared in the block that starts with `selector`.
 * @param {string} selector
 * @returns {Record<string, string>}
 */
function palette(selector) {
  const start = css.indexOf(selector);
  assert.ok(start >= 0, `${selector} block exists`);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})\s*;/g)].map((m) => [m[1], m[2]]));
}

/** @param {string} hex */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (/** @type {number} */ c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * @param {string} a
 * @param {string} b
 */
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const themes = {
  light: palette(":root,\n:root[data-theme=\"light\"]"),
  dark: palette(":root[data-theme=\"dark\"]"),
};

for (const [name, p] of Object.entries(themes)) {
  test(`${name} theme: text meets WCAG AA (4.5:1)`, () => {
    const pairs = [
      ["ink", "bg"], ["ink", "surface"], ["ink", "surface-2"],
      ["muted", "bg"], ["muted", "surface"], ["muted", "surface-2"],
      ["accent-ink", "accent"], ["danger", "surface"], ["danger", "danger-soft"],
      ["toast-ink", "toast-bg"], ["ink", "accent-soft"], ["ink", "accent-soft"],
    ];
    for (const [fg, bg] of pairs) {
      const ratio = contrast(p[fg], p[bg]);
      assert.ok(ratio >= 4.5, `${fg} on ${bg} is ${ratio.toFixed(2)}:1`);
    }
  });

  test(`${name} theme: borders, focus rings and the accent meet 3:1 against their background`, () => {
    for (const [fg, bg] of [["field-line", "surface"], ["focus", "surface"], ["accent", "surface"], ["accent", "bg"]]) {
      const ratio = contrast(p[fg], p[bg]);
      assert.ok(ratio >= 3, `${fg} on ${bg} is ${ratio.toFixed(2)}:1`);
    }
  });
}

test("the stylesheet declares both themes and the reduced-motion and print rules", () => {
  assert.match(css, /prefers-color-scheme: dark/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /@media print/);
  assert.match(css, /min-height: 44px/);
});
