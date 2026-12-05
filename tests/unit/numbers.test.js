/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { round2, parseDecimal, formatNumber } from "../../src/core/numbers.js";

test("round2 rounds halves away from zero, on the decimal value", () => {
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(2.345), 2.35);
  assert.equal(round2(-1.005), -1.01);
  assert.equal(round2(0.1 + 0.2), 0.3);
  assert.equal(round2(12.5), 12.5);
  assert.equal(round2(1e-7), 0);
  assert.equal(round2(-0.001), 0);
  assert.equal(round2(1234567.891), 1234567.89);
});

test("parseDecimal reads what people type and refuses the rest", () => {
  assert.equal(parseDecimal("12"), 12);
  assert.equal(parseDecimal(" 12.5 "), 12.5);
  assert.equal(parseDecimal(".5"), 0.5);
  assert.equal(parseDecimal("1,234.5"), 1234.5);
  assert.equal(parseDecimal(""), null);
  assert.equal(parseDecimal("abc"), null);
  assert.equal(parseDecimal("1e5"), null);
  assert.equal(parseDecimal("-3"), null);
  assert.equal(parseDecimal("1.2.3"), null);
  assert.equal(parseDecimal(undefined), null);
});

test("formatNumber always shows the requested decimals", () => {
  assert.equal(formatNumber(5, 2).replace(/\D/g, "").length >= 3, true);
  assert.match(formatNumber(5, 2), /5\D00$/);
});
