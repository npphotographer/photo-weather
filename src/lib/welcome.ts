/**
 * The welcome page shows every time the app opens (Neil, 2026-12-09), so "seen" lasts only
 * for this run of the app: it is never saved. Once someone searches or taps "Use my location",
 * the Forecast tab stops sending them back to it until the app is opened again.
 */
let seen = false;

export const welcomeSeen = () => seen;
export const markWelcomeSeen = () => {
  seen = true;
};

/** Back to the start, as if the app had just been opened (after an hour away). */
export const resetWelcome = () => {
  seen = false;
};
