/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "../../scripts/serve.mjs";

/** @param {number} port @param {string} path */
async function get(port, path) {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, { redirect: "manual" });
  return { status: res.status, type: res.headers.get("content-type") ?? "", location: res.headers.get("location") ?? "", body: await res.text() };
}

test("the server serves the app at the root and only under the base path when one is set", async () => {
  const root = await startServer({ port: 0 });
  const sub = await startServer({ port: 0, base: "/wayfare" });
  try {
    const rootPort = /** @type {import("node:net").AddressInfo} */ (root.address()).port;
    const subPort = /** @type {import("node:net").AddressInfo} */ (sub.address()).port;
    assert.equal((await get(rootPort, "/")).status, 200);
    assert.match((await get(rootPort, "/src/app/main.js")).type, /javascript/);
    assert.equal((await get(rootPort, "/.git/config")).status, 404);
    assert.equal((await get(subPort, "/")).status, 404);
    const redirect = await get(subPort, "/wayfare");
    assert.equal(redirect.status, 301);
    assert.equal(redirect.location, "/wayfare/");
    assert.equal((await get(subPort, "/wayfare/")).status, 200);
    assert.equal((await get(subPort, "/wayfare/src/ui/styles.css")).status, 200);
    assert.equal((await get(subPort, "/wayfare/../package.json")).status, 404);
  } finally {
    root.close();
    sub.close();
  }
});
