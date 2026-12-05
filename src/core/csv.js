/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// CSV export (RFC 4180): commas, quotes and line breaks inside a value are
// wrapped in double quotes, with inner quotes doubled. The header row is fixed.

export const CSV_HEADER = Object.freeze([
  "Date",
  "From",
  "To",
  "Purpose",
  "Purpose note",
  "Vehicle",
  "Unit",
  "Distance one way",
  "Round trip",
  "Total distance",
  "Rate per unit",
  "Deduction",
  "Notes",
]);

/**
 * @param {unknown} value
 * @returns {string}
 */
export function csvField(value) {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * @param {unknown[]} fields
 * @returns {string}
 */
export function csvLine(fields) {
  return fields.map(csvField).join(",");
}

/**
 * The whole file: fixed header, then one line per row, CRLF line endings.
 * @param {string[][]} rows
 * @returns {string}
 */
export function buildCsv(rows) {
  return [csvLine([...CSV_HEADER]), ...rows.map(csvLine)].join("\r\n") + "\r\n";
}
