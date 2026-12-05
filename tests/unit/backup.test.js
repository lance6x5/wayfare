/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBackup, parseBackup, BACKUP_FORMAT } from "../../src/core/backup.js";
import { validateData, emptyData } from "../../src/core/validate.js";
import { parseStoredData, serialiseData } from "../../src/core/storage.js";
import { saveTrip, addVehicle } from "../../src/core/model.js";

function sample() {
  const v = addVehicle(emptyData(), { name: "Car", unit: "miles" });
  if (!v.ok) throw new Error("setup");
  v.data.vehicles[0].rates["2026"] = 0.7;
  const t = saveTrip(v.data, {
    date: "2026-06-01", from: "Home", to: "Clinic", purpose: "medical", purposeNote: "", vehicleId: v.value.id,
    roundTrip: true, mode: "typed", distance: "8", odometerStart: "", odometerEnd: "", notes: "Check-up, bring form",
  });
  if (!t.ok) throw new Error("setup");
  return t.data;
}

/** @returns {any} */
const valid = () => JSON.parse(buildBackup(sample(), new Date("2026-06-02T09:00:00Z")));

test("a backup round-trips exactly", () => {
  const data = sample();
  const back = parseBackup(buildBackup(data, new Date("2026-06-02T09:00:00Z")));
  assert.equal(back.ok, true);
  if (back.ok) {
    assert.deepEqual(back.data.trips, data.trips);
    assert.deepEqual(back.data.vehicles, data.vehicles);
    assert.equal(back.exportedAt, "2026-06-02T09:00:00.000Z");
  }
});

test("import refuses files that are not Wayfare backups", () => {
  assert.equal(parseBackup("not json").ok, false);
  assert.equal(parseBackup("[]").ok, false);
  assert.match(parseBackup(JSON.stringify({ format: "other", schema: 1, data: {} })).errors[0], /isn't a Wayfare backup/);
  const future = { format: BACKUP_FORMAT, schema: 2, data: {} };
  assert.match(parseBackup(JSON.stringify(future)).errors[0], /version 2/);
});

test("import checks every trip and names the problem", () => {
  const badDate = valid();
  badDate.data.trips[0].date = "2026-02-30";
  const checkA = parseBackup(JSON.stringify(badDate));
  assert.equal(checkA.ok, false);
  if (!checkA.ok) assert.ok(checkA.errors.some((e) => /real day/.test(e)));

  const badPurpose = valid();
  badPurpose.data.trips[0].purpose = "holiday";
  const checkB = parseBackup(JSON.stringify(badPurpose));
  assert.equal(checkB.ok, false);
  if (!checkB.ok) assert.ok(checkB.errors.some((e) => /unknown purpose/.test(e)));
});

test("import rejects trips that point at a missing vehicle, or bad distances", () => {
  const ghost = valid();
  ghost.data.trips[0].vehicleId = "ghost";
  const checkA = validateData(ghost.data);
  assert.equal(checkA.ok, false);
  if (!checkA.ok) assert.ok(checkA.errors.some((e) => /isn't in the backup/.test(e)));

  const negative = valid();
  negative.data.trips[0].distance = -3;
  const checkB = validateData(negative.data);
  assert.equal(checkB.ok, false);
  if (!checkB.ok) assert.ok(checkB.errors.some((e) => /distance/.test(e)));
});

test("import rejects an odometer that goes backwards and bad rates", () => {
  const bad = valid();
  bad.data.trips[0].odometerStart = 500;
  bad.data.trips[0].odometerEnd = 400;
  bad.data.vehicles[0].rates["20x6"] = 1;
  const r = validateData(bad.data);
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.ok(r.errors.some((e) => /lower than the start/.test(e)));
    assert.ok(r.errors.some((e) => /isn't a year/.test(e)));
  }
});

test("a backup without favourites or settings still imports, with defaults", () => {
  const minimal = { format: BACKUP_FORMAT, schema: 1, data: { vehicles: [], trips: [] } };
  const r = parseBackup(JSON.stringify(minimal));
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.deepEqual(r.data.favourites, []);
    assert.deepEqual(r.data.settings, { theme: "auto", sound: false, displayUnit: "miles", lastRoute: null });
  }
});

test("duplicate ids are refused", () => {
  const bad = valid();
  bad.data.trips.push({ ...bad.data.trips[0] });
  assert.equal(validateData(bad.data).ok, false);
});

test("stored data: missing is empty, corrupt is reported, storage round-trips", () => {
  assert.deepEqual(parseStoredData(null), { ok: true, data: null });
  assert.equal(parseStoredData("{oops").ok, false);
  assert.equal(parseStoredData(JSON.stringify({ schema: 9 })).ok, false);
  const back = parseStoredData(serialiseData(sample()));
  assert.equal(back.ok && back.data?.trips.length, 1);
});
