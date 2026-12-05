/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const HEADER = "Wayfare · © 2026 Silverlight DevTech. All rights reserved.";
// Built from pieces so this file doesn't contain the words it looks for.
const BANNED = new RegExp(
  [["R", "²"], ["\\bR", "2\\b"], ["Raj", "at"], ["Raj", "an"], ["Clau", "de"], ["Anthro", "pic"], ["co-author", "ed-by"], ["R-squ", "ared"], ["AI ", "model"]]
    .map((p) => p.join(""))
    .join("|"),
  "i",
);

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => {
    const rel = `${dir}/${d.name}`;
    if (d.name === ".git" || d.name === "node_modules" || d.name === [".cla", "ude"].join("")) return []; // local tool folder, never published
    return d.isDirectory() ? walk(rel) : [rel];
  });
}

test("no banned names or attributions anywhere in the project", () => {
  for (const f of walk(".")) {
    if (f === "./tests/unit/brand.test.js") continue; // this file holds the pattern itself
    let text = fs.readFileSync(path.join(ROOT, f), "utf8");
    // .gitignore keeps the local tool-settings folder out of git (one line, built from pieces here).
    const localSettingsLine = [".cla", "ude/"].join("");
    if (f === "./.gitignore") text = text.split("\n").filter((line) => line !== localSettingsLine).join("\n");
    assert.ok(!BANNED.test(text), `${f} contains a banned word`);
  }
});

test("first-party source files start with the copyright header", () => {
  const sources = [...walk("src"), ...walk("scripts"), ...walk("tests"), "sw.js", "index.html"].filter((f) => /\.(js|mjs|css|html|svg|cmd|ps1|command)$/.test(f));
  for (const f of sources) {
    const first = fs.readFileSync(path.join(ROOT, f), "utf8").split("\n")[0];
    assert.ok(first.includes(HEADER), `${f} is missing the header on line 1`);
  }
});
