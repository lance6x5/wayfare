/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { APP_VERSION } from "../../src/core/version.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (/** @type {string} */ rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("package.json, the changelog, the service worker and the app agree on the version", () => {
  const pkg = JSON.parse(read("package.json"));
  const changelogTop = read("CHANGELOG.md").match(/^## (\d+\.\d+\.\d+) — \d{4}-\d{2}-\d{2}$/m);
  const sw = read("sw.js").match(/const VERSION = "([^"]+)"/);
  assert.ok(changelogTop, "CHANGELOG.md has a version heading");
  assert.equal(pkg.version, APP_VERSION);
  assert.equal(changelogTop[1], pkg.version);
  assert.equal(sw?.[1], pkg.version);
});

test("the changelog starts with the agreed heading", () => {
  assert.match(read("CHANGELOG.md"), /^# Changelog\n\n## \d+\.\d+\.\d+ — \d{4}-\d{2}-\d{2}\n- /);
});
