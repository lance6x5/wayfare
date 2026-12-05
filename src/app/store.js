/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Reads and writes the one saved copy of the data in localStorage. Every
// failure comes back as a message a person can act on.
import { parseStoredData, serialiseData, STORAGE_KEY } from "../core/storage.js";

/** @typedef {import("../core/types.js").WayfareData} WayfareData */

export const UNREADABLE_KEY = `${STORAGE_KEY}.unreadable`;

/**
 * @param {Storage} storage
 */
export function createStore(storage) {
  return {
    /**
     * @returns {{ ok: true, data: WayfareData | null } | { ok: false, errors: string[] }}
     */
    load() {
      try {
        const parsed = parseStoredData(storage.getItem(STORAGE_KEY));
        if (parsed.ok) return parsed;
        // Keep the unreadable copy so nothing is lost, then start clean.
        const raw = storage.getItem(STORAGE_KEY);
        if (raw !== null) storage.setItem(UNREADABLE_KEY, raw);
        return parsed;
      } catch {
        return { ok: false, errors: ["This browser won't let Wayfare read its saved data. Check that the browser allows site data for this address."] };
      }
    },
    /**
     * @param {WayfareData} data
     * @returns {{ ok: true } | { ok: false, error: string }}
     */
    save(data) {
      try {
        storage.setItem(STORAGE_KEY, serialiseData(data));
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: "The browser wouldn't save this change, maybe because its storage is full. Export a backup from the Data tab, then free up some space.",
        };
      }
    },
  };
}
