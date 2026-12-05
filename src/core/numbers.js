/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Number helpers: rounding to cents and reading numbers typed into forms.

/**
 * Round to 2 decimal places, halves away from zero. Works on the decimal
 * representation (1.005 becomes 1.01), not on binary floating-point noise.
 * @param {number} n
 * @returns {number}
 */
export function round2(n) {
  const sign = n < 0 ? -1 : 1;
  const cents = Math.round(Number((Math.abs(n) * 100).toPrecision(13)));
  return cents === 0 ? 0 : (sign * cents) / 100;
}

/**
 * Read a decimal number the way people type it: "12", "12.5", ".5", or
 * thousands separators like "1,234.5". Anything else (letters, "1e5",
 * signs, empty text) is null.
 * @param {unknown} text
 * @returns {number | null}
 */
export function parseDecimal(text) {
  if (typeof text !== "string") return null;
  const t = text.trim();
  let plain = t;
  if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(t)) plain = t.replace(/,/g, "");
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(plain)) return null;
  const n = Number(plain);
  return Number.isFinite(n) ? n : null;
}

/**
 * Format a number with a fixed number of decimals, using the reader's locale.
 * @param {number} n
 * @param {number} [digits]
 * @returns {string}
 */
export function formatNumber(n, digits = 2) {
  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);
}

/** @param {unknown} n @returns {n is number} */
export function isNonNegativeNumber(n) {
  return typeof n === "number" && Number.isFinite(n) && n >= 0;
}
