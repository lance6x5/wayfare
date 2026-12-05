/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Checks data read from storage or from a backup file before the app trusts it.
import { isIsoDate } from "./dates.js";
import { isNonNegativeNumber } from "./numbers.js";
import { MAX_TRIP_DISTANCE } from "./distance.js";
import { PURPOSES, THEMES, UNITS } from "./types.js";

/** @typedef {import("./types.js").WayfareData} WayfareData */
/** @typedef {import("./types.js").Vehicle} Vehicle */
/** @typedef {import("./types.js").Trip} Trip */
/** @typedef {import("./types.js").Favourite} Favourite */
/** @typedef {import("./types.js").Settings} Settings */
/** @typedef {import("./types.js").Route} Route */

const MAX_ERRORS = 20;

/** @returns {WayfareData} */
export function emptyData() {
  return {
    vehicles: [],
    trips: [],
    favourites: [],
    settings: { theme: "auto", sound: false, displayUnit: "miles", lastRoute: null },
  };
}

/**
 * @param {unknown} v
 * @returns {v is Record<string, unknown>}
 */
function isRecord(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** @param {unknown} v @param {number} max */
function isShortText(v, max) {
  return typeof v === "string" && v.length <= max;
}

/**
 * Check a whole data object. Returns a normalised copy, or the first few
 * problems in plain words with the path to the bad value.
 * @param {unknown} raw
 * @returns {{ ok: true, data: WayfareData } | { ok: false, errors: string[] }}
 */
export function validateData(raw) {
  /** @type {string[]} */
  const errors = [];
  /** @param {string} msg */
  const fail = (msg) => {
    if (errors.length < MAX_ERRORS) errors.push(msg);
  };
  if (!isRecord(raw)) return { ok: false, errors: ["The data isn't an object."] };

  /** @type {Vehicle[]} */
  const vehicles = [];
  const vehicleIds = new Set();
  if (!Array.isArray(raw.vehicles)) fail("The vehicle list is missing.");
  else {
    raw.vehicles.forEach((v, i) => {
      const at = `Vehicle ${i + 1}`;
      if (!isRecord(v)) return fail(`${at} isn't valid.`);
      if (!isShortText(v.id, 80) || !v.id || vehicleIds.has(v.id)) return fail(`${at} has a missing or repeated id.`);
      if (!isShortText(v.name, 60) || !String(v.name).trim()) return fail(`${at} needs a name of up to 60 characters.`);
      if (!UNITS.some((u) => u === v.unit)) return fail(`${at} must use miles or km.`);
      if (!isRecord(v.rates)) return fail(`${at} has no rate list.`);
      /** @type {Record<string, number>} */
      const rates = {};
      for (const [year, rate] of Object.entries(v.rates)) {
        if (!/^\d{4}$/.test(year) || Number(year) < 1900 || Number(year) > 2100) {
          fail(`${at} has a rate for "${year}", which isn't a year.`);
        } else if (!isNonNegativeNumber(rate) || rate > 1000) {
          fail(`${at} has a rate for ${year} that isn't a number between 0 and 1000.`);
        } else rates[year] = rate;
      }
      vehicleIds.add(v.id);
      vehicles.push({ id: String(v.id), name: String(v.name).trim(), unit: v.unit === "km" ? "km" : "miles", rates });
    });
  }

  /** @type {Trip[]} */
  const trips = [];
  const tripIds = new Set();
  if (!Array.isArray(raw.trips)) fail("The trip list is missing.");
  else {
    raw.trips.forEach((t, i) => {
      const at = `Trip ${i + 1}`;
      if (!isRecord(t)) return fail(`${at} isn't valid.`);
      if (!isShortText(t.id, 80) || !t.id || tripIds.has(t.id)) return fail(`${at} has a missing or repeated id.`);
      if (!isIsoDate(t.date)) return fail(`${at} has a date that isn't a real day (use YYYY-MM-DD).`);
      if (!isShortText(t.from, 120) || !String(t.from).trim()) return fail(`${at} needs a start place.`);
      if (!isShortText(t.to, 120) || !String(t.to).trim()) return fail(`${at} needs an end place.`);
      if (!PURPOSES.some((p) => p === t.purpose)) return fail(`${at} has an unknown purpose.`);
      if (!isShortText(t.purposeNote, 120)) return fail(`${at} has a purpose note that is too long.`);
      if (typeof t.vehicleId !== "string" || !vehicleIds.has(t.vehicleId)) return fail(`${at} refers to a vehicle that isn't in the backup.`);
      if (!isNonNegativeNumber(t.distance) || t.distance <= 0 || t.distance > MAX_TRIP_DISTANCE) {
        return fail(`${at} has a distance that isn't a number above 0.`);
      }
      if (typeof t.roundTrip !== "boolean") return fail(`${at} must say whether it is a round trip.`);
      for (const k of /** @type {const} */ (["odometerStart", "odometerEnd"])) {
        if (t[k] !== null && !isNonNegativeNumber(t[k])) return fail(`${at} has an odometer reading that isn't a number.`);
      }
      if (t.odometerStart !== null && t.odometerEnd !== null && /** @type {number} */ (t.odometerEnd) < /** @type {number} */ (t.odometerStart)) {
        return fail(`${at} has an end odometer reading lower than the start.`);
      }
      if (!isShortText(t.notes, 500)) return fail(`${at} has notes that are too long.`);
      if (typeof t.createdAt !== "string") return fail(`${at} has no saved time.`);
      tripIds.add(t.id);
      trips.push({
        id: String(t.id),
        date: String(t.date),
        from: String(t.from).trim(),
        to: String(t.to).trim(),
        purpose: /** @type {Trip["purpose"]} */ (t.purpose),
        purposeNote: String(t.purposeNote),
        vehicleId: t.vehicleId,
        distance: t.distance,
        roundTrip: t.roundTrip,
        odometerStart: /** @type {number | null} */ (t.odometerStart),
        odometerEnd: /** @type {number | null} */ (t.odometerEnd),
        notes: String(t.notes),
        createdAt: String(t.createdAt),
      });
    });
  }

  /** @type {Favourite[]} */
  const favourites = [];
  if (raw.favourites === undefined) {
    // Older or hand-made backups may leave favourites out.
  } else if (!Array.isArray(raw.favourites)) fail("The favourite routes list isn't a list.");
  else {
    raw.favourites.forEach((f, i) => {
      const at = `Favourite route ${i + 1}`;
      if (!isRecord(f) || !isShortText(f.id, 80) || !f.id) return fail(`${at} has a missing id.`);
      if (!isShortText(f.name, 120) || !String(f.name).trim()) return fail(`${at} needs a name.`);
      if (!isShortText(f.from, 120) || !isShortText(f.to, 120)) return fail(`${at} has a place name that is too long.`);
      if (!PURPOSES.some((p) => p === f.purpose)) return fail(`${at} has an unknown purpose.`);
      if (f.vehicleId !== null && (typeof f.vehicleId !== "string" || !vehicleIds.has(f.vehicleId))) {
        return fail(`${at} refers to a vehicle that isn't in the backup.`);
      }
      if (!isNonNegativeNumber(f.distance) || f.distance <= 0 || f.distance > MAX_TRIP_DISTANCE) return fail(`${at} has a distance that isn't above 0.`);
      if (typeof f.roundTrip !== "boolean") return fail(`${at} must say whether it is a round trip.`);
      favourites.push({
        id: String(f.id),
        name: String(f.name).trim(),
        from: String(f.from),
        to: String(f.to),
        purpose: /** @type {Favourite["purpose"]} */ (f.purpose),
        vehicleId: /** @type {string | null} */ (f.vehicleId),
        distance: f.distance,
        roundTrip: f.roundTrip,
      });
    });
  }

  /** @type {Settings} */
  const settings = { theme: "auto", sound: false, displayUnit: "miles", lastRoute: null };
  if (raw.settings !== undefined) {
    if (!isRecord(raw.settings)) fail("The settings aren't an object.");
    else {
      const s = raw.settings;
      if (s.theme !== undefined) {
        if (THEMES.some((t) => t === s.theme)) settings.theme = /** @type {Settings["theme"]} */ (s.theme);
        else fail("The theme setting must be auto, light or dark.");
      }
      if (s.sound !== undefined) {
        if (typeof s.sound === "boolean") settings.sound = s.sound;
        else fail("The sound setting must be on or off.");
      }
      if (s.displayUnit !== undefined) {
        if (UNITS.some((u) => u === s.displayUnit)) settings.displayUnit = /** @type {Settings["displayUnit"]} */ (s.displayUnit);
        else fail("The display unit must be miles or km.");
      }
      if (s.lastRoute !== undefined && s.lastRoute !== null) {
        const r = s.lastRoute;
        if (!isRecord(r) || !isShortText(r.from, 120) || !isShortText(r.to, 120) || !PURPOSES.some((p) => p === r.purpose)) {
          fail("The last-used route isn't valid.");
        } else {
          /** @type {Route} */
          const route = {
            from: String(r.from),
            to: String(r.to),
            purpose: /** @type {Route["purpose"]} */ (r.purpose),
            purposeNote: isShortText(r.purposeNote, 120) ? String(r.purposeNote) : "",
            vehicleId: typeof r.vehicleId === "string" && vehicleIds.has(r.vehicleId) ? r.vehicleId : null,
            distance: isNonNegativeNumber(r.distance) ? r.distance : 0,
            roundTrip: r.roundTrip === true,
          };
          settings.lastRoute = route;
        }
      }
    }
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, data: { vehicles, trips, favourites, settings } };
}
