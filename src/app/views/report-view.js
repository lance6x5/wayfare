/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The printable report for one year: totals, by vehicle, by purpose and every
// trip. The page's print styles hide the controls, so Print gives a clean sheet.
import { h, emptyState } from "../dom.js";
import { filterTrips, summarise, sortTrips, tripDeduction, rateFor, tripTotal } from "../../core/summary.js";
import { yearsIn } from "../../core/model.js";
import { formatNumber } from "../../core/numbers.js";
import { formatIsoDate, localIsoDate } from "../../core/dates.js";
import { convertDistance } from "../../core/distance.js";
import { PURPOSES, PURPOSE_LABELS, UNIT_LABELS } from "../../core/types.js";
import { RATE_NOTE } from "./vehicles-view.js";
import { iconLabel } from "../../ui/icons.js";

/** @typedef {import("../context.js").AppContext} AppContext */
/** @typedef {import("../context.js").View} View */
/** @typedef {import("../../core/types.js").WayfareData} WayfareData */

/**
 * @param {AppContext} ctx
 * @returns {View}
 */
export function createReportView(ctx) {
  const thisYear = new Date().getFullYear();
  let year = thisYear;
  let yearSig = "";

  const yearSel = h("select", { id: "report-year", name: "year" });
  const printBtn = h("button", { type: "button", className: "btn primary", onclick: () => window.print() }, ...iconLabel("print", "Print or save as PDF"));
  const controls = h("div", { className: "report-controls no-print card" },
    h("div", { className: "field" }, h("label", { for: "report-year" }, "Year"), yearSel),
    printBtn,
    h("p", { className: "muted" }, "Printing hides these controls. Choose “Save as PDF” in the print dialog to keep a copy."),
  );
  yearSel.addEventListener("change", () => {
    year = Number(yearSel.value);
    update();
  });

  const doc = h("article", { className: "report-doc", id: "report-doc", "aria-live": "polite" });
  const root = h("section", { className: "view", id: "view-report", "aria-labelledby": "h-report" },
    h("h1", { id: "h-report", className: "view-title no-print" }, "Report"),
    controls,
    doc,
  );

  /** @param {WayfareData} data */
  function fillYears(data) {
    const years = yearsIn(data, thisYear);
    if (!years.includes(year)) year = years[0] ?? thisYear;
    const sig = years.join(",");
    if (sig !== yearSig) {
      yearSig = sig;
      yearSel.replaceChildren(...years.map((y) => h("option", { value: String(y) }, String(y))));
    }
    yearSel.value = String(year);
  }

  /** @param {WayfareData} data */
  function render(data) {
    const unit = data.settings.displayUnit;
    const unitLabel = UNIT_LABELS[unit];
    const trips = sortTrips(filterTrips(data.trips, { year }), "asc");
    const s = summarise(trips, data.vehicles, unit);
    const vehiclesById = new Map(data.vehicles.map((v) => [v.id, v]));

    /** @type {Node[]} */
    const parts = [
      h("header", { className: "report-head" },
        h("p", { className: "eyebrow" }, "Wayfare mileage report"),
        h("h2", {}, `Trips in ${year}`),
        h("p", { className: "muted" }, `Prepared ${formatIsoDate(localIsoDate())}. Distances are shown in ${unitLabel}.`),
      ),
      h("dl", { className: "report-totals" },
        h("div", {}, h("dt", {}, "Trips"), h("dd", {}, String(s.count))),
        h("div", {}, h("dt", {}, `Distance (${unitLabel})`), h("dd", {}, formatNumber(s.distance, 2))),
        h("div", {}, h("dt", {}, "Deduction value"), h("dd", {}, formatNumber(s.deduction, 2))),
      ),
    ];

    if (s.missingRate > 0) {
      parts.push(h("p", { className: "notice-line" },
        `${s.missingRate} ${s.missingRate === 1 ? "trip has" : "trips have"} no rate for ${year}, so ${s.missingRate === 1 ? "it isn't" : "they aren't"} counted in the deduction.`,
      ));
    }

    if (!trips.length) {
      parts.push(emptyState(`No trips are recorded for ${year}. Choose another year, or log trips first.`));
    } else {
      parts.push(
        h("h3", {}, "By vehicle"),
        table(
          ["Vehicle", "Unit", `Rate for ${year}`, "Trips", `Distance (${unitLabel})`, "Deduction"],
          data.vehicles
            .filter((v) => trips.some((t) => t.vehicleId === v.id))
            .map((v) => {
              const vs = summarise(trips.filter((t) => t.vehicleId === v.id), data.vehicles, unit);
              const rate = rateFor(v, year);
              return [v.name, UNIT_LABELS[v.unit], rate === null ? "not entered" : String(rate), String(vs.count), formatNumber(vs.distance, 2), formatNumber(vs.deduction, 2)];
            }),
        ),
        h("h3", {}, "By purpose"),
        table(
          ["Purpose", "Trips", `Distance (${unitLabel})`, "Deduction"],
          PURPOSES.map((p) => {
            const b = s.byPurpose[p];
            return [PURPOSE_LABELS[p], String(b.count), formatNumber(b.distance, 2), formatNumber(b.deduction, 2)];
          }),
        ),
        h("h3", {}, "Every trip"),
        table(
          ["Date", "From", "To", "Purpose", "Vehicle", `Distance (${unitLabel})`, "Deduction"],
          trips.map((t) => {
            const vehicle = vehiclesById.get(t.vehicleId);
            const { rate, value } = tripDeduction(t, vehicle);
            const shown = convertDistance(tripTotal(t), vehicle ? vehicle.unit : unit, unit);
            return [
              formatIsoDate(t.date),
              t.from,
              t.to,
              t.purpose === "other" ? `Other: ${t.purposeNote}` : PURPOSE_LABELS[t.purpose],
              vehicle ? vehicle.name : "Deleted vehicle",
              `${formatNumber(shown, 2)}${t.roundTrip ? " (round trip)" : ""}`,
              rate === null ? "no rate" : formatNumber(value, 2),
            ];
          }),
        ),
      );
    }

    parts.push(
      h("footer", { className: "report-foot" },
        h("p", {}, "Deduction value is each trip's distance times the rate entered for its vehicle and year. Wayfare doesn't set rates: check the official rate for your country and the year before you claim."),
        h("p", { className: "muted" }, RATE_NOTE),
      ),
    );
    doc.replaceChildren(...parts);
  }

  /**
   * @param {string[]} headers
   * @param {string[][]} rows
   */
  function table(headers, rows) {
    return h("div", { className: "table-wrap" },
      h("table", { className: "report-table" },
        h("thead", {}, h("tr", {}, ...headers.map((t) => h("th", { scope: "col" }, t)))),
        h("tbody", {}, ...rows.map((r) => h("tr", {}, ...r.map((c) => h("td", {}, c))))),
      ),
    );
  }

  function update() {
    const data = ctx.getData();
    fillYears(data);
    render(data);
  }

  return {
    el: root,
    enter: update,
    update,
  };
}
