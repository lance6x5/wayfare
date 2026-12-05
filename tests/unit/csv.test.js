/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { csvField, csvLine, buildCsv, CSV_HEADER } from "../../src/core/csv.js";

test("fields with commas, quotes or line breaks are quoted, quotes doubled", () => {
  assert.equal(csvField("plain"), "plain");
  assert.equal(csvField("a,b"), '"a,b"');
  assert.equal(csvField('say "hi"'), '"say ""hi"""');
  assert.equal(csvField("line one\nline two"), '"line one\nline two"');
  assert.equal(csvField("carriage\r\nreturn"), '"carriage\r\nreturn"');
  assert.equal(csvField(null), "");
  assert.equal(csvField(12.5), "12.5");
});

test("a line joins escaped fields with commas", () => {
  assert.equal(csvLine(["x", "y,z", 'q"']), 'x,"y,z","q"""');
});

test("the file has the fixed header first and CRLF line endings", () => {
  assert.deepEqual([...CSV_HEADER], [
    "Date", "From", "To", "Purpose", "Purpose note", "Vehicle", "Unit", "Distance one way",
    "Round trip", "Total distance", "Rate per unit", "Deduction", "Notes",
  ]);
  const csv = buildCsv([["2026-01-01", "A", "B", "Business", "", "Car", "miles", "1.00", "No", "1.00", "0.7", "0.70", ""]]);
  const lines = csv.split("\r\n");
  assert.equal(lines[0], CSV_HEADER.join(","));
  assert.equal(lines.length, 3);
  assert.equal(lines[2], "");
});
