/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The "Data" section: yearly CSV export, full JSON backup, validated import,
// and the note about where the data lives.
import { h, downloadText } from "../dom.js";
import { buildCsv, CSV_HEADER } from "../../core/csv.js";
import { tripRows, filterTrips } from "../../core/summary.js";
import { buildBackup, parseBackup } from "../../core/backup.js";
import { emptyData, yearsIn } from "../../core/model.js";
import { localIsoDate, formatIsoDate } from "../../core/dates.js";
import { APP_VERSION } from "../../core/version.js";
import { iconLabel, setLabel } from "../../ui/icons.js";

/** @typedef {import("../context.js").AppContext} AppContext */
/** @typedef {import("../context.js").View} View */
/** @typedef {import("../../core/types.js").WayfareData} WayfareData */

/**
 * @param {AppContext} ctx
 * @returns {View}
 */
export function createDataView(ctx) {
  const thisYear = new Date().getFullYear();
  let yearSig = "";

  const csvYear = h("select", { id: "csv-year", name: "csvYear" });
  const csvStatus = h("p", { className: "muted", "aria-live": "polite" });
  const csvBtn = h("button", { type: "button", className: "btn primary" }, ...iconLabel("download", "Download CSV for this year"));
  csvBtn.addEventListener("click", () => {
    const data = ctx.getData();
    const year = csvYear.value === "all" ? null : Number(csvYear.value);
    const trips = year === null ? data.trips : filterTrips(data.trips, { year });
    if (!trips.length) {
      csvStatus.textContent = year === null ? "There are no trips to export yet." : `No trips are recorded for ${year}.`;
      return;
    }
    const name = `wayfare-trips-${year ?? "all-years"}-${localIsoDate()}.csv`;
    downloadText(name, buildCsv(tripRows(trips, data.vehicles)), "text/csv;charset=utf-8");
    csvStatus.textContent = `Downloaded ${name}: ${trips.length} ${trips.length === 1 ? "trip" : "trips"}, with the header row: ${CSV_HEADER.join(", ")}.`;
    ctx.announce(`CSV downloaded with ${trips.length} trips.`);
  });

  const backupBtn = h("button", { type: "button", className: "btn" }, ...iconLabel("download", "Download full JSON backup"));
  backupBtn.addEventListener("click", () => {
    const name = `wayfare-backup-${localIsoDate()}.json`;
    downloadText(name, buildBackup(ctx.getData()), "application/json;charset=utf-8");
    ctx.announce("Backup downloaded.");
  });

  const importPreview = h("div", { className: "card", hidden: true, "aria-live": "polite" });
  const importErrors = h("div", { className: "field-error", hidden: true, "aria-live": "assertive" });
  const importFile = h("input", { type: "file", id: "import-file", accept: "application/json,.json" });
  importFile.addEventListener("change", async () => {
    const file = importFile.files?.[0];
    importPreview.hidden = true;
    importErrors.hidden = true;
    importErrors.replaceChildren();
    if (!file) return;
    let text;
    try {
      text = await file.text();
    } catch {
      importErrors.hidden = false;
      importErrors.textContent = "That file couldn't be read. Try the backup again.";
      return;
    }
    const parsed = parseBackup(text);
    if (!parsed.ok) {
      importErrors.hidden = false;
      importErrors.replaceChildren(
        h("p", {}, "This backup wasn't imported. Nothing has changed."),
        h("ul", {}, ...parsed.errors.map((e) => h("li", {}, e))),
      );
      ctx.announce("That backup couldn't be imported.", { error: true });
      return;
    }
    const d = parsed.data;
    importPreview.hidden = false;
    importPreview.replaceChildren(
      h("h3", {}, "Ready to import"),
      h("p", {}, `${d.vehicles.length} vehicles, ${d.trips.length} trips and ${d.favourites.length} favourite routes${parsed.exportedAt ? `, saved ${formatIsoDate(parsed.exportedAt.slice(0, 10))}` : ""}.`),
      h("p", { className: "notice-line" }, "Importing replaces everything in this browser with the backup. Export a backup first if you want to keep what is here now."),
      h("div", { className: "actions" },
        h("button", {
          type: "button",
          className: "btn primary",
          onclick: () => {
            const current = ctx.getData();
            if (ctx.commit({ ...d, settings: { ...d.settings, theme: current.settings.theme } })) {
              importPreview.hidden = true;
              importFile.value = "";
              ctx.announce("Backup imported. Your data has been replaced.");
            }
          },
        }, "Replace my data with this backup"),
        h("button", {
          type: "button",
          className: "btn ghost",
          onclick: () => {
            importPreview.hidden = true;
            importFile.value = "";
            ctx.announce("Import cancelled. Nothing has changed.");
          },
        }, "Cancel"),
      ),
    );
  });

  let eraseArmed = false;
  const eraseBtn = h("button", { type: "button", className: "btn ghost danger" }, ...iconLabel("trash", "Erase all data in this browser"));
  eraseBtn.addEventListener("click", () => {
    if (!eraseArmed) {
      eraseArmed = true;
      setLabel(eraseBtn, "Yes, erase everything");
      ctx.announce("Press the button again to confirm. This cannot be undone.");
      return;
    }
    eraseArmed = false;
    setLabel(eraseBtn, "Erase all data in this browser");
    const current = ctx.getData();
    const blank = emptyData();
    if (ctx.commit({ ...blank, settings: { ...blank.settings, theme: current.settings.theme, sound: current.settings.sound } })) {
      ctx.announce("All trips, vehicles and favourites have been erased.");
    }
  });

  const root = h("section", { className: "view", id: "view-data", "aria-labelledby": "h-data" },
    h("h1", { id: "h-data", className: "view-title" }, "Data"),
    h("div", { className: "card notice", role: "note" },
      h("h2", {}, "Where your data lives"),
      h("p", {}, "Wayfare keeps everything in this browser, on this device. Nothing is uploaded. Clearing the site data, using a private window, or switching browsers or computers can erase it."),
      h("p", {}, "Export a full JSON backup regularly, and keep it somewhere safe."),
    ),
    h("div", { className: "two-col" },
      h("section", { className: "card", "aria-labelledby": "h-csv" },
        h("h2", { id: "h-csv" }, "Export trips to CSV"),
        h("p", { className: "muted" }, "One row per trip, with a fixed header row. Open it in any spreadsheet."),
        h("div", { className: "field" }, h("label", { for: "csv-year" }, "Which trips"), csvYear),
        h("div", { className: "actions" }, csvBtn),
        csvStatus,
      ),
      h("section", { className: "card", "aria-labelledby": "h-backup" },
        h("h2", { id: "h-backup" }, "Backup and restore"),
        h("p", { className: "muted" }, "A full backup holds every vehicle, trip, favourite and setting. Import checks the file before anything changes."),
        h("div", { className: "actions" }, backupBtn),
        h("div", { className: "field" },
          h("label", { for: "import-file" }, "Import a backup file"),
          importFile,
        ),
        importErrors,
        importPreview,
      ),
    ),
    h("section", { className: "card", "aria-labelledby": "h-erase" },
      h("h2", { id: "h-erase" }, "Erase"),
      h("p", { className: "muted" }, "Removes every vehicle, trip and favourite from this browser. Export a backup first."),
      h("div", { className: "actions" }, eraseBtn),
    ),
    h("p", { className: "muted version" }, `Wayfare version ${APP_VERSION}`),
  );

  /** @param {WayfareData} data */
  function fillYears(data) {
    const years = yearsIn(data, thisYear);
    const sig = years.join(",");
    if (sig !== yearSig) {
      yearSig = sig;
      const prev = csvYear.value;
      csvYear.replaceChildren(
        h("option", { value: "all" }, "All years"),
        ...years.map((y) => h("option", { value: String(y) }, String(y))),
      );
      csvYear.value = prev && [...csvYear.options].some((o) => o.value === prev) ? prev : String(thisYear);
    }
  }

  return {
    el: root,
    enter() {
      fillYears(ctx.getData());
    },
    update() {
      fillYears(ctx.getData());
    },
  };
}
