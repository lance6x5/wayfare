/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/** @param {string} dir @returns {string[]} */
function listFiles(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => {
    const rel = `${dir}/${d.name}`;
    return d.isDirectory() ? listFiles(rel) : [rel];
  });
}

test("every precached file exists and every precache path is relative", () => {
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const block = sw.split("// PRECACHE-START")[1].split("// PRECACHE-END")[0];
  const entries = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(entries.length > 5);
  for (const e of entries) {
    assert.ok(!e.startsWith("/"), `${e} must be relative`);
    if (e === "./") continue;
    assert.ok(fs.existsSync(path.join(ROOT, e)), `${e} is precached but missing`);
  }
});

test("the app shell list covers every app source file", () => {
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  for (const f of listFiles("src")) {
    if (!f.endsWith(".js") && !f.endsWith(".css")) continue;
    assert.ok(sw.includes(`"${f}"`), `${f} is missing from the precache list`);
  }
});

test("the manifest and the app use relative URLs only", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.webmanifest"), "utf8"));
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  for (const icon of manifest.icons) assert.ok(!icon.src.startsWith("/"));
  const files = ["index.html", "sw.js", "manifest.webmanifest", ...listFiles("src")];
  const absolute = /(href|src|from|import\(|url\()\s*=?\s*\(?["']\/[^/]/;
  for (const f of files) {
    const text = fs.readFileSync(path.join(ROOT, f), "utf8");
    assert.ok(!absolute.test(text), `${f} has a root-relative URL`);
  }
});
