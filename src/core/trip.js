/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Checks a trip as typed into the form and turns it into the stored fields.
import { parseDecimal, round2 } from "./numbers.js";
import { distanceProblem, odometerDistance } from "./distance.js";
import { isIsoDate } from "./dates.js";
import { PURPOSES } from "./types.js";

/** @typedef {import("./types.js").Purpose} Purpose */
/** @typedef {import("./types.js").Vehicle} Vehicle */
/** @typedef {import("./types.js").Trip} Trip */

/**
 * What the form holds. Everything is text, exactly as typed.
 * @typedef {object} TripForm
 * @property {string} date
 * @property {string} from
 * @property {string} to
 * @property {string} purpose
 * @property {string} purposeNote
 * @property {string} vehicleId
 * @property {boolean} roundTrip
 * @property {"typed" | "odometer"} mode
 * @property {string} distance
 * @property {string} odometerStart
 * @property {string} odometerEnd
 * @property {string} notes
 */

/** @typedef {Omit<Trip, "id" | "createdAt">} TripFields */

export const MAX_TEXT = 120;
export const MAX_NOTES = 500;

/**
 * @param {TripForm} f
 * @param {Vehicle[]} vehicles
 * @returns {{ ok: true, trip: TripFields } | { ok: false, errors: Record<string, string> }}
 */
export function validateTripForm(f, vehicles) {
  /** @type {Record<string, string>} */
  const errors = {};
  const from = f.from.trim();
  const to = f.to.trim();
  const notes = f.notes.trim();
  const purposeNote = f.purposeNote.trim();

  if (!isIsoDate(f.date)) errors.date = "Choose a date.";
  if (!from) errors.from = "Enter where the trip started.";
  else if (from.length > MAX_TEXT) errors.from = `Keep this under ${MAX_TEXT} characters.`;
  if (!to) errors.to = "Enter where the trip ended.";
  else if (to.length > MAX_TEXT) errors.to = `Keep this under ${MAX_TEXT} characters.`;

  const purpose = /** @type {Purpose} */ (PURPOSES.find((p) => p === f.purpose) ?? "");
  if (!purpose) errors.purpose = "Choose a purpose.";
  if (purpose === "other" && !purposeNote) errors.purposeNote = "Describe the other purpose in a few words.";
  if (purposeNote.length > MAX_TEXT) errors.purposeNote = `Keep this under ${MAX_TEXT} characters.`;

  const vehicle = vehicles.find((v) => v.id === f.vehicleId);
  if (!vehicle) errors.vehicleId = vehicles.length ? "Choose the vehicle you drove." : "Add a vehicle first.";

  if (notes.length > MAX_NOTES) errors.notes = `Keep notes under ${MAX_NOTES} characters.`;

  /** @type {number} */
  let distance = NaN;
  /** @type {number | null} */
  let odometerStart = null;
  /** @type {number | null} */
  let odometerEnd = null;
  if (f.mode === "odometer") {
    odometerStart = parseDecimal(f.odometerStart);
    odometerEnd = parseDecimal(f.odometerEnd);
    if (odometerStart === null) errors.odometerStart = "Enter the odometer reading at the start.";
    if (odometerEnd === null) errors.odometerEnd = "Enter the odometer reading at the end.";
    if (odometerStart !== null && odometerEnd !== null) {
      const r = odometerDistance(odometerStart, odometerEnd);
      if (r.ok) distance = r.value;
      else errors.odometerEnd = r.error;
    }
  } else {
    const typed = parseDecimal(f.distance);
    if (typed === null) errors.distance = "Enter the distance as a number, such as 12.5.";
    else distance = typed;
  }
  if (!errors.distance && !errors.odometerEnd && Number.isFinite(distance)) {
    const problem = distanceProblem(distance);
    if (problem) {
      if (f.mode === "odometer") errors.odometerEnd = problem;
      else errors.distance = problem;
    }
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    trip: {
      date: f.date,
      from,
      to,
      purpose,
      purposeNote: purpose === "other" ? purposeNote : "",
      vehicleId: /** @type {Vehicle} */ (vehicle).id,
      distance: round2(distance),
      roundTrip: f.roundTrip,
      odometerStart: f.mode === "odometer" ? odometerStart : null,
      odometerEnd: f.mode === "odometer" ? odometerEnd : null,
      notes,
    },
  };
}
