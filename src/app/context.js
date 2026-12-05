/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Types shared by the app's views. Nothing to run here.

/** @typedef {import("../core/types.js").WayfareData} WayfareData */

/**
 * What every view can ask the app for.
 * @typedef {object} AppContext
 * @property {() => WayfareData} getData
 * @property {(next: WayfareData) => boolean} commit  saves and refreshes every view; false when the save failed
 * @property {(message: string, opts?: { error?: boolean }) => void} announce  polite status message
 * @property {(route: string) => void} go  open another section
 * @property {() => void} celebrate  burst, plus the chime when sound is on
 */

/**
 * @typedef {object} View
 * @property {HTMLElement} el
 * @property {() => void} enter   the section was just shown
 * @property {() => void} update  the data changed
 */

export {};
