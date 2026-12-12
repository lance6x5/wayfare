<!-- Wayfare · © 2026 Silverlight DevTech. All rights reserved. -->
# Wayfare

A mileage log for business, medical, charity and moving drives. Log each trip, keep a rate per unit for each vehicle and year, and print a yearly report for taxes or expense claims.

Use it online: https://lance6x5.github.io/wayfare/

## What it does

- **Vehicles**: a name, miles or km, and the rate per unit for each year you enter.
- **Trips**: date, from, to, purpose (business, medical, charity, moving, or other with a note), distance typed or worked out from start and end odometer readings, a round-trip switch that doubles the distance, the vehicle, and notes.
- **Favourite routes** and a quick add that starts with your last route filled in.
- **Year view**: totals, deduction value (distance times your rate), trips by purpose, a monthly chart, and filters for year, purpose and vehicle. Distances can be shown in miles or km.
- **Report**: a printable page for one year (Print, or Save as PDF).
- **Data**: export a CSV for one year or all years, download a full JSON backup, and import a backup (it is checked before anything is replaced).

## Rates are yours to enter

Wayfare doesn't know official rates and doesn't set one. Check the rate your tax office or employer publishes for your country and the year, and enter it under Vehicles. A trip with no rate for its year is counted in the distance but not in the deduction, and the app says so.

## Where your data lives

Everything is stored in this browser, on this device, in localStorage. Nothing is uploaded. Clearing site data, using a private window, or changing browser or computer can erase it. Export a JSON backup regularly and keep it somewhere safe.

## Run it

- Windows: double-click `start.cmd`. It uses Node.js if installed, otherwise the PowerShell server built into Windows.
- Mac: double-click `start.command` (needs Node.js 22 or later).
- Anywhere with Node.js 22 or later: `node scripts/serve.mjs`, then open http://localhost:5211/ (`--port=NNNN` to change the port, `--base=/wayfare` to test under a sub-path).

The app works offline after the first visit. It has no build step and no npm dependencies.

## Test

- `npm test`: unit tests (distance maths, deduction rounding, CSV escaping, filters, backup validation, odometer checks, version and contrast checks).
- `npm run typecheck`: type-checks the JavaScript using the TypeScript copy bundled with VS Code (no npm install).
- `npm run test:browser`: drives Chrome or Edge headlessly through the whole app, at the root and under `/wayfare/`, then stops the server and checks it still works offline. Fails on any 404, console error or outside request. Set `CHROME_PATH` to pick a browser.

## Files

- `index.html`, `src/app/` (screens and start-up), `src/core/` (the logic, no DOM), `src/ui/` (styles, icons and motion), `fonts/` (Barlow and Barlow Condensed, see THIRD-PARTY-NOTICES.md), `sw.js` (offline cache), `manifest.webmanifest`.
- `scripts/` (local server, type check, browser test runner), `tests/` (unit and browser tests).
- `CHANGELOG.md` lists the versions.
