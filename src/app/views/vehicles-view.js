/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The "Vehicles" section: add vehicles, and enter each one's rate per unit
// for each year. Wayfare never supplies a rate; the person enters it.
import { h, emptyState } from "../dom.js";
import { addVehicle, updateVehicle, removeVehicle, parseRateRows } from "../../core/model.js";
import { UNITS, UNIT_LABELS } from "../../core/types.js";
import { stagger } from "../../ui/effects.js";
import { iconLabel, setLabel } from "../../ui/icons.js";

/** @typedef {import("../context.js").AppContext} AppContext */
/** @typedef {import("../context.js").View} View */
/** @typedef {import("../../core/types.js").Vehicle} Vehicle */
/** @typedef {import("../../core/types.js").WayfareData} WayfareData */
/** @typedef {import("../../core/types.js").Unit} Unit */

export const RATE_NOTE =
  "Wayfare doesn't know official rates. Check the rate your tax office or employer publishes for your country and the year, then enter it here per unit. Leave a year blank to remove it.";

/**
 * @param {AppContext} ctx
 * @returns {View}
 */
export function createVehiclesView(ctx) {
  let signature = "";
  /** @type {string | null} */
  let confirmDeleteId = null;

  const addName = h("input", { type: "text", id: "veh-name", name: "name", maxlength: 60, autocomplete: "off", required: true });
  const addUnit = h("select", { id: "veh-unit", name: "unit" },
    ...UNITS.map((u) => h("option", { value: u }, `${UNIT_LABELS[u]} (${u === "miles" ? "mi" : "km"})`)),
  );
  const addErr = h("p", { className: "field-error", id: "err-veh-add", hidden: true, "aria-live": "polite" });
  const addForm = h("form", { className: "card", "aria-labelledby": "h-add", novalidate: true },
    h("h2", { id: "h-add" }, "Add a vehicle"),
    h("div", { className: "field-pair" },
      h("div", { className: "field" }, h("label", { for: "veh-name" }, "Name"), addName, addErr),
      h("div", { className: "field" }, h("label", { for: "veh-unit" }, "Distances in"), addUnit),
    ),
    h("div", { className: "actions" }, h("button", { type: "submit", className: "btn primary" }, ...iconLabel("plus", "Add vehicle"))),
  );
  addForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const r = addVehicle(ctx.getData(), { name: addName.value, unit: /** @type {Unit} */ (addUnit.value) });
    if (!r.ok) {
      const msg = typeof r.errors === "string" ? r.errors : Object.values(r.errors)[0];
      addErr.textContent = msg;
      addErr.hidden = false;
      addName.setAttribute("aria-invalid", "true");
      addName.focus();
      ctx.announce(msg, { error: true });
      return;
    }
    addErr.hidden = true;
    addName.removeAttribute("aria-invalid");
    if (ctx.commit(r.data)) {
      addName.value = "";
      ctx.announce(`Added ${r.value.name}. Now enter its rate for each year below.`);
    }
  });

  const list = h("div", { className: "stack", "aria-label": "Your vehicles" });
  const empty = emptyState("No vehicles yet. Add the car, van, bike or other vehicle you drive for trips. Each one keeps its own unit and rates.");
  const note = h("div", { className: "card notice", role: "note" }, h("p", {}, RATE_NOTE));

  const root = h("section", { className: "view", id: "view-vehicles", "aria-labelledby": "h-vehicles" },
    h("h1", { id: "h-vehicles", className: "view-title" }, "Vehicles"),
    note,
    h("div", { className: "vehicles-grid" },
      h("div", { className: "stack" }, addForm),
      h("div", { className: "stack" }, list, empty),
    ),
  );

  /**
   * @param {Vehicle} v
   * @param {WayfareData} data
   */
  function vehicleCard(v, data) {
    const tripCount = data.trips.filter((t) => t.vehicleId === v.id).length;
    const years = Object.keys(v.rates).sort((a, b) => Number(b) - Number(a));
    const unitLabel = UNIT_LABELS[v.unit];

    const nameIn = h("input", { type: "text", id: `vn-${v.id}`, name: "name", value: v.name, maxlength: 60, autocomplete: "off" });
    const unitIn = h("select", { id: `vu-${v.id}`, name: "unit", disabled: tripCount > 0 },
      ...UNITS.map((u) => h("option", { value: u, selected: u === v.unit }, UNIT_LABELS[u])),
    );
    const unitNote = tripCount > 0 ? h("p", { className: "hint" }, `Unit is locked: ${tripCount} ${tripCount === 1 ? "trip uses" : "trips use"} it.`) : null;

    /** @type {{ year: HTMLInputElement, rate: HTMLInputElement }[]} */
    const rows = [];
    /** @param {string} year @param {string} rate */
    const addRow = (year, rate) => {
      const i = rows.length;
      const yearIn = h("input", { type: "text", id: `ry-${v.id}-${i}`, name: "year", value: year, inputmode: "numeric", maxlength: 4, placeholder: "2026", autocomplete: "off" });
      const rateIn = h("input", { type: "text", id: `rr-${v.id}-${i}`, name: "rate", value: rate, inputmode: "decimal", placeholder: "for example 0.70", autocomplete: "off" });
      rows.push({ year: yearIn, rate: rateIn });
      return h("div", { className: "rate-row" },
        h("div", { className: "field" }, h("label", { for: `ry-${v.id}-${i}` }, "Year"), yearIn),
        h("div", { className: "field" }, h("label", { for: `rr-${v.id}-${i}` }, `Rate per ${unitLabel === "miles" ? "mile" : "km"}`), rateIn),
      );
    };
    const rateRows = years.map((y) => addRow(y, String(v.rates[y])));
    const freshRow = addRow("", "");
    const errEl = h("p", { className: "field-error", hidden: true, "aria-live": "polite" });
    const deleteBtn = h("button", { type: "button", className: "btn ghost danger" }, ...iconLabel("trash", confirmDeleteId === v.id ? "Really delete this vehicle?" : "Delete vehicle"));

    const form = h("form", { className: "card vehicle-card", id: `veh-${v.id}`, novalidate: true, "aria-labelledby": `vh-${v.id}` },
      h("h2", { id: `vh-${v.id}` }, v.name),
      h("p", { className: "muted vehicle-meta" }, `${tripCount} ${tripCount === 1 ? "trip" : "trips"} · distances in ${unitLabel}`),
      h("div", { className: "field-pair" },
        h("div", { className: "field" }, h("label", { for: `vn-${v.id}` }, "Name"), nameIn),
        h("div", { className: "field" }, h("label", { for: `vu-${v.id}` }, "Distances in"), unitIn, unitNote),
      ),
      h("h3", {}, "Rate for each year"),
      ...rateRows,
      freshRow,
      errEl,
      h("div", { className: "actions" },
        h("button", { type: "submit", className: "btn primary" }, ...iconLabel("check", "Save vehicle")),
        deleteBtn,
      ),
    );

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const parsed = parseRateRows(rows.map((r) => ({ year: r.year.value, rate: r.rate.value })));
      if (!parsed.ok) return showError(parsed.error);
      const r = updateVehicle(ctx.getData(), v.id, { name: nameIn.value, unit: /** @type {Unit} */ (unitIn.value), rates: parsed.rates });
      if (!r.ok) {
        const msg = typeof r.errors === "string" ? r.errors : Object.values(r.errors)[0];
        return showError(msg);
      }
      if (ctx.commit(r.data)) ctx.announce(`Saved ${r.value.name}.`);
    });

    /** @param {string} msg */
    function showError(msg) {
      errEl.textContent = msg;
      errEl.hidden = false;
      ctx.announce(msg, { error: true });
    }

    deleteBtn.addEventListener("click", () => {
      if (confirmDeleteId !== v.id) {
        confirmDeleteId = v.id;
        setLabel(deleteBtn, "Really delete this vehicle?");
        return;
      }
      confirmDeleteId = null;
      const r = removeVehicle(ctx.getData(), v.id);
      if (!r.ok) return showError(typeof r.errors === "string" ? r.errors : Object.values(r.errors)[0]);
      if (ctx.commit(r.data)) ctx.announce(`Deleted ${v.name}.`);
    });

    return form;
  }

  /** @param {WayfareData} data */
  function render(data) {
    const sig = JSON.stringify(data.vehicles.map((v) => [v.id, v.name, v.unit, v.rates, data.trips.filter((t) => t.vehicleId === v.id).length]));
    if (sig === signature) {
      empty.hidden = data.vehicles.length > 0;
      return;
    }
    signature = sig;
    const cards = data.vehicles.map((v) => vehicleCard(v, data));
    list.replaceChildren(...cards);
    stagger(cards);
    empty.hidden = data.vehicles.length > 0;
  }

  return {
    el: root,
    enter() {
      render(ctx.getData());
    },
    update() {
      render(ctx.getData());
    },
  };
}
