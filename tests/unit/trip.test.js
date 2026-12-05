/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTripForm } from "../../src/core/trip.js";
import { saveTrip, addVehicle, updateVehicle, removeVehicle, parseRateRows, addFavourite, removeTrip, yearsIn, placesIn, emptyData } from "../../src/core/model.js";

const vehicles = [{ id: "v1", name: "Car", unit: "miles", rates: { "2026": 0.7 } }];
/** @param {Partial<import("../../src/core/trip.js").TripForm>} over */
const form = (over = {}) => ({
  date: "2026-04-02",
  from: "Home",
  to: "Office",
  purpose: "business",
  purposeNote: "",
  vehicleId: "v1",
  roundTrip: false,
  mode: "typed",
  distance: "12.5",
  odometerStart: "",
  odometerEnd: "",
  notes: "",
  ...over,
});

test("a typed trip is valid and keeps its distance", () => {
  const r = validateTripForm(form(), vehicles);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.trip.distance, 12.5);
    assert.equal(r.trip.odometerStart, null);
  }
});

test("odometer mode computes the distance and rejects a backwards odometer", () => {
  const good = validateTripForm(form({ mode: "odometer", odometerStart: "1000", odometerEnd: "1012.25" }), vehicles);
  assert.equal(good.ok && good.trip.distance, 12.25);
  const bad = validateTripForm(form({ mode: "odometer", odometerStart: "1000", odometerEnd: "990" }), vehicles);
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.match(bad.errors.odometerEnd, /Odometers only go up/);
});

test("the form explains each missing or wrong field", () => {
  const r = validateTripForm(form({ date: "2026-02-30", from: " ", purpose: "", vehicleId: "nope", distance: "abc" }), vehicles);
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.ok(r.errors.date);
    assert.ok(r.errors.from);
    assert.ok(r.errors.purpose);
    assert.ok(r.errors.vehicleId);
    assert.ok(r.errors.distance);
  }
});

test("'other' purpose needs a note, and other purposes drop it", () => {
  assert.equal(validateTripForm(form({ purpose: "other", purposeNote: "" }), vehicles).ok, false);
  const r = validateTripForm(form({ purpose: "business", purposeNote: "stale text" }), vehicles);
  assert.equal(r.ok && r.trip.purposeNote, "");
  const o = validateTripForm(form({ purpose: "other", purposeNote: "Volunteer rota" }), vehicles);
  assert.equal(o.ok && o.trip.purposeNote, "Volunteer rota");
});

test("saving a trip records it and remembers the route for next time", () => {
  const withCar = addVehicle(emptyData(), { name: "Car", unit: "miles" });
  assert.equal(withCar.ok, true);
  if (!withCar.ok) return;
  const car = withCar.value;
  const r = saveTrip(withCar.data, form({ vehicleId: car.id, roundTrip: true }), { now: new Date("2026-04-02T10:00:00Z") });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.data.trips.length, 1);
  assert.equal(r.value.distance, 12.5);
  assert.equal(r.data.settings.lastRoute?.from, "Home");
  assert.equal(r.data.settings.lastRoute?.roundTrip, true);
  assert.equal(r.value.createdAt, "2026-04-02T10:00:00.000Z");
});

test("editing keeps the id and does not change the last-used route", () => {
  const base = { ...emptyData(), vehicles };
  const first = saveTrip(base, form({ vehicleId: "v1" }));
  if (!first.ok) throw new Error("setup failed");
  const edited = saveTrip(first.data, form({ vehicleId: "v1", to: "Depot", distance: "20" }), { editingId: first.value.id });
  assert.equal(edited.ok, true);
  if (!edited.ok) return;
  assert.equal(edited.data.trips.length, 1);
  assert.equal(edited.data.trips[0].id, first.value.id);
  assert.equal(edited.data.trips[0].to, "Depot");
  assert.equal(edited.data.settings.lastRoute?.to, "Office");
});

test("vehicles: names are required, unit is locked once trips exist", () => {
  const data = { ...emptyData(), vehicles };
  assert.equal(addVehicle(data, { name: "  ", unit: "km" }).ok, false);
  const t = saveTrip(data, form({ vehicleId: "v1" }));
  if (!t.ok) throw new Error("setup failed");
  const locked = updateVehicle(t.data, "v1", { name: "Car", unit: "km", rates: {} });
  assert.equal(locked.ok, false);
  const renamed = updateVehicle(t.data, "v1", { name: "Family car", unit: "miles", rates: { "2026": 0.66 } });
  assert.equal(renamed.ok && renamed.value.name, "Family car");
  assert.equal(renamed.ok && renamed.value.rates["2026"], 0.66);
});

test("a vehicle with trips can't be deleted; one without can", () => {
  const data = { ...emptyData(), vehicles };
  const t = saveTrip(data, form({ vehicleId: "v1" }));
  if (!t.ok) throw new Error("setup failed");
  assert.equal(removeVehicle(t.data, "v1").ok, false);
  const cleared = removeTrip(t.data, t.value.id);
  assert.equal(removeVehicle(cleared, "v1").ok, true);
});

test("rate rows: a blank rate removes the year, bad years and rates are refused", () => {
  assert.deepEqual(parseRateRows([{ year: "2026", rate: "0.70" }, { year: "2025", rate: "" }, { year: "", rate: "" }]), {
    ok: true,
    rates: { "2026": 0.7 },
  });
  assert.equal(parseRateRows([{ year: "26", rate: "0.7" }]).ok, false);
  assert.equal(parseRateRows([{ year: "2026", rate: "free" }]).ok, false);
});

test("favourites need a name, a route and a distance", () => {
  const data = emptyData();
  assert.equal(addFavourite(data, { name: "", from: "A", to: "B", purpose: "business", vehicleId: null, distance: 5, roundTrip: false }).ok, false);
  assert.equal(addFavourite(data, { name: "School run", from: "A", to: "B", purpose: "other", vehicleId: null, distance: 0, roundTrip: false }).ok, false);
  const ok = addFavourite(data, { name: "School run", from: "A", to: "B", purpose: "other", vehicleId: null, distance: 4.5, roundTrip: true });
  assert.equal(ok.ok && ok.data.favourites.length, 1);
});

test("years and places offered in the pickers come from the data", () => {
  const data = {
    ...emptyData(),
    vehicles,
    trips: [{ id: "t", date: "2024-05-01", from: "Zed", to: "Alpha", purpose: "business", purposeNote: "", vehicleId: "v1", distance: 1, roundTrip: false, odometerStart: null, odometerEnd: null, notes: "", createdAt: "" }],
  };
  assert.deepEqual(yearsIn(data, 2026), [2026, 2024]);
  assert.deepEqual(placesIn(data), ["Alpha", "Zed"]);
});
