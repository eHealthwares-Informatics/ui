import { rxsoftApi } from '@/lib/rxsoft-api';

export type AnalyticsSite = 'website' | 'admin';

export type AnalyticsTotals = {
  pageviews: number;
  sessions: number;
  visitors: number;
  bounces: number;
  bounceRate: number;
  avgDurationMs: number;
};

export type OverviewResponse = {
  site: AnalyticsSite;
  range: { from: string; to: string };
  totals: AnalyticsTotals;
  previous: AnalyticsTotals;
  series: { date: string; pageviews: number; visitors: number }[];
};

export type PageRow = { path: string; views: number; visitors: number };
export type ReferrerRow = { source: string; visits: number; visitors: number };
export type GroupRow = { key: string; visits: number; visitors: number };

export type DevicesResponse = {
  types: GroupRow[];
  browsers: GroupRow[];
  countries: GroupRow[];
};

export type LiveResponse = {
  count: number;
  visitors: {
    visitorHash: string;
    lastPath: string;
    lastSeen: string;
    username?: string;
    moduleId?: string;
  }[];
};

export type UsageResponse = {
  modules: GroupRow[];
  routes: PageRow[];
  users: { userId?: string; username?: string; views: number }[];
  organisations: GroupRow[];
};

export type EventRow = {
  _id: string;
  ts: string;
  site: AnalyticsSite;
  type: string;
  path: string;
  ip?: string;
  sessionId: string;
  referrerHost?: string;
  device?: { type?: string; os?: string; browser?: string };
  country?: string;
  userId?: string;
  username?: string;
  organisationId?: string;
  moduleId?: string;
  durationMs?: number;
  consent?: string;
};

export type EventsResponse = {
  data: EventRow[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

export type AnalyticsQuery = {
  site: AnalyticsSite;
  from: string;
  to: string;
  interval?: 'hour' | 'day' | 'week' | 'month';
};

function params(query: AnalyticsQuery): Record<string, string> {
  return {
    site: query.site,
    from: query.from,
    to: query.to,
    interval: query.interval ?? 'day',
  };
}

export async function fetchOverview(query: AnalyticsQuery): Promise<OverviewResponse> {
  const { data } = await rxsoftApi.get<OverviewResponse>('/ehealthwares/admin/analytics/overview', {
    params: params(query),
  });
  return data;
}

export async function fetchPages(query: AnalyticsQuery): Promise<PageRow[]> {
  const { data } = await rxsoftApi.get<PageRow[]>('/ehealthwares/admin/analytics/pages', {
    params: params(query),
  });
  return data;
}

export async function fetchReferrers(query: AnalyticsQuery): Promise<ReferrerRow[]> {
  const { data } = await rxsoftApi.get<ReferrerRow[]>('/ehealthwares/admin/analytics/referrers', {
    params: params(query),
  });
  return data;
}

export async function fetchDevices(query: AnalyticsQuery): Promise<DevicesResponse> {
  const { data } = await rxsoftApi.get<DevicesResponse>('/ehealthwares/admin/analytics/devices', {
    params: params(query),
  });
  return data;
}

export async function fetchLive(site: AnalyticsSite): Promise<LiveResponse> {
  const { data } = await rxsoftApi.get<LiveResponse>('/ehealthwares/admin/analytics/live', {
    params: { site },
  });
  return data;
}

export async function fetchUsage(query: AnalyticsQuery): Promise<UsageResponse> {
  const { data } = await rxsoftApi.get<UsageResponse>('/ehealthwares/admin/analytics/usage', {
    params: params(query),
  });
  return data;
}

export async function fetchEvents(
  query: AnalyticsQuery & { page?: number; limit?: number }
): Promise<EventsResponse> {
  const { data } = await rxsoftApi.get<EventsResponse>('/ehealthwares/admin/analytics/events', {
    params: {
      ...params(query),
      page: query.page ?? 1,
      limit: query.limit ?? 50,
    },
  });
  return data;
}

export async function downloadEventsCsv(query: AnalyticsQuery): Promise<Blob> {
  const { data } = await rxsoftApi.get<Blob>('/ehealthwares/admin/analytics/events.csv', {
    params: params(query),
    responseType: 'blob',
  });
  return data;
}
