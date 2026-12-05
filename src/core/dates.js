/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Dates are stored as YYYY-MM-DD text, so they sort and compare as strings
// and never shift with time zones.

/**
 * True when the text is a real calendar date in YYYY-MM-DD form.
 * @param {unknown} s
 * @returns {boolean}
 */
export function isIsoDate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const y = Number(s.slice(0, 4));
  const m = Number(s.slice(5, 7));
  const d = Number(s.slice(8, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** @param {string} iso @returns {number} */
export function yearOf(iso) {
  return Number(iso.slice(0, 4));
}

/** @param {string} iso @returns {number} zero-based month, 0 to 11 */
export function monthIndexOf(iso) {
  return Number(iso.slice(5, 7)) - 1;
}

/**
 * Today's date on this device, as YYYY-MM-DD in local time.
 * @param {Date} [now]
 * @returns {string}
 */
export function localIsoDate(now = new Date()) {
  const pad = (/** @type {number} */ n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** @param {string} iso */
export function formatIsoDate(iso) {
  if (!isIsoDate(iso)) return iso;
  return new Date(Date.UTC(yearOf(iso), monthIndexOf(iso), Number(iso.slice(8, 10)))).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Month names for the chart axis (short, English). */
export const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
