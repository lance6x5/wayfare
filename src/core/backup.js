/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Full JSON backup: write it, and read one back with validation before any
// data is replaced.
import { validateData } from "./validate.js";

/** @typedef {import("./types.js").WayfareData} WayfareData */

export const BACKUP_FORMAT = "wayfare-backup";
export const BACKUP_SCHEMA = 1;

/**
 * @param {WayfareData} data
 * @param {Date} [now]
 * @returns {string}
 */
export function buildBackup(data, now = new Date()) {
  return JSON.stringify(
    {
      format: BACKUP_FORMAT,
      schema: BACKUP_SCHEMA,
      exportedAt: now.toISOString(),
      data: { vehicles: data.vehicles, trips: data.trips, favourites: data.favourites, settings: data.settings },
    },
    null,
    2,
  );
}

/**
 * Read and check a backup file's text. Nothing is changed here; the caller
 * decides whether to replace the current data.
 * @param {string} text
 * @returns {{ ok: true, data: WayfareData, exportedAt: string } | { ok: false, errors: string[] }}
 */
export function parseBackup(text) {
  /** @type {unknown} */
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["This file isn't valid JSON. Pick the backup file that Wayfare exported."] };
  }
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) {
    return { ok: false, errors: ["This file isn't a Wayfare backup."] };
  }
  const o = /** @type {Record<string, unknown>} */ (obj);
  if (o.format !== BACKUP_FORMAT) return { ok: false, errors: ["This file isn't a Wayfare backup."] };
  if (o.schema !== BACKUP_SCHEMA) {
    return { ok: false, errors: [`This backup uses format version ${String(o.schema)}, which this version of Wayfare can't read.`] };
  }
  const checked = validateData(o.data);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  return {
    ok: true,
    data: checked.data,
    exportedAt: typeof o.exportedAt === "string" ? o.exportedAt : "",
  };
}
