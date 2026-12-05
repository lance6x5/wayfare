/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { filterTrips, summarise, tripDeduction, rateFor, tripRows, sortTrips } from "../../src/core/summary.js";
import { buildCsv, CSV_HEADER } from "../../src/core/csv.js";

const car = { id: "v1", name: "Car", unit: "miles", rates: { "2025": 0.6, "2026": 0.655 } };
const van = { id: "v2", name: "Van", unit: "km", rates: { "2026": 0.4 } };
function deductionOf(trip, vehicles) {
  return tripDeduction(trip, vehicles.find((v) => v.id === trip.vehicleId)).value;
}

const base = { purposeNote: "", notes: "", odometerStart: null, odometerEnd: null, createdAt: "2026-01-01T00:00:00.000Z" };
const trips = [
  { ...base, id: "a", date: "2026-01-05", from: "Home", to: "Office", purpose: "business", vehicleId: "v1", distance: 10, roundTrip: true },
  { ...base, id: "b", date: "2026-02-10", from: "Home", to: "Clinic", purpose: "medical", vehicleId: "v1", distance: 3.333, roundTrip: false },
  { ...base, id: "c", date: "2025-12-31", from: "Home", to: "Shop", purpose: "other", purposeNote: "Errand", vehicleId: "v1", distance: 5, roundTrip: false },
  { ...base, id: "d", date: "2026-03-01", from: "Depot", to: "Hall", purpose: "charity", vehicleId: "v2", distance: 100, roundTrip: false },
];

test("a trip's deduction is total distance times the rate for its year, to cents", () => {
  // 3.333 miles x 0.655 = 2.1823... -> 2.18
  assert.equal(deductionOf(trips[1], [car, van]), 2.18);
  // Round trip: 20 miles x 0.655 = 13.10
  assert.equal(deductionOf(trips[0], [car, van]), 13.1);
});

test("no rate for the year means no deduction and a flag, not a guess", () => {
  assert.equal(rateFor(car, 2024), null);
  assert.deepEqual(tripDeduction(trips[2], car), { rate: 0.6, value: 3 });
  const noRate = { ...trips[1], date: "2030-01-01" };
  assert.deepEqual(tripDeduction(noRate, car), { rate: null, value: 0 });
  assert.equal(summarise([noRate], [car], "miles").missingRate, 1);
});

test("year, purpose and vehicle filters combine", () => {
  assert.deepEqual(filterTrips(trips, { year: 2026 }).map((t) => t.id), ["a", "b", "d"]);
  assert.deepEqual(filterTrips(trips, { year: 2026, purpose: "medical" }).map((t) => t.id), ["b"]);
  assert.deepEqual(filterTrips(trips, { year: 2026, vehicleId: "v2" }).map((t) => t.id), ["d"]);
  assert.deepEqual(filterTrips(trips, { year: 2026, purpose: "all", vehicleId: "all" }).length, 3);
  assert.deepEqual(filterTrips(trips, {}).length, 4);
});

test("summaries convert mixed units into the display unit before adding", () => {
  const s = summarise(filterTrips(trips, { year: 2026, vehicleId: "all" }), [car, van], "miles");
  // 20 miles + 3.33 miles + 100 km (= 62.14 miles)
  assert.equal(s.count, 3);
  assert.equal(s.distance, 85.47);
  assert.equal(s.byPurpose.business.count, 1);
  assert.equal(s.byPurpose.charity.distance, 62.14);
  assert.equal(s.byPurpose.moving.count, 0);
  assert.equal(s.byMonth[0], 20);
  assert.equal(s.byMonth[1], 3.33);
  assert.equal(s.byMonth[2], 62.14);
});

test("summary deduction adds the per-trip values, each rounded to cents", () => {
  const s = summarise(filterTrips(trips, { year: 2026 }), [car, van], "km");
  // Each trip uses its own unit and its year's rate: 13.10 + 2.18 + 40.00.
  assert.equal(s.deduction, 55.28);
});

test("sorting and CSV rows keep the fixed header and escape values", () => {
  const sorted = sortTrips(trips, "asc").map((t) => t.id);
  assert.deepEqual(sorted, ["c", "a", "b", "d"]);
  const weird = { ...trips[0], id: "w", notes: 'Said "hi", then\nleft', from: "A, B" };
  const csv = buildCsv(tripRows([weird], [car]));
  const [header, row] = csv.split("\r\n");
  assert.equal(header, CSV_HEADER.join(","));
  assert.ok(row.includes('"A, B"'));
  assert.ok(csv.includes('"Said ""hi"", then\nleft"'));
  assert.equal(tripRows([weird], [car])[0].length, CSV_HEADER.length);
});
