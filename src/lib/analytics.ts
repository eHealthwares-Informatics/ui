/**
 * Visit tracking for the admin SPA.
 *
 * Sends pageviews/engagement to rxsoft's public analytics collector. The
 * admin app is authenticated/B2B, so no consent banner is shown; attribution
 * (user, organisation, module) is attached to each event. The server also
 * verifies the bearer token when present and prefers its claims.
 */

import { getAccessToken } from '@/lib/auth-tokens';
import { useAuthStore } from '@/stores/auth-store';

const ENDPOINT =
  (import.meta.env.VITE_ANALYTICS_ENDPOINT as string | undefined) ||
  '/api/ehealthwares/analytics/events';

const SESSION_KEY = 'rxsoft_analytics_session';

export type AdminAnalyticsContext = {
  userId?: string;
  username?: string;
  organisationId?: string;
  roles?: string[];
  moduleId?: string;
};

export type PageViewPayload = {
  path: string;
  title?: string;
  moduleId?: string;
};

type EventPayload = {
  type?: 'pageview' | 'leave' | 'event';
  path: string;
  title?: string;
  sessionId: string;
  referrer?: string;
  utm?: Record<string, string>;
  screen?: string;
  language?: string;
  durationMs?: number;
  eventName?: string;
  consent?: 'unknown';
  userId?: string;
  username?: string;
  organisationId?: string;
  roles?: string[];
  moduleId?: string;
};

export function analyticsEnabled(): boolean {
  return import.meta.env.VITE_ANALYTICS_ENABLED !== 'false';
}

export function getAnalyticsSessionId(): string {
  if (typeof window === 'undefined') {
    return 'server';
  }
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return 'session-unavailable';
  }
}

function currentContext(): AdminAnalyticsContext {
  const user = useAuthStore.getState().user;
  if (!user) {
    return {};
  }
  return {
    userId: user.id,
    username: user.username,
    organisationId: user.organizationId ?? undefined,
    roles: user.roles,
  };
}

function send(payload: EventPayload, useBeacon: boolean): void {
  if (!analyticsEnabled() || typeof window === 'undefined') {
    return;
  }

  const body = JSON.stringify({ site: 'admin', consent: 'unknown', ...payload });
  const token = getAccessToken();

  if (useBeacon && navigator.sendBeacon) {
    try {
      if (navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }))) {
        return;
      }
    } catch {
      // fall through
    }
  }

  try {
    void fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body,
      keepalive: true,
    });
  } catch {
    // analytics must never break navigation
  }
}

export function trackPageView(payload: PageViewPayload, context?: AdminAnalyticsContext): void {
  if (typeof window === 'undefined') {
    return;
  }
  const attribution = context ?? currentContext();
  send(
    {
      type: 'pageview',
      path: payload.path,
      title: payload.title ?? document.title,
      moduleId: payload.moduleId,
      sessionId: getAnalyticsSessionId(),
      referrer: document.referrer || undefined,
      screen: `${window.screen.width}x${window.screen.height}`,
      language: navigator.language,
      ...attribution,
    },
    false
  );
}

export function trackLeave(payload: { path: string; durationMs: number }): void {
  if (typeof window === 'undefined') {
    return;
  }
  send(
    {
      type: 'leave',
      path: payload.path,
      durationMs: Math.max(0, Math.round(payload.durationMs)),
      sessionId: getAnalyticsSessionId(),
      ...currentContext(),
    },
    true
  );
}

export function trackEvent(name: string, payload: PageViewPayload & { moduleId?: string }): void {
  if (typeof window === 'undefined') {
    return;
  }
  send(
    {
      type: 'event',
      eventName: name,
      path: payload.path,
      title: document.title,
      moduleId: payload.moduleId,
      sessionId: getAnalyticsSessionId(),
      ...currentContext(),
    },
    true
  );
}
