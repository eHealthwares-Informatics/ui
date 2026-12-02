import { rxsoftApi } from '@/lib/rxsoft-api';

export const METRIC_SERVICES = [
  'rxsoft',
  'identity',
  'emr',
  'lims',
  'conversation',
  'interop',
  'concepts',
] as const;

export type MetricService = (typeof METRIC_SERVICES)[number];

export type MetricsTotals = {
  requests: number;
  errors: number;
  clientErrors: number;
  errorRate: number;
  avgMs: number;
  p95Ms: number;
  uniqueIps: number;
  uniqueUsers: number;
};

export type MetricsOverview = {
  service: MetricService;
  range: { from: string; to: string };
  totals: MetricsTotals;
  previous: MetricsTotals;
  series: {
    date: string;
    requests: number;
    errors: number;
    clientErrors: number;
    avgMs: number;
  }[];
};

export type RouteMetric = {
  method: string;
  route: string;
  requests: number;
  errors: number;
  clientErrors: number;
  avgMs: number;
  p95Ms: number;
};

export type IpMetric = {
  ip: string;
  requests: number;
  errors: number;
  clientErrors: number;
  distinctRoutes: number;
  firstSeen: string;
  lastSeen: string;
  userAgent?: string;
  isBot?: boolean;
  perMinute?: number;
  reasons?: string[];
};

export type RawMetric = {
  _id: string;
  service: string;
  method: string;
  route: string;
  path?: string;
  statusCode: number;
  durationMs: number;
  ip?: string;
  userAgent?: string;
  isBot?: boolean;
  userId?: string;
  username?: string;
  organisationId?: string;
  ts: string;
};

export type SecurityConfig = {
  service: string;
  enabled: boolean;
  windowMs: number;
  maxRequests: number;
  rules: {
    pattern: string;
    action: 'allow' | 'block';
    enabled?: boolean;
    priority?: number;
  }[];
  version: string;
};

export type MetricsQuery = {
  service: MetricService;
  from: string;
  to: string;
  interval?: 'hour' | 'day' | 'week';
};

function params(query: MetricsQuery) {
  return {
    service: query.service,
    from: query.from,
    to: query.to,
    interval: query.interval ?? 'hour',
  };
}

export async function fetchMetricsOverview(query: MetricsQuery): Promise<MetricsOverview> {
  const { data } = await rxsoftApi.get<MetricsOverview>('/metrics/overview', {
    params: params(query),
  });
  return data;
}

export async function fetchMetricsRoutes(query: MetricsQuery): Promise<RouteMetric[]> {
  const { data } = await rxsoftApi.get<RouteMetric[]>('/metrics/routes', {
    params: params(query),
  });
  return data;
}

export async function fetchMetricsIps(query: MetricsQuery): Promise<IpMetric[]> {
  const { data } = await rxsoftApi.get<IpMetric[]>('/metrics/ips', {
    params: params(query),
  });
  return data;
}

export async function fetchMetricsSuspicious(query: MetricsQuery): Promise<IpMetric[]> {
  const { data } = await rxsoftApi.get<IpMetric[]>('/metrics/suspicious', {
    params: params(query),
  });
  return data;
}

export async function fetchMetricsSecurity(service: MetricService): Promise<SecurityConfig> {
  const { data } = await rxsoftApi.get<SecurityConfig>('/metrics/security', {
    params: { service },
  });
  return data;
}

export async function fetchMetricEvents(
  query: MetricsQuery & { page?: number; limit?: number }
): Promise<{
  data: RawMetric[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}> {
  const { data } = await rxsoftApi.get('/metrics/events', {
    params: { ...params(query), page: query.page ?? 1, limit: query.limit ?? 25 },
  });
  return data;
}

export async function blockMetricIp(ip: string, note?: string): Promise<void> {
  await rxsoftApi.post('/metrics/block-ip', { ip, note });
}
