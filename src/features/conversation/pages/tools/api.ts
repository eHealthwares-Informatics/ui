import { conversationApi } from '@/lib/conversation-api';

export type ToolImportAction = 'create' | 'update' | 'skip';

export interface ToolRecordSummary {
  code: string;
  name?: string;
  kind?: string;
  scope?: string;
  sideEffect?: string;
  isActive?: boolean;
  [key: string]: unknown;
}

export interface ToolImportEntry {
  code: string;
  action: ToolImportAction;
  reason?: string;
}

export interface PostgresImportPayload {
  code: string;
  name: string;
  connectionRef: string;
  statement: string;
  description?: string;
  instructions?: string;
  tags?: string[];
  scope?: string;
  sideEffect?: 'read' | 'write';
  parameters?: unknown[];
  attributes?: unknown[];
  outputSchema?: Record<string, unknown>;
  limits?: Record<string, unknown>;
  dryRun?: boolean;
  force?: boolean;
}

export interface PostgresImportResult {
  action: ToolImportAction;
  tool: ToolRecordSummary;
  reason?: string;
  dryRun: boolean;
}

export interface OpenApiImportPayload {
  specUrl?: string;
  document?: Record<string, unknown> | string;
  baseUrl?: string;
  authRef?: string;
  tags?: string[];
  excludeTags?: string[];
  operationIds?: string[];
  sourceRef?: string;
  dryRun?: boolean;
  force?: boolean;
}

export interface OpenApiImportResult {
  sourceRef: string;
  dryRun: boolean;
  summary: { create: number; update: number; skip: number };
  entries: ToolImportEntry[];
  tools?: ToolRecordSummary[];
}

export async function seedNativeTools(): Promise<{
  created: number;
  updated: number;
  skipped: number;
}> {
  const { data } = await conversationApi.post('/tools/seed/native');
  return data;
}

export async function importPostgresTool(
  payload: PostgresImportPayload
): Promise<PostgresImportResult> {
  const { data } = await conversationApi.post('/tools/import/postgres', payload);
  return data;
}

export async function importOpenApiTools(
  payload: OpenApiImportPayload
): Promise<OpenApiImportResult> {
  const { data } = await conversationApi.post('/tools/import/openapi', payload);
  return data;
}

export async function listToolOptions(): Promise<ToolRecordSummary[]> {
  const { data } = await conversationApi.get('/tools', {
    params: { includeInactive: false },
  });
  const rows = Array.isArray(data) ? data : (data?.data ?? []);
  return Array.isArray(rows) ? rows : [];
}
