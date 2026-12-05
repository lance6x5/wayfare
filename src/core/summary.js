/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Totals, filters and the deduction maths behind the year, report and CSV views.
import { round2 } from "./numbers.js";
import { convertDistance, totalDistance } from "./distance.js";
import { monthIndexOf, yearOf } from "./dates.js";
import { PURPOSES, PURPOSE_LABELS } from "./types.js";

/** @typedef {import("./types.js").Trip} Trip */
/** @typedef {import("./types.js").Vehicle} Vehicle */
/** @typedef {import("./types.js").Purpose} Purpose */
/** @typedef {import("./types.js").Unit} Unit */

/**
 * @typedef {object} Filters
 * @property {number} [year]
 * @property {Purpose | "all"} [purpose]
 * @property {string | "all"} [vehicleId]
 */

/**
 * @typedef {object} PurposeTotals
 * @property {number} count
 * @property {number} distance   in the display unit
 * @property {number} deduction
 */

/**
 * @typedef {object} Summary
 * @property {number} count
 * @property {number} distance                  in the display unit
 * @property {number} deduction
 * @property {number} missingRate               trips whose vehicle has no rate for their year
 * @property {Record<Purpose, PurposeTotals>} byPurpose
 * @property {number[]} byMonth                 12 values, distance in the display unit
 */

/**
 * The rate a vehicle has for a year, or null when none was entered.
 * @param {Vehicle | undefined} vehicle
 * @param {number} year
 * @returns {number | null}
 */
export function rateFor(vehicle, year) {
  if (!vehicle) return null;
  const r = vehicle.rates[String(year)];
  return typeof r === "number" ? r : null;
}

/**
 * The distance a trip counts for (round trips doubled).
 * @param {Trip} trip
 */
export function tripTotal(trip) {
  return totalDistance(trip.distance, trip.roundTrip);
}

/**
 * Deduction value for one trip: total distance times the vehicle's rate for
 * the trip's year, rounded to cents. No rate means no deduction yet.
 * @param {Trip} trip
 * @param {Vehicle | undefined} vehicle
 * @returns {{ rate: number | null, value: number }}
 */
export function tripDeduction(trip, vehicle) {
  const rate = rateFor(vehicle, yearOf(trip.date));
  if (rate === null) return { rate: null, value: 0 };
  return { rate, value: round2(tripTotal(trip) * rate) };
}

/**
 * @param {Trip[]} trips
 * @param {Filters} f
 * @returns {Trip[]}
 */
export function filterTrips(trips, f) {
  return trips.filter(
    (t) =>
      (f.year === undefined || yearOf(t.date) === f.year) &&
      (!f.purpose || f.purpose === "all" || t.purpose === f.purpose) &&
      (!f.vehicleId || f.vehicleId === "all" || t.vehicleId === f.vehicleId),
  );
}

/**
 * Newest first by date, then by when each was saved.
 * @param {Trip[]} trips
 * @param {"asc" | "desc"} [order]
 * @returns {Trip[]}
 */
export function sortTrips(trips, order = "desc") {
  const sign = order === "asc" ? 1 : -1;
  return [...trips].sort((a, b) => sign * (a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)));
}

/**
 * Totals for a set of trips. Distances are converted into the display unit
 * before adding, so a mix of miles and km vehicles adds up correctly.
 * @param {Trip[]} trips
 * @param {Vehicle[]} vehicles
 * @param {Unit} displayUnit
 * @returns {Summary}
 */
export function summarise(trips, vehicles, displayUnit) {
  /** @type {Summary} */
  const out = {
    count: 0,
    distance: 0,
    deduction: 0,
    missingRate: 0,
    byPurpose: /** @type {Record<Purpose, PurposeTotals>} */ (
      Object.fromEntries(PURPOSES.map((p) => [p, { count: 0, distance: 0, deduction: 0 }]))
    ),
    byMonth: new Array(12).fill(0),
  };
  let distanceSum = 0;
  let deductionSum = 0;
  const monthSums = new Array(12).fill(0);
  for (const trip of trips) {
    const vehicle = vehicles.find((v) => v.id === trip.vehicleId);
    const unit = vehicle ? vehicle.unit : displayUnit;
    const total = tripTotal(trip);
    const inDisplay = convertDistance(total, unit, displayUnit);
    const { rate, value } = tripDeduction(trip, vehicle);
    const bucket = out.byPurpose[trip.purpose];

    out.count++;
    bucket.count++;
    distanceSum += inDisplay;
    bucket.distance += inDisplay;
    deductionSum += value;
    bucket.deduction = round2(bucket.deduction + value);
    monthSums[monthIndexOf(trip.date)] += inDisplay;
    if (rate === null) out.missingRate++;
  }
  out.distance = round2(distanceSum);
  out.deduction = round2(deductionSum);
  for (const p of PURPOSES) out.byPurpose[p].distance = round2(out.byPurpose[p].distance);
  out.byMonth = monthSums.map((n) => round2(n));
  return out;
}

/**
 * One row per trip, in the same column order as the CSV header. Numbers are
 * written with two decimals; an empty rate or deduction means no rate was
 * entered for that year.
 * @param {Trip[]} trips
 * @param {Vehicle[]} vehicles
 * @returns {string[][]}
 */
export function tripRows(trips, vehicles) {
  return sortTrips(trips, "asc").map((t) => {
    const vehicle = vehicles.find((v) => v.id === t.vehicleId);
    const rate = rateFor(vehicle, yearOf(t.date));
    const { value } = tripDeduction(t, vehicle);
    return [
      t.date,
      t.from,
      t.to,
      PURPOSE_LABELS[t.purpose],
      t.purposeNote,
      vehicle ? vehicle.name : "(deleted vehicle)",
      vehicle ? vehicle.unit : "",
      t.distance.toFixed(2),
      t.roundTrip ? "Yes" : "No",
      tripTotal(t).toFixed(2),
      rate === null ? "" : String(rate),
      rate === null ? "" : value.toFixed(2),
      t.notes,
    ];
  });
}
