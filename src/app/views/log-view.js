/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The "Log a trip" section: quick add (pre-filled with the last route),
// favourite routes, this year's glance, and the recent trips.
import { h, emptyState, childElements } from "../dom.js";
import { odometer, pulse, stagger, carRun } from "../../ui/effects.js";
import { iconLabel, setLabel, routeShield, distanceMarker, routeTitle } from "../../ui/icons.js";
import { saveTrip, removeTrip, addFavourite, placesIn } from "../../core/model.js";
import { summarise, filterTrips, sortTrips, rateFor, tripTotal } from "../../core/summary.js";
import { odometerDistance, totalDistance } from "../../core/distance.js";
import { formatNumber, parseDecimal, round2 } from "../../core/numbers.js";
import { localIsoDate, formatIsoDate } from "../../core/dates.js";
import { milestoneFor } from "../../core/milestones.js";
import { PURPOSES, PURPOSE_LABELS, UNIT_LABELS } from "../../core/types.js";

/** @typedef {import("../context.js").AppContext} AppContext */
/** @typedef {import("../context.js").View} View */
/** @typedef {import("../../core/types.js").WayfareData} WayfareData */
/** @typedef {import("../../core/types.js").Trip} Trip */
/** @typedef {import("../../core/types.js").Vehicle} Vehicle */
/** @typedef {import("../../core/trip.js").TripForm} TripForm */

/** Form keys mapped to the message element and the control they describe. @typedef {{ err: HTMLElement, control: HTMLElement }} Slot */

/**
 * @param {AppContext} ctx
 * @returns {View}
 */
export function createLogView(ctx) {
  /** @type {string | null} */
  let editingId = null;
  /** @type {string | null} */
  let confirmDeleteId = null;
  /** @type {number | null} */
  let lastYearDistance = null;

  const vehicleNeededNote = h("div", { className: "card notice", hidden: true },
    h("p", {}, "Add a vehicle first, so each trip has a rate and a unit to count against."),
    h("a", { className: "btn", href: "#vehicles" }, "Add a vehicle"),
  );

  // Glance: this year so far.
  const glanceOdo = h("div", { className: "odometer", "aria-live": "polite" });
  const glanceMeta = h("p", { className: "muted", "aria-live": "polite" });
  const glanceCard = h("div", { className: "card glance instrument" },
    h("p", { className: "eyebrow" }, "This year so far"),
    glanceOdo,
    glanceMeta,
  );

  // Trip form.
  const dateIn = h("input", { type: "date", id: "trip-date", name: "date", required: true });
  const fromIn = h("input", { type: "text", id: "trip-from", name: "from", list: "places", autocomplete: "off", maxlength: 120, required: true });
  const toIn = h("input", { type: "text", id: "trip-to", name: "to", list: "places", autocomplete: "off", maxlength: 120, required: true });
  const places = h("datalist", { id: "places" });
  const purposeIn = h("select", { id: "trip-purpose", name: "purpose" },
    h("option", { value: "" }, "Choose a purpose"),
    ...PURPOSES.map((p) => h("option", { value: p }, PURPOSE_LABELS[p])),
  );
  const purposeNoteIn = h("input", { type: "text", id: "trip-purpose-note", name: "purposeNote", maxlength: 120, autocomplete: "off" });
  const vehicleIn = h("select", { id: "trip-vehicle", name: "vehicleId" });
  const roundIn = h("input", { type: "checkbox", id: "trip-round", name: "roundTrip" });
  const modeTyped = h("input", { type: "radio", id: "mode-typed", name: "mode", value: "typed", checked: true });
  const modeOdo = h("input", { type: "radio", id: "mode-odo", name: "mode", value: "odometer" });
  const distanceIn = h("input", { type: "text", id: "trip-distance", name: "distance", inputmode: "decimal", autocomplete: "off", placeholder: "for example 12.5" });
  const odoStartIn = h("input", { type: "text", id: "trip-odo-start", name: "odometerStart", inputmode: "decimal", autocomplete: "off" });
  const odoEndIn = h("input", { type: "text", id: "trip-odo-end", name: "odometerEnd", inputmode: "decimal", autocomplete: "off" });
  const notesIn = h("textarea", { id: "trip-notes", name: "notes", rows: 2, maxlength: 500 });
  const preview = h("p", { className: "preview", id: "trip-preview", "aria-live": "polite" });
  const submitBtn = h("button", { type: "submit", className: "btn primary" }, ...iconLabel("check", "Save trip"));
  const cancelBtn = h("button", { type: "button", className: "btn ghost", hidden: true, onclick: () => cancelEdit() }, ...iconLabel("close", "Cancel edit"));
  const formTitle = h("h2", { id: "form-title" }, "New trip");

  /** @type {Record<string, Slot>} */
  const slots = {};
  /**
   * A message element for one control, wired to it for screen readers.
   * @param {string} key
   * @param {string} id
   * @param {HTMLElement} control
   */
  const slot = (key, id, control) => {
    const err = h("p", { className: "field-error", id: `err-${id}`, hidden: true });
    control.setAttribute("aria-describedby", `err-${id}`);
    slots[key] = { err, control };
    return err;
  };

  const purposeNoteWrap = h("div", { className: "field", hidden: true },
    h("label", { for: "trip-purpose-note" }, "Describe the other purpose"),
    purposeNoteIn,
    slot("purposeNote", "trip-purpose-note", purposeNoteIn),
  );
  const typedWrap = h("div", { className: "field" },
    h("label", { for: "trip-distance" }, "Distance"),
    distanceIn,
    slot("distance", "trip-distance", distanceIn),
  );
  const odoWrap = h("div", { className: "field-pair", hidden: true },
    h("div", { className: "field" },
      h("label", { for: "trip-odo-start" }, "Odometer at the start"),
      odoStartIn,
      slot("odometerStart", "trip-odo-start", odoStartIn),
    ),
    h("div", { className: "field" },
      h("label", { for: "trip-odo-end" }, "Odometer at the end"),
      odoEndIn,
      slot("odometerEnd", "trip-odo-end", odoEndIn),
    ),
  );
  for (const el of [distanceIn, odoStartIn, odoEndIn]) el.setAttribute("aria-required", "true");

  const form = h("form", { className: "card trip-form", id: "trip-form", novalidate: true, "aria-labelledby": "form-title" },
    formTitle,
    h("div", { className: "field-pair" },
      h("div", { className: "field" }, h("label", { for: "trip-date" }, "Date"), dateIn, slot("date", "trip-date", dateIn)),
      h("div", { className: "field" }, h("label", { for: "trip-vehicle" }, "Vehicle"), vehicleIn, slot("vehicleId", "trip-vehicle", vehicleIn)),
    ),
    h("div", { className: "field-pair" },
      h("div", { className: "field" }, h("label", { for: "trip-from" }, "From"), fromIn, slot("from", "trip-from", fromIn)),
      h("div", { className: "field" }, h("label", { for: "trip-to" }, "To"), toIn, slot("to", "trip-to", toIn)),
    ),
    h("div", { className: "field-pair" },
      h("div", { className: "field" }, h("label", { for: "trip-purpose" }, "Purpose"), purposeIn, slot("purpose", "trip-purpose", purposeIn)),
      purposeNoteWrap,
    ),
    h("fieldset", { className: "choice" },
      h("legend", {}, "How is the distance entered?"),
      h("label", { className: "choice-opt" }, modeTyped, " Type the distance"),
      h("label", { className: "choice-opt" }, modeOdo, " Work it out from the odometer"),
    ),
    typedWrap,
    odoWrap,
    h("label", { className: "check" }, roundIn, " Round trip (counts double)"),
    h("div", { className: "field" }, h("label", { for: "trip-notes" }, "Notes (optional)"), notesIn, slot("notes", "trip-notes", notesIn)),
    preview,
    h("div", { className: "actions" }, submitBtn, cancelBtn),
  );

  // Favourite routes.
  const favList = h("ul", { className: "chip-list", "aria-label": "Favourite routes" });
  const favName = h("input", { type: "text", id: "fav-name", maxlength: 120, autocomplete: "off" });
  const favErr = h("p", { className: "field-error", id: "err-fav", hidden: true, "aria-live": "polite" });
  const favSave = h("button", { type: "button", className: "btn" }, ...iconLabel("star", "Save this route as a favourite"));
  const favCard = h("section", { className: "card", "aria-labelledby": "h-fav" },
    h("h2", { id: "h-fav" }, "Favourite routes"),
    h("p", { className: "muted" }, "A favourite fills in the form with its standard distance. Change anything before you save."),
    favList,
    h("div", { className: "fav-save" },
      h("div", { className: "field" }, h("label", { for: "fav-name" }, "Name for the current route"), favName),
      favSave,
    ),
    favErr,
  );
  const favEmpty = emptyState("No favourites yet. Fill in a route above, then save it here to reuse it.");

  // Recent trips.
  const recentList = h("ol", { className: "trip-list", "aria-label": "Recent trips" });
  const recentEmpty = emptyState("No trips logged yet. Your first trip will appear here, and the year's totals start counting.");
  const recentCard = h("section", { className: "card", "aria-labelledby": "h-recent" },
    h("h2", { id: "h-recent" }, "Recent trips"),
    recentEmpty,
    recentList,
  );

  const status = h("p", { className: "form-status", "aria-live": "polite" });

  const root = h("section", { className: "view", id: "view-log", "aria-labelledby": "h-log" },
    h("h1", { id: "h-log", className: "view-title" }, "Log a trip"),
    vehicleNeededNote,
    h("div", { className: "log-grid" },
      h("div", { className: "stack" }, glanceCard, form),
      h("div", { className: "stack" }, favCard, recentCard),
    ),
    places,
    status,
  );

  // ---- form behaviour ----

  /** @returns {TripForm} */
  function readForm() {
    return {
      date: dateIn.value,
      from: fromIn.value,
      to: toIn.value,
      purpose: purposeIn.value,
      purposeNote: purposeNoteIn.value,
      vehicleId: vehicleIn.value,
      roundTrip: roundIn.checked,
      mode: modeOdo.checked ? "odometer" : "typed",
      distance: distanceIn.value,
      odometerStart: odoStartIn.value,
      odometerEnd: odoEndIn.value,
      notes: notesIn.value,
    };
  }

  function clearErrors() {
    for (const { err, control } of Object.values(slots)) {
      err.hidden = true;
      err.textContent = "";
      control.removeAttribute("aria-invalid");
    }
    favErr.hidden = true;
  }

  /** @param {Record<string, string>} errors */
  function showErrors(errors) {
    clearErrors();
    let first = null;
    for (const [key, message] of Object.entries(errors)) {
      const s = slots[key];
      if (!s) {
        status.textContent = message;
        continue;
      }
      s.err.textContent = message;
      s.err.hidden = false;
      s.control.setAttribute("aria-invalid", "true");
      if (!first) first = s.control;
    }
    if (first) first.focus();
  }

  function updatePreview() {
    const f = readForm();
    /** @type {number | null} */
    let one = null;
    if (f.mode === "odometer") {
      const a = parseDecimal(f.odometerStart);
      const b = parseDecimal(f.odometerEnd);
      if (a !== null && b !== null) {
        const r = odometerDistance(a, b);
        if (r.ok) one = r.value;
      }
    } else {
      one = parseDecimal(f.distance);
    }
    if (one === null || one <= 0) {
      preview.textContent = "Enter a distance to see what this trip counts for.";
      return;
    }
    const vehicle = ctx.getData().vehicles.find((v) => v.id === f.vehicleId);
    const total = totalDistance(one, f.roundTrip);
    const unit = vehicle ? UNIT_LABELS[vehicle.unit] : "units";
    const rate = vehicle && f.date ? rateFor(vehicle, Number(f.date.slice(0, 4))) : null;
    const deduction = rate === null ? "" : ` About ${formatNumber(round2(total * rate), 2)} at the rate for that year.`;
    preview.textContent = `Counts as ${formatNumber(total, 2)} ${unit}${f.roundTrip ? " for the round trip" : ""}.${deduction}`;
  }

  function syncModeVisibility() {
    const odo = modeOdo.checked;
    typedWrap.hidden = odo;
    odoWrap.hidden = !odo;
    updatePreview();
  }

  function syncPurposeVisibility() {
    purposeNoteWrap.hidden = purposeIn.value !== "other";
  }

  /**
   * @param {{ date?: string, from?: string, to?: string, purpose?: string, purposeNote?: string, vehicleId?: string | null, roundTrip?: boolean, distance?: number | string, mode?: "typed" | "odometer", odometerStart?: number | null, odometerEnd?: number | null, notes?: string }} v
   */
  function setForm(v) {
    dateIn.value = v.date ?? localIsoDate();
    fromIn.value = v.from ?? "";
    toIn.value = v.to ?? "";
    purposeIn.value = v.purpose ?? "business";
    purposeNoteIn.value = v.purposeNote ?? "";
    const vehicles = ctx.getData().vehicles;
    const pick = vehicles.find((x) => x.id === v.vehicleId) ?? vehicles[0];
    vehicleIn.value = pick ? pick.id : "";
    roundIn.checked = v.roundTrip ?? false;
    const odo = v.mode === "odometer";
    modeOdo.checked = odo;
    modeTyped.checked = !odo;
    distanceIn.value = v.distance === undefined ? "" : String(v.distance);
    odoStartIn.value = v.odometerStart === null || v.odometerStart === undefined ? "" : String(v.odometerStart);
    odoEndIn.value = v.odometerEnd === null || v.odometerEnd === undefined ? "" : String(v.odometerEnd);
    notesIn.value = v.notes ?? "";
    clearErrors();
    syncModeVisibility();
    syncPurposeVisibility();
  }

  /** New trip: today's date, last-used route filled in. */
  function fillDefaults() {
    const last = ctx.getData().settings.lastRoute;
    setForm(
      last
        ? { ...last, date: localIsoDate(), mode: "typed", notes: "" }
        : { date: localIsoDate(), purpose: "business" },
    );
    status.textContent = "";
  }

  /** @param {Trip} trip */
  function startEdit(trip) {
    editingId = trip.id;
    confirmDeleteId = null;
    setForm({
      date: trip.date,
      from: trip.from,
      to: trip.to,
      purpose: trip.purpose,
      purposeNote: trip.purposeNote,
      vehicleId: trip.vehicleId,
      roundTrip: trip.roundTrip,
      mode: trip.odometerStart !== null ? "odometer" : "typed",
      distance: trip.distance,
      odometerStart: trip.odometerStart,
      odometerEnd: trip.odometerEnd,
      notes: trip.notes,
    });
    formTitle.textContent = "Edit trip";
    setLabel(submitBtn, "Save changes");
    cancelBtn.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    fromIn.focus();
    ctx.announce(`Editing the trip from ${trip.from} to ${trip.to}.`);
    update();
  }

  function cancelEdit() {
    editingId = null;
    formTitle.textContent = "New trip";
    setLabel(submitBtn, "Save trip");
    cancelBtn.hidden = true;
    fillDefaults();
    update();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const before = ctx.getData();
    const result = saveTrip(before, readForm(), { editingId });
    if (!result.ok) {
      if (typeof result.errors === "string") showErrors({ form: result.errors });
      else showErrors(result.errors);
      ctx.announce("The trip wasn't saved. Check the highlighted fields.", { error: true });
      return;
    }
    if (!result.value) return;
    if (!ctx.commit(result.data)) return;
    const wasEditing = editingId !== null;
    const trip = result.value;
    const label = `${trip.from} to ${trip.to}`;
    if (wasEditing) {
      editingId = null;
      formTitle.textContent = "New trip";
      setLabel(submitBtn, "Save trip");
      cancelBtn.hidden = true;
      fillDefaults();
      ctx.announce(`Trip updated: ${label}.`);
    } else {
      fillDefaults();
      carRun();
      const milestone = milestoneFor(before.trips.length, result.data.trips.length);
      if (milestone) {
        ctx.celebrate();
        ctx.announce(`${milestone}. Trip saved: ${label}.`);
      } else {
        ctx.announce(`Trip saved: ${label}.`);
      }
    }
    update();
  });

  // Live preview and mode switching.
  for (const el of [fromIn, toIn, distanceIn, odoStartIn, odoEndIn, roundIn, dateIn, vehicleIn]) {
    el.addEventListener("input", updatePreview);
    el.addEventListener("change", updatePreview);
  }
  modeTyped.addEventListener("change", syncModeVisibility);
  modeOdo.addEventListener("change", syncModeVisibility);
  purposeIn.addEventListener("change", syncPurposeVisibility);

  // Favourites: save the current route, and use or remove saved ones.
  favSave.addEventListener("click", () => {
    const f = readForm();
    const name = favName.value.trim();
    /** @type {number | null} */
    let one = null;
    if (f.mode === "odometer") {
      const a = parseDecimal(f.odometerStart);
      const b = parseDecimal(f.odometerEnd);
      const r = a !== null && b !== null ? odometerDistance(a, b) : null;
      if (r && r.ok) one = r.value;
    } else {
      one = parseDecimal(f.distance);
    }
    if (!name) return favFail("Name the favourite first, such as Home to school.");
    if (!f.from.trim() || !f.to.trim()) return favFail("Fill in the start and end places first.");
    if (!PURPOSES.some((p) => p === f.purpose)) return favFail("Choose a purpose first.");
    if (one === null || one <= 0) return favFail("Enter a distance above 0 first.");
    const result = addFavourite(ctx.getData(), {
      name,
      from: f.from,
      to: f.to,
      purpose: /** @type {import("../../core/types.js").Purpose} */ (f.purpose),
      vehicleId: f.vehicleId || null,
      distance: one,
      roundTrip: f.roundTrip,
    });
    if (!result.ok) {
      const first = Object.values(/** @type {Record<string, string>} */ (result.errors))[0];
      return favFail(first ?? "That favourite couldn't be saved.");
    }
    if (ctx.commit(result.data)) {
      favName.value = "";
      favErr.hidden = true;
      ctx.announce(`Favourite saved: ${name}.`);
    }
  });

  /** @param {string} message */
  function favFail(message) {
    favErr.textContent = message;
    favErr.hidden = false;
    ctx.announce(message, { error: true });
  }

  /** @param {WayfareData} data */
  function renderFavourites(data) {
    favList.replaceChildren();
    favEmpty.remove();
    if (!data.favourites.length) {
      favList.after(favEmpty);
      return;
    }
    const items = data.favourites.map((fav, index) => {
      const vehicle = data.vehicles.find((v) => v.id === fav.vehicleId);
      const unit = vehicle ? UNIT_LABELS[vehicle.unit] : "";
      return h("li", { className: "fav-item" },
        h("button", {
          type: "button",
          className: "fav-use",
          "aria-label": `Use favourite ${fav.name}: ${fav.from} to ${fav.to}`,
          onclick: () => {
            editingId = null;
            formTitle.textContent = "New trip";
            setLabel(submitBtn, "Save trip");
            cancelBtn.hidden = true;
            setForm({
              date: localIsoDate(),
              from: fav.from,
              to: fav.to,
              purpose: fav.purpose,
              vehicleId: fav.vehicleId,
              roundTrip: fav.roundTrip,
              distance: fav.distance,
              mode: "typed",
            });
            ctx.announce(`Filled in ${fav.name}. Check it, then save.`);
            distanceIn.focus();
          },
        },
          routeShield(String(index + 1)),
          h("span", { className: "fav-name" }, fav.name),
          h("span", { className: "fav-meta" }, `${fav.from} to ${fav.to} · ${formatNumber(fav.distance, 2)} ${unit}${fav.roundTrip ? ", round trip" : ""}`),
        ),
        h("button", {
          type: "button",
          className: "btn small ghost",
          "aria-label": `Remove favourite ${fav.name}`,
          onclick: () => {
            const next = { ...ctx.getData(), favourites: ctx.getData().favourites.filter((f) => f.id !== fav.id) };
            if (ctx.commit(next)) ctx.announce(`Removed favourite ${fav.name}.`);
          },
        }, ...iconLabel("close", "Remove")),
      );
    });
    favList.append(...items);
    stagger(childElements(favList));
  }

  /** @param {WayfareData} data */
  function renderRecent(data) {
    recentList.replaceChildren();
    const vehiclesById = new Map(data.vehicles.map((v) => [v.id, v]));
    const latest = sortTrips(data.trips, "desc").slice(0, 15);
    recentEmpty.hidden = data.trips.length > 0;
    const items = latest.map((t) => {
      const vehicle = vehiclesById.get(t.vehicleId);
      const unit = vehicle ? UNIT_LABELS[vehicle.unit] : "";
      const purpose = t.purpose === "other" ? `Other: ${t.purposeNote}` : PURPOSE_LABELS[t.purpose];
      const rate = vehicle ? rateFor(vehicle, Number(t.date.slice(0, 4))) : null;
      const label = `${t.from} to ${t.to}, ${formatIsoDate(t.date)}`;
      const deleteBtn = h("button", {
        type: "button",
        className: "btn small ghost danger",
        "aria-label": confirmDeleteId === t.id ? `Confirm delete: ${label}` : `Delete ${label}`,
        onclick: () => {
          if (confirmDeleteId !== t.id) {
            confirmDeleteId = t.id;
            update();
            return;
          }
          confirmDeleteId = null;
          if (editingId === t.id) cancelEdit();
          if (ctx.commit(removeTrip(ctx.getData(), t.id))) ctx.announce(`Deleted the trip ${label}.`);
        },
      }, ...iconLabel("trash", confirmDeleteId === t.id ? "Really delete?" : "Delete"));
      return h("li", { className: "trip-item" },
        distanceMarker(formatNumber(tripTotal(t), 1), vehicle ? (vehicle.unit === "miles" ? "mi" : "km") : ""),
        h("div", { className: "trip-main" },
          routeTitle(t.from, t.to),
          h("p", { className: "trip-meta" },
            h("time", { dateTime: t.date }, formatIsoDate(t.date)),
            " · ",
            h("span", { className: "tag", dataset: { purpose: t.purpose } }, purpose),
            vehicle ? ` · ${vehicle.name}` : "",
          ),
          h("p", { className: "trip-figures" },
            `${formatNumber(tripTotal(t), 2)} ${unit}${t.roundTrip ? " (round trip)" : ""}`,
            rate !== null ? ` · deduction ${formatNumber(round2(tripTotal(t) * rate), 2)}` : " · no rate for this year yet",
          ),
          t.notes ? h("p", { className: "trip-notes" }, t.notes) : null,
        ),
        h("div", { className: "row-actions" },
          h("button", { type: "button", className: "btn small", "aria-label": `Edit ${label}`, onclick: () => startEdit(t) }, ...iconLabel("edit", "Edit")),
          deleteBtn,
        ),
      );
    });
    recentList.append(...items);
    stagger(childElements(recentList));
  }

  function renderGlance() {
    const data = ctx.getData();
    const year = new Date().getFullYear();
    const summary = summarise(filterTrips(data.trips, { year }), data.vehicles, data.settings.displayUnit);
    odometer(glanceOdo, formatNumber(summary.distance, 2));
    glanceMeta.textContent = `${UNIT_LABELS[data.settings.displayUnit]} across ${summary.count} ${summary.count === 1 ? "trip" : "trips"} in ${year}.`;
    if (lastYearDistance !== null && lastYearDistance !== summary.distance) pulse(glanceCard);
    lastYearDistance = summary.distance;
  }

  /** @param {WayfareData} data */
  function fillVehicleOptions(data) {
    const prev = vehicleIn.value;
    vehicleIn.replaceChildren(
      h("option", { value: "" }, "Choose a vehicle"),
      ...data.vehicles.map((v) => h("option", { value: v.id }, `${v.name} (${UNIT_LABELS[v.unit]})`)),
    );
    vehicleIn.value = data.vehicles.some((v) => v.id === prev) ? prev : "";
  }

  function update() {
    const data = ctx.getData();
    const hasVehicles = data.vehicles.length > 0;
    vehicleNeededNote.hidden = hasVehicles;
    form.hidden = !hasVehicles;
    fillVehicleOptions(data);
    places.replaceChildren(...placesIn(data).map((p) => h("option", { value: p })));
    renderGlance();
    renderFavourites(data);
    renderRecent(data);
    updatePreview();
  }

  return {
    el: root,
    enter() {
      if (editingId === null) fillDefaults();
      update();
    },
    update,
  };
}

