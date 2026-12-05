/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The saved copy of the data in localStorage: one JSON text under one key.
import { validateData } from "./validate.js";

/** @typedef {import("./types.js").WayfareData} WayfareData */

export const STORAGE_KEY = "wayfare.data.v1";
export const STORAGE_SCHEMA = 1;

/**
 * @param {WayfareData} data
 * @returns {string}
 */
export function serialiseData(data) {
  return JSON.stringify({
    schema: STORAGE_SCHEMA,
    vehicles: data.vehicles,
    trips: data.trips,
    favourites: data.favourites,
    settings: data.settings,
  });
}

/**
 * Read the saved text. A missing value is an empty set of data, not an error.
 * @param {string | null} text
 * @returns {{ ok: true, data: WayfareData | null } | { ok: false, errors: string[] }}
 */
export function parseStoredData(text) {
  if (text === null || text === "") return { ok: true, data: null };
  /** @type {unknown} */
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["The saved data isn't readable JSON."] };
  }
  if (typeof obj !== "object" || obj === null) return { ok: false, errors: ["The saved data isn't an object."] };
  const schema = /** @type {Record<string, unknown>} */ (obj).schema;
  if (schema !== STORAGE_SCHEMA) {
    return { ok: false, errors: [`The saved data uses format version ${String(schema)}, which this version can't read.`] };
  }
  const checked = validateData(obj);
  return checked.ok ? { ok: true, data: checked.data } : { ok: false, errors: checked.errors };
}
