export type DocumentationActor = {
  userId: string;
  name: string;
  role: string;
  organizationId: string;
};

export type DocumentationMeta = {
  user: DocumentationActor;
  facility: string;
  site: string;
  systemState: string;
  envLabel: string;
  validationBuild: string;
  iqOqPq: string;
  part11: string;
  retention: string;
  sessionSeconds: number;
  verificationCode: string;
};

export type DocumentStatus =
  | 'Draft'
  | 'In review'
  | 'Approved'
  | 'Effective'
  | 'Superseded'
  | 'Overdue';

export type DocumentSummary = {
  id: string;
  documentId: string;
  title: string;
  sub: string;
  type: string;
  version: string;
  owner: string;
  status: DocumentStatus;
  effectiveDate: string;
  lastModified: string;
};

export type VersionEntry = {
  version: string;
  state: string;
  effective: string;
  createdBy: string;
  signature: string;
};

export type Approval = {
  id: string;
  name: string;
  role: string;
  userId: string;
  meaning: string;
  timestamp: string;
  status: 'reviewed' | 'pending' | 'rejected' | string;
  nodeId?: string;
};

export type DocumentComment = {
  id: string;
  anchor: string;
  who: string;
  meta: string;
  body: string;
};

export type RelatedRecord = {
  record: string;
  relationship: string;
  state: string;
};

export type ChangeLedgerEntry = {
  id: string;
  kind: 'text' | 'table' | 'format' | 'meta' | string;
  kindLabel: string;
  was: string;
  now: string;
  note: string;
};

export type ComparePane = {
  version: string;
  state: string;
  label: string;
  html: string;
};

export type DocumentCompare = {
  summary: {
    textChanges: number;
    tableChanges: number;
    formattingChanges: number;
    metadataChanges: number;
    total: number;
  };
  left: ComparePane;
  right: ComparePane;
  ledger: ChangeLedgerEntry[];
};

export type SignatureStatus = {
  authored: string;
  smeReview: string;
  qaReview: string;
  finalApproval: string;
  narrative: string;
  detail: string;
};

export type DocumentDetail = DocumentSummary & {
  retention: string;
  template: string;
  changeControl: string;
  content: string;
  versions: VersionEntry[];
  approvals: Approval[];
  route: Record<string, unknown>;
  comments: DocumentComment[];
  relatedRecords: RelatedRecord[];
  compare: DocumentCompare | null;
  signatureStatus: SignatureStatus;
  createdBy: string;
};

export type ReviewTask = {
  taskId: string;
  documentId: string;
  version: string;
  title: string;
  type: string;
  dueDate: string;
  group: string;
  status: string;
  urgent: boolean;
  assignee: string;
  preview: string;
  completedAt: string;
  completedBy: string;
  meaning: string;
};

export type WorkflowTemplate = {
  id: string;
  name: string;
  meta: string;
};

export type WorkflowNode = {
  nodeId: string;
  stageLabel: string;
  title: string;
  meta: string;
  state: 'done' | 'active' | 'pending' | string;
  left: number;
  top: number;
  kind: 'stage' | 'gate' | 'reviewer' | string;
  reveal?: boolean;
};

export type WorkflowNodeConfig = {
  title: string;
  nodeId: string;
  owner: string;
  dueDate: string;
  requiredRole: string;
  parallelApproval: boolean;
  evidenceRequired: boolean;
  escalationPath: string;
};

export type SignatureEvidence = {
  left: number;
  top: number;
  who: string;
  meta: string;
};

export type WorkflowData = {
  activeTemplate: string;
  templates: WorkflowTemplate[];
  nodes: WorkflowNode[];
  gate: { label: string; left: number; top: number; width: number };
  signatureEvidence: SignatureEvidence[];
  nodeConfigs: Record<string, WorkflowNodeConfig>;
};

export type AuditEvent = {
  id: string;
  eventId: string;
  ts: string;
  user: string;
  role: string;
  record: string;
  action: string;
  detail: string;
  reason: string;
  signature: boolean;
  manifest?: Record<string, unknown> | null;
};

export type ReportTile = {
  n: string;
  lines: string[];
};

export type ReportOutput = {
  id: string;
  kind: 'register' | 'signatures' | 'audit' | string;
  title: string;
  description: string;
  generatedAt: string;
  generatedBy: string;
};

export type ReportsData = {
  tiles: ReportTile[];
  outputs: ReportOutput[];
  generatedAt: string;
  stats: {
    controlledRecords: number;
    openReviews: number;
    overdue: number;
    lastRegisterSync: string;
    auditActionsThisMonth: number;
    pendingSignatures: number;
    overdueReviews: number;
    reviewsOnTime: string;
    completedSignatures: number;
    registerCompleteness: string;
  };
};

export type RoleMatrixCell = {
  state: 'yes' | 'limited' | 'no' | string;
  label: string;
};

export type RoleMatrixRow = {
  capability: string;
  cells: RoleMatrixCell[];
};

export type AccessControlRow = {
  control: string;
  config: string;
  state: string;
};

export type SignatureConfigRow = {
  attribute: string;
  value: string;
};

export type AdminData = {
  columns: string[];
  roleMatrix: RoleMatrixRow[];
  accessControls: AccessControlRow[];
  signatureConfig: SignatureConfigRow[];
};

export type SignatureResult = {
  signature: {
    eventId: string;
    manifestId: string;
    line: string;
    event: AuditEvent;
    manifest: Record<string, unknown>;
  };
  document: DocumentDetail;
};

export type SignMeaning = 'Authored' | 'Reviewed' | 'Approved' | 'Rejected' | 'Effective';

export type SignPayload = {
  meaning: SignMeaning;
  comment?: string;
  password: string;
  code: string;
  taskId?: string;
};

export type CreateDocumentPayload = {
  template?: string;
  title: string;
  type: string;
  owner: string;
};
