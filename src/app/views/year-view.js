/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The "Year" section: totals, deduction value, trips by purpose, a monthly
// chart, and the trip list, all filtered by year, purpose and vehicle.
import { h, emptyState } from "../dom.js";
import { odometer, countTo, bars, stagger, pulse } from "../../ui/effects.js";
import { iconLabel, distanceMarker, routeTitle } from "../../ui/icons.js";
import { summarise, filterTrips, sortTrips, tripDeduction, rateFor, tripTotal } from "../../core/summary.js";
import { yearsIn } from "../../core/model.js";
import { formatNumber } from "../../core/numbers.js";
import { formatIsoDate, MONTH_SHORT } from "../../core/dates.js";
import { PURPOSES, PURPOSE_LABELS, UNIT_LABELS, UNITS } from "../../core/types.js";

/** @typedef {import("../context.js").AppContext} AppContext */
/** @typedef {import("../context.js").View} View */
/** @typedef {import("../../core/types.js").Purpose} Purpose */

/**
 * @param {AppContext} ctx
 * @returns {View}
 */
export function createYearView(ctx) {
  const thisYear = new Date().getFullYear();
  /** @type {number} */
  let year = thisYear;
  /** @type {Purpose | "all"} */
  let purpose = "all";
  let vehicleId = "all";
  /** @type {number | null} */
  let lastDistance = null;
  /** @type {number | null} */
  let lastDeduction = null;

  const yearSel = h("select", { id: "year-year", name: "year" });
  const purposeSel = h("select", { id: "year-purpose", name: "purpose" },
    h("option", { value: "all" }, "All purposes"),
    ...PURPOSES.map((p) => h("option", { value: p }, PURPOSE_LABELS[p])),
  );
  const vehicleSel = h("select", { id: "year-vehicle", name: "vehicle" });
  const unitSel = h("select", { id: "year-unit", name: "unit" },
    ...UNITS.map((u) => h("option", { value: u }, `Show distances in ${UNIT_LABELS[u]}`)),
  );

  const distanceOdo = h("div", { className: "odometer", "aria-live": "polite" });
  const distanceUnit = h("p", { className: "muted" });
  const distanceCard = h("div", { className: "card total total-distance instrument" },
    h("p", { className: "eyebrow" }, "Distance"),
    distanceOdo,
    distanceUnit,
  );
  const countEl = h("span", { className: "count-num", "aria-live": "polite" }, "0");
  const countCard = h("div", { className: "card total" },
    h("p", { className: "eyebrow" }, "Trips"),
    h("p", { className: "big" }, countEl),
  );
  const deductionEl = h("span", { className: "count-num", "aria-live": "polite" }, "0.00");
  const deductionCard = h("div", { className: "card total total-deduction" },
    h("p", { className: "eyebrow" }, "Deduction value"),
    h("p", { className: "big" }, deductionEl),
    h("p", { className: "muted" }, "Distance times the rate you entered for each vehicle and year."),
  );
  const totals = h("section", { className: "totals", "aria-label": "Totals for the chosen filters" }, distanceCard, countCard, deductionCard);

  const notice = h("div", { className: "notice", hidden: true, role: "note" });
  const purposeList = h("ul", { className: "purpose-list", "aria-label": "Trips by purpose" });
  const chart = h("div", { className: "chart", role: "group", "aria-label": "Distance by month" });
  const tripList = h("ol", { className: "trip-list", "aria-label": "Trips in this view" });
  const emptyTrips = emptyState("No trips match these filters. Clear a filter, or log a trip for this year.",
    h("a", { className: "btn", href: "#log" }, ...iconLabel("log", "Log a trip")),
  );
  emptyTrips.hidden = true;

  const root = h("section", { className: "view", id: "view-year", "aria-labelledby": "h-year" },
    h("h1", { id: "h-year", className: "view-title" }, "Year"),
    h("form", { className: "filters card", role: "search", "aria-label": "Filter trips", onsubmit: (/** @type {Event} */ e) => e.preventDefault() },
      h("div", { className: "field" }, h("label", { for: "year-year" }, "Year"), yearSel),
      h("div", { className: "field" }, h("label", { for: "year-purpose" }, "Purpose"), purposeSel),
      h("div", { className: "field" }, h("label", { for: "year-vehicle" }, "Vehicle"), vehicleSel),
      h("div", { className: "field" }, h("label", { for: "year-unit" }, "Distance unit"), unitSel),
    ),
    totals,
    notice,
    h("div", { className: "two-col" },
      h("section", { className: "card", "aria-labelledby": "h-purpose" },
        h("h2", { id: "h-purpose" }, "By purpose"),
        purposeList,
      ),
      h("section", { className: "card", "aria-labelledby": "h-chart" },
        h("h2", { id: "h-chart" }, "By month"),
        h("div", { className: "chart-wrap" }, chart),
      ),
    ),
    h("section", { className: "card", "aria-labelledby": "h-list" },
      h("h2", { id: "h-list" }, "Trips"),
      emptyTrips,
      tripList,
    ),
  );

  yearSel.addEventListener("change", () => {
    year = Number(yearSel.value);
    update();
  });
  purposeSel.addEventListener("change", () => {
    purpose = /** @type {Purpose | "all"} */ (purposeSel.value);
    update();
  });
  vehicleSel.addEventListener("change", () => {
    vehicleId = vehicleSel.value;
    update();
  });
  unitSel.addEventListener("change", () => {
    const unit = /** @type {import("../../core/types.js").Unit} */ (unitSel.value);
    if (unit !== ctx.getData().settings.displayUnit) {
      ctx.commit({ ...ctx.getData(), settings: { ...ctx.getData().settings, displayUnit: unit } });
    }
  });

  /** Option lists are rebuilt only when they change, so an open menu isn't reset. */
  let yearSig = "";
  let vehicleSig = "";
  function fillSelectors() {
    const data = ctx.getData();
    const years = yearsIn(data, thisYear);
    if (!years.includes(year)) year = years[0] ?? thisYear;
    const ySig = years.join(",");
    if (ySig !== yearSig) {
      yearSig = ySig;
      yearSel.replaceChildren(...years.map((y) => h("option", { value: String(y) }, String(y))));
    }
    yearSel.value = String(year);
    const vSig = data.vehicles.map((v) => `${v.id}:${v.name}:${v.unit}`).join("|");
    if (vSig !== vehicleSig) {
      vehicleSig = vSig;
      vehicleSel.replaceChildren(
        h("option", { value: "all" }, "All vehicles"),
        ...data.vehicles.map((v) => h("option", { value: v.id }, `${v.name} (${UNIT_LABELS[v.unit]})`)),
      );
    }
    vehicleId = vehicleId === "all" || data.vehicles.some((v) => v.id === vehicleId) ? vehicleId : "all";
    vehicleSel.value = vehicleId;
    purposeSel.value = purpose;
    unitSel.value = data.settings.displayUnit;
  }

  function update() {
    const data = ctx.getData();
    fillSelectors();
    const unit = data.settings.displayUnit;
    const trips = filterTrips(data.trips, { year, purpose, vehicleId });
    const s = summarise(trips, data.vehicles, unit);

    odometer(distanceOdo, formatNumber(s.distance, 2));
    distanceUnit.textContent = `${UNIT_LABELS[unit]} in ${year}`;
    countTo(countEl, s.count, (n) => formatNumber(Math.round(n), 0), 700);
    countTo(deductionEl, s.deduction, (n) => formatNumber(n, 2));
    if (lastDistance !== null && lastDistance !== s.distance) pulse(distanceCard);
    if (lastDeduction !== null && lastDeduction !== s.deduction) pulse(deductionCard);
    lastDistance = s.distance;
    lastDeduction = s.deduction;

    if (s.missingRate > 0) {
      notice.hidden = false;
      notice.replaceChildren(
        h("p", {}, `${s.missingRate} ${s.missingRate === 1 ? "trip has" : "trips have"} no rate for ${year} yet, so ${s.missingRate === 1 ? "it isn't" : "they aren't"} in the deduction. Add the rate under Vehicles.`),
        h("a", { className: "btn small", href: "#vehicles" }, "Open vehicles"),
      );
    } else {
      notice.hidden = true;
    }

    purposeList.replaceChildren();
    const purposeRows = PURPOSES.map((p) => {
      const b = s.byPurpose[p];
      const share = s.distance > 0 ? Math.round((b.distance / s.distance) * 100) : 0;
      return h("li", { className: "purpose-row", dataset: { purpose: p } },
        h("div", { className: "purpose-head" },
          h("span", { className: "purpose-name tag", dataset: { purpose: p } }, PURPOSE_LABELS[p]),
          h("span", { className: "muted" }, `${b.count} ${b.count === 1 ? "trip" : "trips"}`),
        ),
        h("div", { className: "purpose-track", "aria-hidden": "true" }, h("div", { className: "purpose-fill", dataset: { share: String(share) } })),
        h("p", { className: "purpose-figures" }, `${formatNumber(b.distance, 2)} ${UNIT_LABELS[unit]} · deduction ${formatNumber(b.deduction, 2)}`),
      );
    });
    purposeList.append(...purposeRows);
    for (const fill of purposeList.querySelectorAll(".purpose-fill")) {
      if (fill instanceof HTMLElement) fill.style.setProperty("--w-n", String(Number(fill.dataset.share ?? 0) / 100));
    }
    stagger(purposeRows);

    bars(chart, MONTH_SHORT.map((label, i) => ({ label, value: s.byMonth[i], text: formatNumber(s.byMonth[i], 2) })));

    tripList.replaceChildren();
    const sorted = sortTrips(trips, "desc");
    emptyTrips.hidden = sorted.length > 0;
    const vehiclesById = new Map(data.vehicles.map((v) => [v.id, v]));
    const items = sorted.map((t) => {
      const vehicle = vehiclesById.get(t.vehicleId);
      const rate = rateFor(vehicle, Number(t.date.slice(0, 4)));
      const { value } = tripDeduction(t, vehicle);
      const unitLabel = vehicle ? UNIT_LABELS[vehicle.unit] : "";
      const purposeText = t.purpose === "other" ? `Other: ${t.purposeNote}` : PURPOSE_LABELS[t.purpose];
      return h("li", { className: "trip-item" },
        distanceMarker(formatNumber(tripTotal(t), 1), vehicle ? (vehicle.unit === "miles" ? "mi" : "km") : ""),
        h("div", { className: "trip-main" },
          routeTitle(t.from, t.to),
          h("p", { className: "trip-meta" },
            h("time", { dateTime: t.date }, formatIsoDate(t.date)),
            " · ",
            h("span", { className: "tag", dataset: { purpose: t.purpose } }, purposeText),
            vehicle ? ` · ${vehicle.name}` : "",
          ),
        ),
        h("p", { className: "trip-figures trip-figures-right" },
          `${formatNumber(tripTotal(t), 2)} ${unitLabel}`,
          rate === null ? " · no rate yet" : ` · ${formatNumber(value, 2)}`,
        ),
      );
    });
    tripList.append(...items);
    stagger(items);
  }

  return {
    el: root,
    enter() {
      update();
    },
    update,
  };
}
