/**
 * Startup loader gating.
 *
 * The branded "System startup" loader in `index.html` must not appear on every
 * page load. It shows only when one of the following is true:
 *  1. The first load of the calendar day (date gate persisted in localStorage).
 *  2. The document was fetched from the network, not the HTTP cache
 *     ("without cache" — e.g. DevTools "Disable cache", expired-cache reload).
 *  3. A hard refresh (Ctrl+F5 / Cmd+Shift+R): a reload whose resources were all
 *     re-fetched from the network.
 *
 * It stays hidden for ordinary cached navigations during the day.
 *
 * The gate runs synchronously in `index.html` (vanilla JS mirror below) before
 * the loader markup paints, so nothing flashes. This module is the source of
 * truth and is covered by `startup-loader.test.ts` — keep both implementations
 * in sync.
 */

export const STARTUP_LOADER_DATE_KEY = 'rxsoft_admin_loader_last_boot';

/** YYYY-MM-DD in local time — the calendar day gate. */
export function todayKey(): string {
  const d = new Date();
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}

/**
 * Condition 1: first load of the calendar day.
 *
 * Returns true and persists today's date when this is the first load of the
 * day. Subsequent loads the same day return false (the stored date already
 * equals today, and it rolls over automatically at midnight local time).
 * Safe default: show the loader when storage is unavailable.
 */
export function isFirstLoadOfTheDay(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return true;
  }
  try {
    const last = window.localStorage.getItem(STARTUP_LOADER_DATE_KEY);
    const today = todayKey();
    if (last !== today) {
      window.localStorage.setItem(STARTUP_LOADER_DATE_KEY, today);
      return true;
    }
    return false;
  } catch {
    /* storage unavailable / quota — show the loader rather than hide it */
    return true;
  }
}

/**
 * Condition 2: the document came from the network, not the HTTP cache.
 *
 * Navigation Timing: `transferSize === 0` means the response was served from
 * the HTTP cache; `transferSize > 0` means it was fetched from the network.
 * Covers DevTools "Disable cache" and any network-fetched navigation.
 */
export function isLoadWithoutCache(): boolean {
  try {
    const entries = performance.getEntriesByType('navigation');
    const nav = entries[0] as PerformanceNavigationTiming | undefined;
    if (!nav) {
      return false;
    }
    return (nav.transferSize ?? 0) > 0;
  } catch {
    return false;
  }
}

/**
 * Condition 3: hard refresh (Ctrl+F5 / Cmd+Shift+R).
 *
 * Browsers expose no perfect "hard refresh" signal — soft and hard reloads
 * both report `navigation.type === 'reload'`. The closest reliable client-side
 * indicator is a reload where every resource was re-fetched from the network
 * (`transferSize > 0`); a soft reload of cacheable resources reports 0.
 */
export function isHardRefresh(): boolean {
  try {
    const entries = performance.getEntriesByType('navigation');
    const nav = entries[0] as PerformanceNavigationTiming | undefined;
    if (!nav) {
      return false;
    }
    return nav.type === 'reload' && (nav.transferSize ?? 0) > 0;
  } catch {
    return false;
  }
}

/**
 * Show the System startup loader when ANY condition holds:
 * first load of the day, load without cache, or hard refresh.
 */
export function shouldShowStartupLoader(): boolean {
  return isFirstLoadOfTheDay() || isLoadWithoutCache() || isHardRefresh();
}
