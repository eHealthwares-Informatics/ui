import { rxsoftApi } from '@/lib/rxsoft-api';

export type IpRuleAction = 'allow' | 'block';

export type RateLimitConfig = {
  id: 'global';
  enabled: boolean;
  windowMs: number;
  maxRequests: number;
  keyHeader: string;
  skipHeader: string;
  skipHeaderEnabled: boolean;
  rules: {
    pattern: string;
    action: IpRuleAction;
    enabled?: boolean;
    priority?: number;
  }[];
  updatedAt: string | null;
};

export type RateLimitRule = {
  id: string;
  pattern: string;
  action: IpRuleAction;
  note: string | null;
  enabled: boolean;
  priority: number;
  createdAt: string;
  updatedAt: string;
};

export type RateLimitRuleInput = {
  pattern: string;
  action: IpRuleAction;
  note?: string;
  priority?: number;
  enabled?: boolean;
};

export type RateLimitTestResult = {
  decision: IpRuleAction | null;
  rule: { pattern: string; action: IpRuleAction; priority?: number } | null;
};

export async function fetchRateLimitConfig(): Promise<RateLimitConfig> {
  const { data } = await rxsoftApi.get<RateLimitConfig>('/rate-limit/config');
  return data;
}

export async function updateRateLimitConfig(
  payload: Partial<
    Pick<RateLimitConfig, 'enabled' | 'windowMs' | 'maxRequests' | 'skipHeaderEnabled'>
  >
): Promise<RateLimitConfig> {
  const { data } = await rxsoftApi.patch<RateLimitConfig>('/rate-limit/config', payload);
  return data;
}

export async function fetchRateLimitRules(): Promise<RateLimitRule[]> {
  const { data } = await rxsoftApi.get<{
    data: RateLimitRule[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }>('/rate-limit/rules', { params: { limit: 200, sortBy: 'priority', sortOrder: 'asc' } });
  return data.data;
}

export async function createRateLimitRule(payload: RateLimitRuleInput): Promise<RateLimitRule> {
  const { data } = await rxsoftApi.post<RateLimitRule>('/rate-limit/rules', payload);
  return data;
}

export async function updateRateLimitRule(
  id: string,
  payload: Partial<RateLimitRuleInput>
): Promise<RateLimitRule> {
  const { data } = await rxsoftApi.patch<RateLimitRule>(`/rate-limit/rules/${id}`, payload);
  return data;
}

export async function deleteRateLimitRule(id: string): Promise<void> {
  await rxsoftApi.delete(`/rate-limit/rules/${id}`);
}

export async function testRateLimitIp(ip: string): Promise<RateLimitTestResult> {
  const { data } = await rxsoftApi.post<RateLimitTestResult>('/rate-limit/test', { ip });
  return data;
}
