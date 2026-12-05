/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Changes to the data (add, edit, delete). Each function returns a new data
// object and never touches storage, so the rules can be tested on their own.
import { round2, parseDecimal } from "./numbers.js";
import { validateTripForm, MAX_TEXT } from "./trip.js";
import { emptyData } from "./validate.js";
import { UNITS, PURPOSES } from "./types.js";

/** @typedef {import("./types.js").WayfareData} WayfareData */
/** @typedef {import("./types.js").Vehicle} Vehicle */
/** @typedef {import("./types.js").Trip} Trip */
/** @typedef {import("./types.js").Favourite} Favourite */
/** @typedef {import("./types.js").Route} Route */
/** @typedef {import("./types.js").Unit} Unit */
/** @typedef {import("./types.js").Purpose} Purpose */
/** @typedef {import("./types.js").Settings} Settings */
/** @typedef {import("./trip.js").TripForm} TripForm */
/** @typedef {import("./trip.js").TripFields} TripFields */

/**
 * @template T
 * @typedef {{ ok: true, data: WayfareData, value: T } | { ok: false, errors: Record<string, string> | string }} Change
 */

export { emptyData };

let counter = 0;
/** @param {string} prefix */
export function newId(prefix) {
  counter = (counter + 1) % 1e6;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Parse rate rows typed into a vehicle form. A blank rate removes that year.
 * @param {{ year: string, rate: string }[]} rows
 * @returns {{ ok: true, rates: Record<string, number> } | { ok: false, error: string }}
 */
export function parseRateRows(rows) {
  /** @type {Record<string, number>} */
  const rates = {};
  for (const row of rows) {
    const year = row.year.trim();
    const text = row.rate.trim();
    if (!year && !text) continue;
    if (!/^\d{4}$/.test(year) || Number(year) < 1900 || Number(year) > 2100) {
      return { ok: false, error: `"${year || "(blank)"}" isn't a year. Use four digits, such as 2026.` };
    }
    if (!text) continue;
    const rate = parseDecimal(text);
    if (rate === null || rate > 1000) return { ok: false, error: `The rate for ${year} must be a number, such as 0.70.` };
    rates[year] = rate;
  }
  return { ok: true, rates };
}

/**
 * @param {WayfareData} data
 * @param {{ name: string, unit: Unit }} input
 * @returns {Change<Vehicle>}
 */
export function addVehicle(data, input) {
  const name = input.name.trim();
  if (!name) return { ok: false, errors: { name: "Give the vehicle a name, such as Family car." } };
  if (name.length > 60) return { ok: false, errors: { name: "Keep the name under 60 characters." } };
  if (!UNITS.some((u) => u === input.unit)) return { ok: false, errors: { unit: "Choose miles or km." } };
  /** @type {Vehicle} */
  const vehicle = { id: newId("v"), name, unit: input.unit, rates: {} };
  return { ok: true, data: { ...data, vehicles: [...data.vehicles, vehicle] }, value: vehicle };
}

/**
 * Update a vehicle's name, unit and rates. The unit can't change once trips
 * exist for the vehicle, because the distances would then mean something else.
 * @param {WayfareData} data
 * @param {string} id
 * @param {{ name: string, unit: Unit, rates: Record<string, number> }} input
 * @returns {Change<Vehicle>}
 */
export function updateVehicle(data, id, input) {
  const current = data.vehicles.find((v) => v.id === id);
  if (!current) return { ok: false, errors: "That vehicle no longer exists." };
  const name = input.name.trim();
  if (!name) return { ok: false, errors: { name: "Give the vehicle a name, such as Family car." } };
  if (name.length > 60) return { ok: false, errors: { name: "Keep the name under 60 characters." } };
  const hasTrips = data.trips.some((t) => t.vehicleId === id);
  if (hasTrips && input.unit !== current.unit) {
    return { ok: false, errors: { unit: "This vehicle already has trips, so its unit can't change. Delete its trips first, or add a new vehicle." } };
  }
  /** @type {Vehicle} */
  const vehicle = { ...current, name, unit: input.unit, rates: { ...input.rates } };
  return {
    ok: true,
    data: { ...data, vehicles: data.vehicles.map((v) => (v.id === id ? vehicle : v)) },
    value: vehicle,
  };
}

/**
 * @param {WayfareData} data
 * @param {string} id
 * @returns {Change<null>}
 */
export function removeVehicle(data, id) {
  const count = data.trips.filter((t) => t.vehicleId === id).length;
  if (count) {
    return {
      ok: false,
      errors: `This vehicle has ${count} ${count === 1 ? "trip" : "trips"}. Delete those trips first, so the records stay complete.`,
    };
  }
  return {
    ok: true,
    data: {
      ...data,
      vehicles: data.vehicles.filter((v) => v.id !== id),
      favourites: data.favourites.map((f) => (f.vehicleId === id ? { ...f, vehicleId: null } : f)),
    },
    value: null,
  };
}

/**
 * Save a new trip, or replace an existing one when editingId is given.
 * @param {WayfareData} data
 * @param {TripForm} form
 * @param {{ editingId?: string | null, now?: Date }} [opts]
 * @returns {Change<Trip>}
 */
export function saveTrip(data, form, opts = {}) {
  const checked = validateTripForm(form, data.vehicles);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const fields = checked.trip;
  const now = opts.now ?? new Date();
  const editing = opts.editingId ? data.trips.find((t) => t.id === opts.editingId) : undefined;

  /** @type {Trip} */
  const trip = editing
    ? { ...editing, ...fields }
    : { id: newId("t"), ...fields, createdAt: now.toISOString() };
  const trips = editing
    ? data.trips.map((t) => (t.id === trip.id ? trip : t))
    : [...data.trips, trip];

  // A new trip becomes the "last used" route, pre-filled next time.
  /** @type {Settings} */
  const settings = editing ? data.settings : { ...data.settings, lastRoute: routeFromFields(fields) };
  return { ok: true, data: { ...data, trips, settings }, value: trip };
}

/**
 * @param {TripFields} t
 * @returns {Route}
 */
export function routeFromFields(t) {
  return {
    from: t.from,
    to: t.to,
    purpose: t.purpose,
    purposeNote: t.purposeNote,
    vehicleId: t.vehicleId,
    distance: t.distance,
    roundTrip: t.roundTrip,
  };
}

/**
 * @param {WayfareData} data
 * @param {string} id
 * @returns {WayfareData}
 */
export function removeTrip(data, id) {
  return { ...data, trips: data.trips.filter((t) => t.id !== id) };
}

/**
 * @param {WayfareData} data
 * @param {{ name: string, from: string, to: string, purpose: Purpose, vehicleId: string | null, distance: number, roundTrip: boolean }} input
 * @returns {Change<Favourite>}
 */
export function addFavourite(data, input) {
  const name = input.name.trim();
  const from = input.from.trim();
  const to = input.to.trim();
  /** @type {Record<string, string>} */
  const errors = {};
  if (!name) errors.name = "Name the favourite route, such as Home to school.";
  else if (name.length > MAX_TEXT) errors.name = `Keep the name under ${MAX_TEXT} characters.`;
  if (!from || !to) errors.route = "A favourite needs a start and an end place.";
  if (!PURPOSES.some((p) => p === input.purpose)) errors.purpose = "Choose a purpose.";
  if (!(input.distance > 0)) errors.distance = "The standard distance must be more than 0.";
  if (Object.keys(errors).length) return { ok: false, errors };
  /** @type {Favourite} */
  const fav = {
    id: newId("f"),
    name,
    from,
    to,
    purpose: input.purpose,
    vehicleId: input.vehicleId,
    distance: round2(input.distance),
    roundTrip: input.roundTrip,
  };
  return { ok: true, data: { ...data, favourites: [...data.favourites, fav] }, value: fav };
}

/**
 * @param {WayfareData} data
 * @param {string} id
 * @returns {WayfareData}
 */
export function removeFavourite(data, id) {
  return { ...data, favourites: data.favourites.filter((f) => f.id !== id) };
}

/**
 * @param {WayfareData} data
 * @param {Partial<Settings>} patch
 * @returns {WayfareData}
 */
export function updateSettings(data, patch) {
  return { ...data, settings: { ...data.settings, ...patch } };
}

/**
 * Years that have trips, or that have a rate entered, plus the current year.
 * Newest first.
 * @param {WayfareData} data
 * @param {number} currentYear
 * @returns {number[]}
 */
export function yearsIn(data, currentYear) {
  const years = new Set([currentYear]);
  for (const t of data.trips) years.add(Number(t.date.slice(0, 4)));
  for (const v of data.vehicles) for (const y of Object.keys(v.rates)) years.add(Number(y));
  return [...years].sort((a, b) => b - a);
}

/**
 * Places used before, for the autocomplete lists.
 * @param {WayfareData} data
 * @returns {string[]}
 */
export function placesIn(data) {
  /** @type {Set<string>} */
  const set = new Set();
  for (const t of data.trips) {
    set.add(t.from);
    set.add(t.to);
  }
  for (const f of data.favourites) {
    set.add(f.from);
    set.add(f.to);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

