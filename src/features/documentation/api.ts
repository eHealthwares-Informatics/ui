import { documentationApi } from '@/lib/documentation-api';
import type {
  AdminData,
  AuditEvent,
  CreateDocumentPayload,
  DocumentCompare,
  DocumentDetail,
  DocumentSummary,
  DocumentationMeta,
  ReportOutput,
  ReportsData,
  ReviewTask,
  RoleMatrixRow,
  SignatureResult,
  SignPayload,
  WorkflowData,
  WorkflowNodeConfig,
} from './types';

function encode(id: string): string {
  return encodeURIComponent(id);
}

export async function fetchDocumentationMeta(): Promise<DocumentationMeta> {
  const { data } = await documentationApi.get<DocumentationMeta>(`/meta`);
  return data;
}

export async function fetchDocuments(params?: {
  status?: string;
  type?: string;
  search?: string;
  limit?: number;
}): Promise<{ data: DocumentSummary[]; meta: { total: number } }> {
  const { data } = await documentationApi.get<{
    data: DocumentSummary[];
    meta: { total: number };
  }>(`/documents`, { params });
  return data;
}

export async function fetchDocument(id: string): Promise<DocumentDetail> {
  const { data } = await documentationApi.get<DocumentDetail>(`/documents/${encode(id)}`);
  return data;
}

export async function createDocument(payload: CreateDocumentPayload): Promise<DocumentDetail> {
  const { data } = await documentationApi.post<DocumentDetail>(`/documents`, payload);
  return data;
}

export async function saveDocumentContent(id: string, content: string): Promise<DocumentDetail> {
  const { data } = await documentationApi.patch<DocumentDetail>(
    `/documents/${encode(id)}/content`,
    { content }
  );
  return data;
}

export async function sendDocumentForReview(
  id: string,
  payload?: { workflow?: string; reviewers?: string[] }
): Promise<{ document: DocumentDetail; workflow: WorkflowData }> {
  const { data } = await documentationApi.post<{
    document: DocumentDetail;
    workflow: WorkflowData;
  }>(`/documents/${encode(id)}/send-for-review`, payload ?? {});
  return data;
}

export async function fetchDocumentCompare(id: string): Promise<DocumentCompare> {
  const { data } = await documentationApi.get<DocumentCompare>(`/documents/${encode(id)}/compare`);
  return data;
}

export async function signDocument(id: string, payload: SignPayload): Promise<SignatureResult> {
  const { data } = await documentationApi.post<SignatureResult>(
    `/documents/${encode(id)}/signatures`,
    payload
  );
  return data;
}

export async function fetchTasks(): Promise<{
  data: ReviewTask[];
  meta: { total: number; open: number; overdue: number };
}> {
  const { data } = await documentationApi.get<{
    data: ReviewTask[];
    meta: { total: number; open: number; overdue: number };
  }>(`/tasks`);
  return data;
}

export async function fetchWorkflow(): Promise<WorkflowData> {
  const { data } = await documentationApi.get<WorkflowData>(`/workflow`);
  return data;
}

export async function updateWorkflowNode(
  nodeId: string,
  payload: Partial<WorkflowNodeConfig>
): Promise<WorkflowData> {
  const { data } = await documentationApi.patch<WorkflowData>(
    `/workflow/nodes/${encode(nodeId)}`,
    payload
  );
  return data;
}

export type AuditQuery = {
  range?: string;
  user?: string;
  role?: string;
  action?: string;
  recordId?: string;
  signatureOnly?: string;
};

export async function fetchAudit(
  params?: AuditQuery
): Promise<{ data: AuditEvent[]; meta: { total: number } }> {
  const { data } = await documentationApi.get<{
    data: AuditEvent[];
    meta: { total: number };
  }>(`/audit`, { params });
  return data;
}

export async function fetchReports(): Promise<ReportsData> {
  const { data } = await documentationApi.get<ReportsData>(`/reports`);
  return data;
}

export async function generateReportOutput(
  outputId: string
): Promise<{ output: ReportOutput; event: AuditEvent }> {
  const { data } = await documentationApi.post<{
    output: ReportOutput;
    event: AuditEvent;
  }>(`/reports/outputs/${encode(outputId)}/generate`);
  return data;
}

export async function fetchAdmin(): Promise<AdminData> {
  const { data } = await documentationApi.get<AdminData>(`/admin`);
  return data;
}

export async function updatePermissions(roleMatrix: RoleMatrixRow[]): Promise<AdminData> {
  const { data } = await documentationApi.patch<AdminData>(`/admin/permissions`, {
    roleMatrix,
  });
  return data;
}
