/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Shared JSDoc types and the fixed lists of units and purposes.

/** @typedef {"miles" | "km"} Unit */
/** @typedef {"business" | "medical" | "charity" | "moving" | "other"} Purpose */
/** @typedef {"auto" | "light" | "dark"} Theme */

/**
 * @typedef {{ ok: true, value: T } | { ok: false, error: string }} Result
 * @template T
 */

/**
 * @typedef {object} Vehicle
 * @property {string} id
 * @property {string} name
 * @property {Unit} unit
 * @property {Record<string, number>} rates  rate per unit, keyed by year ("2026")
 */

/**
 * @typedef {object} Trip
 * @property {string} id
 * @property {string} date          YYYY-MM-DD
 * @property {string} from
 * @property {string} to
 * @property {Purpose} purpose
 * @property {string} purposeNote   free note, used with "other"
 * @property {string} vehicleId
 * @property {number} distance      one-way distance in the vehicle's unit
 * @property {boolean} roundTrip    when true the total is double the one-way distance
 * @property {number | null} odometerStart
 * @property {number | null} odometerEnd
 * @property {string} notes
 * @property {string} createdAt     ISO timestamp
 */

/**
 * @typedef {object} Favourite
 * @property {string} id
 * @property {string} name
 * @property {string} from
 * @property {string} to
 * @property {Purpose} purpose
 * @property {string | null} vehicleId
 * @property {number} distance      standard one-way distance
 * @property {boolean} roundTrip
 */

/**
 * @typedef {object} Route
 * @property {string} from
 * @property {string} to
 * @property {Purpose} purpose
 * @property {string} purposeNote
 * @property {string | null} vehicleId
 * @property {number} distance
 * @property {boolean} roundTrip
 */

/**
 * @typedef {object} Settings
 * @property {Theme} theme
 * @property {boolean} sound          celebration chime; off by default
 * @property {Unit} displayUnit       unit used for totals in the year and report views
 * @property {Route | null} lastRoute
 */

/**
 * @typedef {object} WayfareData
 * @property {Vehicle[]} vehicles
 * @property {Trip[]} trips
 * @property {Favourite[]} favourites
 * @property {Settings} settings
 */

export const UNITS = /** @type {const} */ (["miles", "km"]);
export const PURPOSES = /** @type {const} */ (["business", "medical", "charity", "moving", "other"]);
export const THEMES = /** @type {const} */ (["auto", "light", "dark"]);

/** @type {Record<Purpose, string>} */
export const PURPOSE_LABELS = {
  business: "Business",
  medical: "Medical",
  charity: "Charity",
  moving: "Moving",
  other: "Other",
};

/** @type {Record<Unit, string>} */
export const UNIT_LABELS = { miles: "miles", km: "km" };
