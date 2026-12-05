/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// The end-to-end flow, run in a real browser against the app. Every click and
// key goes through Input.dispatch*, the same path as a person's mouse or keyboard.
// Steps run in order; a failed step stops the flow, because later steps need it.
import fs from "node:fs";
import path from "node:path";
import { sleep } from "./driver.mjs";

/**
 * @typedef {object} FlowContext
 * @property {string} base        the app's URL, ending in /
 * @property {string} tmpDir      a folder for the backup files this run writes
 * @property {() => Promise<void>} stopServer  shuts the local server down (offline test)
 */

/**
 * @param {import("./driver.mjs").Driver} d
 * @param {FlowContext} ctx
 * @returns {Promise<{ name: string, ok: boolean, detail?: string }[]>}
 */
export async function runFlow(d, ctx) {
  /** @type {{ name: string, ok: boolean, detail?: string }[]} */
  const results = [];
  /** @param {string} name @param {boolean} cond @param {string} [detail] */
  const expect = (name, cond, detail) => {
    results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
  };
  /** @returns {Promise<any>} */
  const stored = () => d.eval("JSON.parse(localStorage.getItem('wayfare.data.v1') ?? 'null')");
  const visible = (/** @type {string} */ sel) =>
    `(() => { const el = document.querySelector(${JSON.stringify(sel)}); return Boolean(el && el.offsetParent !== null); })()`;
  const text = (/** @type {string} */ sel) => d.eval(`document.querySelector(${JSON.stringify(sel)})?.textContent?.trim() ?? null`);
  const count = (/** @type {string} */ sel) => d.eval(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
  const toast = () => d.eval("document.getElementById('status').textContent.trim()");

  // 1. The page loads from the server, with the app shell in place.
  await d.navigate(ctx.base);
  await d.waitFor(`document.querySelector('#view .view:not([hidden]) h1')`, "the first section");
  expect("the page loads and the start section shows", await d.eval("Boolean(document.querySelector('#view-log h1'))"), "no log section");
  expect("the start-up error panel is removed", await d.eval("!document.getElementById('boot-error')"), "boot-error still present");
  expect("the page has the Content-Security-Policy", await d.eval("Boolean(document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]'))"), "no CSP meta");
  expect("five sections are in the navigation", (await count("nav.tabs a[data-route]")) === 5, "nav count");
  expect("the log form is hidden until a vehicle exists", await d.eval("document.getElementById('trip-form').hidden === true"), "form visible");
  expect("an empty state explains the next step", await d.eval("!document.querySelector('#view-log .notice').hidden"), "no note");

  // 2. Add a vehicle and enter its rate for a year (real keys and clicks).
  await d.click("nav.tabs a[data-route=vehicles]");
  await d.waitFor(`document.getElementById('veh-name')`, "the vehicles form");
  await d.click("#veh-name");
  await d.type("Family car");
  await d.choose("#veh-unit", "miles");
  await d.click("#view-vehicles button[type=submit]", "Add vehicle");
  await d.waitFor(`document.querySelector('.vehicle-card h2')?.textContent === 'Family car'`, "the new vehicle card");
  expect("a vehicle is added and listed", true);
  expect("the toast confirms the vehicle", (await toast()).includes("Added Family car"), await toast());
  await d.click("#view-vehicles .vehicle-card input[name=year]");
  await d.type("2026");
  await d.click("#view-vehicles .vehicle-card input[name=rate]");
  await d.type("0.70");
  await d.click("#view-vehicles .vehicle-card button[type=submit]", "Save vehicle");
  await d.waitFor(`(JSON.parse(localStorage.getItem('wayfare.data.v1') ?? '{}').vehicles ?? [])[0]?.rates?.['2026'] === 0.7`, "the saved rate");
  expect("the rate for 2026 is saved", true);

  // 3. Log a round trip, then check it is saved and the quick-add form remembers the route.
  await d.click("nav.tabs a[data-route=log]");
  await d.waitFor(`!document.getElementById('trip-form').hidden`, "the trip form");
  expect("the vehicle is chosen for the new trip", await d.eval("document.getElementById('trip-vehicle').value !== ''"), "no vehicle chosen");
  await d.click("#trip-from");
  await d.type("Home");
  await d.click("#trip-to");
  await d.type("Office");
  await d.click("#trip-distance");
  await d.type("12.5");
  await d.click("#trip-round");
  await d.waitFor(`document.getElementById('trip-preview').textContent.includes('25.00')`, "the preview of 25.00");
  expect("the preview doubles the round trip", true);
  await d.click("#trip-form button[type=submit]", "Save trip");
  await d.waitFor(`document.querySelectorAll('#view-log .trip-item').length === 1`, "the saved trip");
  expect("the trip is saved and listed", (await count("#view-log .trip-item")) === 1);
  expect("the toast confirms the trip", (await toast()).includes("Trip saved: Home to Office"), await toast());
  expect("the glance shows the year's distance", (await text("#view-log .glance .visually-hidden")) === "25.00", await text("#view-log .glance .visually-hidden"));
  expect("the next trip starts with the last route filled in", await d.eval(
    "document.getElementById('trip-from').value === 'Home' && document.getElementById('trip-to').value === 'Office' && document.getElementById('trip-distance').value === '12.5' && document.getElementById('trip-round').checked",
  ), "quick add not pre-filled");

  // 4. Odometer mode: a backwards reading is refused, then a valid one is saved.
  await d.click("#mode-odo");
  await d.click("#trip-round");
  await d.click("#trip-odo-start");
  await d.type("1000");
  await d.click("#trip-odo-end");
  await d.type("990");
  await d.click("#trip-form button[type=submit]", "Save trip");
  await d.waitFor(`document.querySelector('#err-trip-odo-end') && !document.querySelector('#err-trip-odo-end').hidden`, "the odometer error");
  expect("an odometer that goes backwards is refused", (await text("#err-trip-odo-end")).includes("lower than the start"), await text("#err-trip-odo-end"));
  expect("the refused trip isn't saved", (await count("#view-log .trip-item")) === 1);
  await d.clear("#trip-odo-end");
  await d.type("1010");
  await d.click("#trip-form button[type=submit]", "Save trip");
  await d.waitFor(`document.querySelectorAll('#view-log .trip-item').length === 2`, "the second trip");
  expect("a valid odometer trip is saved", (await count("#view-log .trip-item")) === 2);

  // 5. A favourite route: save the current route, then use it.
  await d.click("#fav-name");
  await d.type("Commute");
  await d.click("#view-log .fav-save button");
  await d.waitFor(`document.querySelectorAll('.fav-item').length === 1`, "the favourite");
  expect("a favourite route is saved", (await count(".fav-item")) === 1);
  await d.click("#view-log .fav-use");
  expect("using a favourite fills the form", await d.eval("document.getElementById('trip-from').value === 'Home'"), "favourite not used");

  // 6. Keyboard: Enter on a focused navigation link opens that section.
  await d.eval("document.querySelector('nav.tabs a[data-route=year]').focus()");
  await d.press("Enter");
  await d.waitFor(`location.hash === '#year'`, "the year section via keyboard");
  expect("Enter on a tab opens its section", true);

  // 7. The year view: totals from both trips, the deduction value, filters, units.
  await d.waitFor(`document.querySelector('#view-year .total-distance .visually-hidden')?.textContent === '35.00'`, "the year's distance of 35.00");
  expect("the year distance is 35.00 (25 round trip + 10)", true);
  await d.waitFor(`document.querySelector('#view-year .total-deduction .count-num')?.textContent === '24.50'`, "the deduction of 24.50");
  expect("the deduction is 24.50 at 0.70 per mile", true);
  expect("two trips are listed for the year", (await count("#view-year .trip-list > li")) === 2);
  expect("no missing-rate notice when a rate exists", await d.eval("document.querySelector('#view-year .notice').hidden === true"), "notice shown");
  await d.choose("#year-purpose", "medical");
  await d.waitFor(`document.querySelectorAll('#view-year .trip-list > li').length === 0`, "the purpose filter");
  expect("the purpose filter empties the list and shows a message", await d.eval("!document.querySelector('#view-year .empty-state').hidden"), "no empty message");
  await d.choose("#year-purpose", "all");
  await d.waitFor(`document.querySelectorAll('#view-year .trip-list > li').length === 2`, "the purpose filter cleared");
  await d.choose("#year-unit", "km");
  await d.waitFor(`document.querySelector('#view-year .total-distance .visually-hidden')?.textContent === '56.33'`, "35 miles in km");
  expect("distances convert to km (35 miles = 56.33 km)", true);
  await d.choose("#year-unit", "miles");
  await d.waitFor(`document.querySelector('#view-year .total-distance .visually-hidden')?.textContent === '35.00'`, "back to miles");

  // 8. Reload: the data is still there.
  await d.reload();
  await d.waitFor(`document.querySelector('#view-year .total-distance .visually-hidden')?.textContent === '35.00'`, "the year after reload");
  expect("data survives a reload", (await stored()).trips.length === 2);

  // 9. The printable report.
  await d.click("nav.tabs a[data-route=report]");
  await d.waitFor(`document.querySelector('#report-doc h2')?.textContent.startsWith('Trips in')`, "the report");
  const report = await text("#report-doc");
  expect("the report lists vehicles, purposes and every trip", report.includes("Family car") && report.includes("Home") && report.includes("Deduction value"), report.slice(0, 120));
  expect("the report has a print button", (await count("#view-report .report-controls button")) === 1);

  // 10. Data: CSV, backup download, import checks, erase, import again.
  await d.click("nav.tabs a[data-route=data]");
  await d.waitFor(`document.getElementById('csv-year')`, "the data section");
  await d.click("#view-data button", "Download CSV for this year");
  await d.waitFor(`document.getElementById('view-data').textContent.includes('Downloaded wayfare-trips-')`, "the CSV download note");
  expect("a CSV is downloaded for the year", true);
  await d.click("#view-data button", "Download full JSON backup");
  await d.waitFor(`document.getElementById('status').textContent.includes('Backup downloaded')`, "the backup toast");
  expect("a JSON backup is downloaded", true);

  const badPath = path.join(ctx.tmpDir, "bad-backup.json");
  fs.writeFileSync(badPath, JSON.stringify({ format: "wayfare-backup", schema: 1, data: { vehicles: [], trips: [{ id: "x", date: "2026-02-30" }] } }));
  await d.setFile("#import-file", badPath);
  await d.waitFor(`document.querySelector('#view-data .field-error:not([hidden])')`, "the import error");
  expect("a bad backup is refused with the reasons", (await text("#view-data .field-error:not([hidden])")).includes("wasn't imported"), "no error shown");
  expect("a refused backup changes nothing", (await stored()).trips.length === 2);

  const backup = {
    format: "wayfare-backup",
    schema: 1,
    exportedAt: new Date().toISOString(),
    data: (await stored()),
  };
  const goodPath = path.join(ctx.tmpDir, "good-backup.json");
  fs.writeFileSync(goodPath, JSON.stringify(backup));

  await d.click("#view-data button", "Erase all data in this browser");
  await d.click("#view-data button", "Yes, erase everything");
  await d.waitFor(`(JSON.parse(localStorage.getItem('wayfare.data.v1')).trips).length === 0`, "the erase");
  expect("erase removes every trip", true);

  await d.setFile("#import-file", goodPath);
  await d.waitFor(`document.getElementById('view-data').textContent.includes('Ready to import')`, "the import preview");
  await d.click("#view-data button", "Replace my data with this backup");
  await d.waitFor(`(JSON.parse(localStorage.getItem('wayfare.data.v1')).trips).length === 2`, "the import");
  expect("a valid backup replaces the data", true);

  // 11. Theme: the header button cycles and the choice is remembered.
  await d.click("#theme-toggle");
  await d.waitFor(`document.documentElement.dataset.theme === 'light'`, "light theme");
  await d.reload();
  await d.waitFor(`document.documentElement.dataset.theme === 'light'`, "the remembered theme");
  expect("the theme choice survives a reload", true);
  await d.click("#theme-toggle");
  await d.click("#theme-toggle");
  await d.waitFor(`!document.documentElement.hasAttribute('data-theme')`, "automatic theme");
  expect("the theme cycles back to automatic", true);

  // 12. Celebration sound: off by default, toggled from the header.
  expect("celebration sound is off by default", (await d.eval("document.getElementById('sound-toggle').getAttribute('aria-pressed')")) === "false");
  await d.click("#sound-toggle");
  await d.waitFor(`document.getElementById('sound-toggle').getAttribute('aria-pressed') === 'true'`, "sound on");
  await d.click("#sound-toggle");
  await d.waitFor(`document.getElementById('sound-toggle').getAttribute('aria-pressed') === 'false'`, "sound off");

  // 13. Delete a trip (two steps, so a slip doesn't lose data).
  await d.click("nav.tabs a[data-route=log]");
  await d.waitFor(`document.querySelectorAll('#view-log .trip-item').length === 2`, "two trips");
  await d.click("#view-log .trip-item .row-actions button", "Delete");
  await d.waitFor(`document.querySelector('#view-log .trip-item .row-actions button:last-child')?.textContent === 'Really delete?'`, "the confirm step");
  await d.click("#view-log .trip-item .row-actions button", "Really delete?");
  await d.waitFor(`document.querySelectorAll('#view-log .trip-item').length === 1`, "one trip left");
  expect("a trip deletes after the second press", (await stored()).trips.length === 1);

  // 14. Offline: stop the server, reload, and the app still runs from its cache.
  await d.eval("navigator.serviceWorker.ready.then(() => true)");
  await sleep(300);
  await ctx.stopServer();
  await d.reload();
  await d.waitFor(`document.querySelector('#view .view:not([hidden]) h1')`, "the app offline", 15000);
  expect("the app loads with the server stopped", await d.eval("!document.getElementById('boot-error')"), "offline boot failed");
  expect("the saved trip is still there offline", (await d.eval("JSON.parse(localStorage.getItem('wayfare.data.v1')).trips.length")) === 1);
  expect("the app shell is cached by the service worker", await d.eval("caches.keys().then((k) => k.some((n) => n.startsWith('wayfare-shell-')))"), "no shell cache");

  return results;
}
