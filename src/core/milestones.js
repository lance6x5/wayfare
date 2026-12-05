/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Moments worth a celebration: the first trip ever, then every ten trips.

/**
 * @param {number} before trips saved before this one
 * @param {number} after trips saved after it
 * @returns {string | null} what to celebrate, or null
 */
export function milestoneFor(before, after) {
  if (after <= before) return null;
  if (before === 0 && after >= 1) return "First trip logged";
  if (Math.floor(after / 10) > Math.floor(before / 10)) return `${Math.floor(after / 10) * 10} trips logged`;
  return null;
}
