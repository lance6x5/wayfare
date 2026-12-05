/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Distance maths: odometer differences, round trips, and miles <-> km.
import { round2, isNonNegativeNumber } from "./numbers.js";

/** @typedef {import("./types.js").Unit} Unit */
/** @typedef {import("./types.js").Result<number>} NumberResult */

export const KM_PER_MILE = 1.609344;
/** Largest single trip Wayfare accepts, in whichever unit the vehicle uses. */
export const MAX_TRIP_DISTANCE = 100000;

/**
 * Convert a distance between units. Not rounded: round at the end of a sum.
 * @param {number} value
 * @param {Unit} from
 * @param {Unit} to
 * @returns {number}
 */
export function convertDistance(value, from, to) {
  if (from === to) return value;
  return from === "miles" ? value * KM_PER_MILE : value / KM_PER_MILE;
}

/**
 * Distance covered between two odometer readings. Odometers only go up, so an
 * end reading below the start reading is rejected rather than made positive.
 * @param {number} start
 * @param {number} end
 * @returns {NumberResult}
 */
export function odometerDistance(start, end) {
  if (!isNonNegativeNumber(start) || !isNonNegativeNumber(end)) {
    return { ok: false, error: "Enter both odometer readings as numbers, 0 or more." };
  }
  if (end < start) {
    return {
      ok: false,
      error: "The end reading is lower than the start reading. Odometers only go up, so check both numbers.",
    };
  }
  return { ok: true, value: round2(end - start) };
}

/**
 * The distance a trip counts for: a round trip doubles the one-way distance.
 * @param {number} oneWay
 * @param {boolean} roundTrip
 * @returns {number}
 */
export function totalDistance(oneWay, roundTrip) {
  return round2(oneWay * (roundTrip ? 2 : 1));
}

/**
 * Check a one-way distance a person typed or worked out.
 * @param {number} value
 * @returns {string | null} a message for the person, or null when it's fine
 */
export function distanceProblem(value) {
  if (!isNonNegativeNumber(value)) return "Enter the distance as a number.";
  if (value <= 0) return "The distance must be more than 0.";
  if (value > MAX_TRIP_DISTANCE) return `A single trip can be at most ${MAX_TRIP_DISTANCE.toLocaleString()} units.`;
  return null;
}
