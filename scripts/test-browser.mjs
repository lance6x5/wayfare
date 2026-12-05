/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// Browser tests without npm: starts an installed Chrome or Edge (headless),
// drives it over the DevTools Protocol, and runs the flow in tests/browser/.
// The app is served twice: at the root, and under /wayfare/ as on GitHub Pages.
// A run fails on any 404, any console error, or any request leaving the server.
//   node scripts/test-browser.mjs
// Set CHROME_PATH to use a specific browser.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startServer } from "./serve.mjs";
import { Cdp, Driver, sleep } from "../tests/browser/driver.mjs";
import { runFlow } from "../tests/browser/app-flow.mjs";

const TIMEOUT_MS = 90_000;
const TARGETS = [
  { label: "served at the root", base: "" },
  { label: "served under /wayfare/ (GitHub Pages style)", base: "/wayfare" },
];

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(/** @type {string} */ (p)));
  if (!found) throw new Error("No Chrome or Edge found. Set CHROME_PATH.");
  return /** @type {string} */ (found);
}

/**
 * @typedef {{ console: string[], outside: string[], notFound: string[] }} Problems
 */

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "wayfare-test-"));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "wayfare-test-profile-"));
  const browserPath = findBrowser();
  const browser = spawn(
    browserPath,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-sync",
      "--disable-background-networking",
      "--disable-component-update",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );

  let passed = 0;
  let failed = 0;
  /** @type {Cdp | null} */
  let cdp = null;
  try {
    const wsUrl = await new Promise((resolve, reject) => {
      let buf = "";
      const timer = setTimeout(() => reject(new Error("Browser didn't start")), TIMEOUT_MS);
      browser.stderr.on("data", (chunk) => {
        buf += chunk;
        const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
        if (m) {
          clearTimeout(timer);
          resolve(m[1]);
        }
      });
      browser.once("exit", (code) => reject(new Error(`Browser exited (${code})`)));
    });
    const debugPort = new URL(wsUrl).port;
    const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
    const page = targets.find((/** @type {{ type: string }} */ t) => t.type === "page");
    cdp = await Cdp.connect(page.webSocketDebuggerUrl);
    const driver = new Driver(cdp);

    console.log(`Browser: ${browserPath}`);
    for (const target of TARGETS) {
      /** @type {Problems} */
      const problems = { console: [], outside: [], notFound: [] };
      const server = await startServer({ port: 0, base: target.base });
      const origin = `http://127.0.0.1:${/** @type {import("node:net").AddressInfo} */ (server.address()).port}`;
      const baseUrl = `${origin}${target.base}/`;
      let stopped = false;
      const stopServer = async () => {
        if (stopped) return;
        stopped = true;
        server.closeAllConnections();
        await new Promise((r) => server.close(r));
      };

      cdp.listeners.length = 0;
      cdp.listeners.push((msg) => {
        // Once the server is stopped (offline test), failed requests are expected.
        if (stopped) return;
        if (msg.method === "Network.requestWillBeSent") {
          const url = String(msg.params.request.url);
          if (!url.startsWith("data:") && !url.startsWith("blob:") && !url.startsWith(origin)) problems.outside.push(url);
        } else if (msg.method === "Network.responseReceived") {
          const status = Number(msg.params.response.status);
          if (status >= 400) problems.notFound.push(`${status} ${msg.params.response.url}`);
        } else if (msg.method === "Runtime.exceptionThrown") {
          problems.console.push(msg.params.exceptionDetails.exception?.description ?? "uncaught exception");
        } else if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
          problems.console.push(msg.params.args.map((/** @type {any} */ a) => a.value ?? a.description).join(" "));
        } else if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") {
          problems.console.push(`${msg.params.entry.text} ${msg.params.entry.url ?? ""}`.trim());
        }
      });
      for (const domain of ["Page", "Runtime", "Network", "Log"]) await cdp.send(`${domain}.enable`);
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: false });

      console.log(`\nThe app ${target.label}: ${baseUrl}`);
      /** @type {{ name: string, ok: boolean, detail?: string }[]} */
      let results;
      try {
        results = await runFlow(driver, { base: baseUrl, tmpDir, stopServer });
      } catch (err) {
        results = [{ name: "the flow ran to the end", ok: false, detail: err instanceof Error ? err.message : String(err) }];
      } finally {
        await stopServer();
      }
      results.push(
        { name: "no 404 or other error responses", ok: problems.notFound.length === 0, detail: problems.notFound.slice(0, 3).join("; ") },
        { name: "no requests leave the local server", ok: problems.outside.length === 0, detail: problems.outside.slice(0, 3).join("; ") },
        { name: "no console errors", ok: problems.console.length === 0, detail: problems.console.slice(0, 3).join(" | ") },
      );
      for (const r of results) {
        console.log(`  ${r.ok ? "ok  " : "FAIL"} ${r.name}${!r.ok && r.detail ? ` (${r.detail})` : ""}`);
        r.ok ? passed++ : failed++;
      }
      await sleep(100);
    }
  } finally {
    cdp?.close();
    const exited = new Promise((r) => browser.once("exit", r));
    browser.kill();
    await Promise.race([exited, sleep(5000)]);
    for (const dir of [profile, tmpDir]) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exitCode = failed ? 1 : 0;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
