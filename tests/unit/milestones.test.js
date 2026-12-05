/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { milestoneFor } from "../../src/core/milestones.js";

test("first trip and every ten trips are celebrated, nothing else", () => {
  assert.equal(milestoneFor(0, 1), "First trip logged");
  assert.equal(milestoneFor(8, 9), null);
  assert.equal(milestoneFor(9, 10), "10 trips logged");
  assert.equal(milestoneFor(19, 20), "20 trips logged");
  assert.equal(milestoneFor(10, 10), null);
  assert.equal(milestoneFor(5, 4), null);
});
