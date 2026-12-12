/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Starts the app: loads the saved data, builds the sections, and handles the
// header controls (theme, celebration sound) and section switching.
import { h } from "./dom.js";
import { createStore } from "./store.js";
import { emptyData } from "../core/validate.js";
import { updateSettings } from "../core/model.js";
import { THEMES } from "../core/types.js";
import { burst, chime, withViewTransition } from "../ui/effects.js";
import { setIcon, setLabel } from "../ui/icons.js";
import { createLogView } from "./views/log-view.js";
import { createYearView } from "./views/year-view.js";
import { createVehiclesView } from "./views/vehicles-view.js";
import { createReportView } from "./views/report-view.js";
import { createDataView } from "./views/data-view.js";
import { APP_NAME, APP_VERSION } from "../core/version.js";

/** @typedef {import("./context.js").AppContext} AppContext */
/** @typedef {import("./context.js").View} View */
/** @typedef {import("../core/types.js").WayfareData} WayfareData */
/** @typedef {import("../core/types.js").Theme} Theme */

const ROUTE_TITLES = { log: "Log trip", year: "Year", vehicles: "Vehicles", report: "Report", data: "Data" };
const THEME_NAMES = { auto: "auto", light: "light", dark: "dark" };

/** @returns {Storage | null} */
function browserStorage() {
  try {
    const storage = window.localStorage;
    storage.getItem("wayfare.probe");
    return storage;
  } catch {
    return null;
  }
}

/** A stand-in when the browser refuses storage: works until the page closes. */
/** @returns {Storage} */
function memoryStorage() {
  /** @type {Map<string, string>} */
  const map = new Map();
  return /** @type {Storage} */ ({
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    get length() {
      return map.size;
    },
    key: () => null,
    clear: () => map.clear(),
  });
}

function boot() {
  document.getElementById("boot-error")?.remove();
  const view = /** @type {HTMLElement} */ (document.getElementById("view"));
  const status = /** @type {HTMLElement} */ (document.getElementById("status"));
  const themeBtn = /** @type {HTMLButtonElement} */ (document.getElementById("theme-toggle"));
  const soundBtn = /** @type {HTMLButtonElement} */ (document.getElementById("sound-toggle"));
  const nav = [...document.querySelectorAll("nav.tabs a[data-route]")].filter((a) => a instanceof HTMLAnchorElement);

  const storageApi = browserStorage();
  const store = createStore(storageApi ?? memoryStorage());
  const loaded = store.load();
  /** @type {WayfareData} */
  let data = loaded.ok && loaded.data ? loaded.data : emptyData();

  /** @type {string[]} */
  const notices = [];
  if (!storageApi) notices.push("This browser doesn't allow saving here. Your trips will be lost when you close this page, so export a backup before you leave.");
  if (!loaded.ok) {
    notices.push(`Your saved data couldn't be read (${loaded.errors.join(" ")}). A copy is kept in this browser, and Wayfare has started empty. Restore a backup from the Data section if you have one.`);
  }

  /** @type {number | undefined} */
  let toastTimer;
  /**
   * @param {string} message
   * @param {{ error?: boolean }} [opts]
   */
  const announce = (message, opts = {}) => {
    status.textContent = message;
    status.classList.toggle("is-error", Boolean(opts.error));
    status.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => status.classList.remove("is-visible"), opts.error ? 9000 : 4500);
  };

  /** @type {AppContext} */
  const ctx = {
    getData: () => data,
    commit(next) {
      const saved = store.save(next);
      if (!saved.ok) {
        announce(saved.error, { error: true });
        return false;
      }
      data = next;
      refresh();
      return true;
    },
    announce,
    go(route) {
      window.location.hash = route;
    },
    celebrate() {
      burst();
      if (data.settings.sound) chime();
    },
  };

  /** @type {Record<string, View>} */
  const views = {
    log: createLogView(ctx),
    year: createYearView(ctx),
    vehicles: createVehiclesView(ctx),
    report: createReportView(ctx),
    data: createDataView(ctx),
  };

  if (notices.length) {
    view.append(
      h("div", { className: "card notice startup-notice", role: "alert" }, ...notices.map((n) => h("p", {}, n))),
    );
  }
  for (const v of Object.values(views)) {
    v.el.hidden = true;
    view.append(v.el);
  }
  view.querySelector(".skeleton")?.remove();

  /** Theme and sound follow the saved settings. */
  function applySettings() {
    const { theme, sound } = data.settings;
    if (theme === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    setLabel(themeBtn, `Theme: ${THEME_NAMES[theme]}`);
    setIcon(themeBtn, theme === "auto" ? "auto" : theme === "light" ? "sun" : "moon");
    themeBtn.setAttribute("aria-label", `Colour theme: ${THEME_NAMES[theme]}. Press to change.`);
    setLabel(soundBtn, `Celebration sound: ${sound ? "on" : "off"}`);
    setIcon(soundBtn, sound ? "soundOn" : "soundOff");
    soundBtn.setAttribute("aria-pressed", String(sound));
  }

  function refresh() {
    applySettings();
    for (const v of Object.values(views)) v.update();
  }

  /** @returns {string} */
  function routeFromHash() {
    const r = window.location.hash.slice(1);
    return Object.prototype.hasOwnProperty.call(ROUTE_TITLES, r) ? r : "log";
  }

  /** @type {string | null} */
  let current = null;
  /** @param {string} route */
  function show(route) {
    const apply = () => {
      for (const [name, v] of Object.entries(views)) v.el.hidden = name !== route;
      for (const a of nav) {
        if (a.dataset.route === route) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      }
      const el = views[route].el;
      el.classList.remove("view-enter");
      void el.offsetWidth;
      el.classList.add("view-enter");
      views[route].enter();
      document.title = `${ROUTE_TITLES[/** @type {keyof typeof ROUTE_TITLES} */ (route)]} · Wayfare`;
    };
    const changed = route !== current;
    current = route;
    if (changed) withViewTransition(apply);
    else apply();
    if (changed) view.focus({ preventScroll: true });
  }

  window.addEventListener("hashchange", () => show(routeFromHash()));
  document.getElementById("skip-link")?.addEventListener("click", (e) => {
    e.preventDefault();
    view.focus();
  });

  themeBtn.addEventListener("click", () => {
    const order = /** @type {Theme[]} */ ([...THEMES]);
    const next = order[(order.indexOf(data.settings.theme) + 1) % order.length];
    if (ctx.commit(updateSettings(data, { theme: next }))) announce(`Theme set to ${THEME_NAMES[next]}.`);
  });

  soundBtn.addEventListener("click", () => {
    const next = !data.settings.sound;
    if (ctx.commit(updateSettings(data, { sound: next }))) {
      announce(next ? "Celebration sound on. You'll hear a soft chime at milestones." : "Celebration sound off.");
      if (next) chime();
    }
  });

  if (storageApi && "serviceWorker" in navigator && /^https?:$/.test(window.location.protocol)) {
    navigator.serviceWorker.register("sw.js").catch(() => {
      // Offline support is a bonus; the app works without it.
    });
  }

  refresh();
  show(routeFromHash());
  document.documentElement.dataset.version = APP_VERSION;
  document.title = `${ROUTE_TITLES[/** @type {keyof typeof ROUTE_TITLES} */ (routeFromHash())]} · ${APP_NAME}`;
}

boot();
