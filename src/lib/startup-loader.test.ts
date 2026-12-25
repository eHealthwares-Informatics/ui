import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  STARTUP_LOADER_DATE_KEY,
  todayKey,
  isFirstLoadOfTheDay,
  isLoadWithoutCache,
  isHardRefresh,
  shouldShowStartupLoader,
} from './startup-loader';

const KEY = STARTUP_LOADER_DATE_KEY;

function clearStorage(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Override Navigation Timing for the document navigation entry. */
function setNavigation(entry: { type?: string; transferSize?: number } | null): void {
  const entries = entry ? [{ transferSize: 0, ...entry }] : [];
  vi.spyOn(performance, 'getEntriesByType').mockImplementation(() => entries as never);
}

beforeEach(() => {
  clearStorage();
  vi.restoreAllMocks();
  /* Default: an ordinary same-day cached navigation (transferSize 0). */
  setNavigation({ type: 'navigate', transferSize: 0 });
});

afterEach(() => {
  clearStorage();
  vi.restoreAllMocks();
});

describe('todayKey', () => {
  it('returns YYYY-MM-DD in local time', () => {
    const d = new Date();
    const expected =
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0');
    expect(todayKey()).toBe(expected);
    expect(todayKey()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('isFirstLoadOfTheDay', () => {
  it('shows on the very first load of the day and persists today', () => {
    expect(isFirstLoadOfTheDay()).toBe(true);
    expect(window.localStorage.getItem(KEY)).toBe(todayKey());
  });

  it('stays hidden for the rest of the day', () => {
    isFirstLoadOfTheDay();
    expect(isFirstLoadOfTheDay()).toBe(false);
  });

  it('shows again on a new calendar day', () => {
    window.localStorage.setItem(KEY, '1999-01-01');
    expect(isFirstLoadOfTheDay()).toBe(true);
    expect(window.localStorage.getItem(KEY)).toBe(todayKey());
  });

  it('shows (safe default) when localStorage is unavailable', () => {
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(isFirstLoadOfTheDay()).toBe(true);
  });
});

describe('isLoadWithoutCache', () => {
  it('is true when the document was fetched from the network', () => {
    setNavigation({ type: 'navigate', transferSize: 12345 });
    expect(isLoadWithoutCache()).toBe(true);
  });

  it('is false when the document was served from the HTTP cache', () => {
    setNavigation({ type: 'navigate', transferSize: 0 });
    expect(isLoadWithoutCache()).toBe(false);
  });

  it('is false when there is no navigation timing entry', () => {
    setNavigation(null);
    expect(isLoadWithoutCache()).toBe(false);
  });
});

describe('isHardRefresh', () => {
  it('is true for a reload that re-fetched everything from the network', () => {
    setNavigation({ type: 'reload', transferSize: 12345 });
    expect(isHardRefresh()).toBe(true);
  });

  it('is false for a soft reload served from cache', () => {
    setNavigation({ type: 'reload', transferSize: 0 });
    expect(isHardRefresh()).toBe(false);
  });

  it('is false for a cached navigation even if bytes were transferred', () => {
    setNavigation({ type: 'navigate', transferSize: 12345 });
    expect(isHardRefresh()).toBe(false);
  });
});

describe('shouldShowStartupLoader', () => {
  it('shows on the first load of the day', () => {
    expect(shouldShowStartupLoader()).toBe(true);
  });

  it('stays hidden on a cached same-day navigation', () => {
    isFirstLoadOfTheDay(); // consume the first-load-of-the-day gate
    setNavigation({ type: 'navigate', transferSize: 0 });
    expect(shouldShowStartupLoader()).toBe(false);
  });

  it('shows on a cache-bypassing load mid-day', () => {
    isFirstLoadOfTheDay();
    setNavigation({ type: 'navigate', transferSize: 12345 });
    expect(shouldShowStartupLoader()).toBe(true);
  });

  it('shows on a hard refresh mid-day', () => {
    isFirstLoadOfTheDay();
    setNavigation({ type: 'reload', transferSize: 12345 });
    expect(shouldShowStartupLoader()).toBe(true);
  });

  it('stays hidden on a soft reload from cache mid-day', () => {
    isFirstLoadOfTheDay();
    setNavigation({ type: 'reload', transferSize: 0 });
    expect(shouldShowStartupLoader()).toBe(false);
  });

  it('shows (safe default) when storage/timing is unavailable', () => {
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(shouldShowStartupLoader()).toBe(true);
  });
});
