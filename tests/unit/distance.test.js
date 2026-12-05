/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { odometerDistance, totalDistance, convertDistance, distanceProblem, KM_PER_MILE } from "../../src/core/distance.js";

test("odometer difference is the distance, rounded to 2 decimals", () => {
  assert.deepEqual(odometerDistance(1000, 1010.5), { ok: true, value: 10.5 });
  assert.deepEqual(odometerDistance(1000.1, 1010.3), { ok: true, value: 10.2 });
  assert.deepEqual(odometerDistance(0, 0), { ok: true, value: 0 });
});

test("an odometer that goes backwards is rejected, not made positive", () => {
  const r = odometerDistance(1000, 990);
  assert.equal(r.ok, false);
  assert.match(r.error, /lower than the start/);
});

test("odometer readings must be numbers, 0 or more", () => {
  assert.equal(odometerDistance(NaN, 10).ok, false);
  assert.equal(odometerDistance(-5, 10).ok, false);
  assert.equal(odometerDistance(10, Infinity).ok, false);
});

test("a round trip doubles the one-way distance", () => {
  assert.equal(totalDistance(12.5, true), 25);
  assert.equal(totalDistance(12.5, false), 12.5);
  assert.equal(totalDistance(3.335, true), 6.67);
});

test("miles and km convert both ways", () => {
  assert.equal(KM_PER_MILE, 1.609344);
  assert.ok(Math.abs(convertDistance(10, "miles", "km") - 16.09344) < 1e-9);
  assert.ok(Math.abs(convertDistance(16.09344, "km", "miles") - 10) < 1e-9);
  assert.equal(convertDistance(7, "km", "km"), 7);
});

test("distance problems are explained in plain words", () => {
  assert.equal(distanceProblem(0), "The distance must be more than 0.");
  assert.match(distanceProblem(-1), /number/);
  assert.match(distanceProblem(100001), /at most/);
  assert.equal(distanceProblem(12.5), null);
});
