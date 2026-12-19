import './documentation.css';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminView } from './admin-view';
import {
  createDocument,
  fetchAdmin,
  fetchAudit,
  fetchDocument,
  fetchDocumentCompare,
  fetchDocuments,
  fetchDocumentationMeta,
  fetchReports,
  fetchTasks,
  fetchWorkflow,
  generateReportOutput,
  saveDocumentContent,
  sendDocumentForReview,
  signDocument,
  updatePermissions,
  updateWorkflowNode,
  type AuditQuery,
} from './api';
import { AuditView } from './audit-view';
import { CompareView, type CompareTab } from './compare-view';
import { Icon, IconSprite } from './icons';
import { CreateModal, GuardModal, SignModal, WordDrawer } from './modals';
import { QueueView } from './queue-view';
import { RegisterView } from './register-view';
import { ReportsView } from './reports-view';
import { StatusStrip, downloadText, errorMessage, toCsv, type StatusMessage } from './shared';
import type {
  CreateDocumentPayload,
  DocumentDetail,
  ReviewTask,
  RoleMatrixRow,
  SignatureResult,
  SignMeaning,
  WorkflowNodeConfig,
} from './types';
import { WorkflowView } from './workflow-view';

type ViewName = 'register' | 'queue' | 'workflow' | 'compare' | 'audit' | 'reports' | 'admin';

type SignState = {
  open: boolean;
  docId: string;
  version: string;
  title: string;
  meaning: SignMeaning;
  taskId?: string;
  error: string | null;
  submitting: boolean;
  receipt: SignatureResult | null;
};

function SessionTimer({ initialSeconds }: { initialSeconds: number }) {
  const [secs, setSecs] = useState(initialSeconds);

  useEffect(() => {
    setSecs(initialSeconds);
  }, [initialSeconds]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSecs((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const minutes = String(Math.floor(secs / 60)).padStart(2, '0');
  const seconds = String(secs % 60).padStart(2, '0');

  return (
    <div
      className={`session${secs < 300 ? ' warn' : ''}`}
      id="sessionBox"
      data-testid="session-timer"
    >
      <Icon name="i-clock" style={{ width: 13, height: 13 }} />
      <span id="sessionTimer">
        {minutes}:{seconds} remaining
      </span>
    </div>
  );
}

function signatureTone(value: string): string {
  if (/not started/i.test(value)) {
    return 'm-grey';
  }
  if (/pending|overdue|of \d+ signed/i.test(value)) {
    return 'm-amber';
  }
  if (/signed|complete|effective/i.test(value)) {
    return 'm-green';
  }
  return 'm-grey';
}

export function DocumentationConsole() {
  const queryClient = useQueryClient();

  const [view, setView] = useState<ViewName>('register');
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [selectedDocId, setSelectedDocId] = useState('DOC-QA-042');
  const [editing, setEditing] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const docBodyRef = useRef<HTMLDivElement>(null);

  const [status, setStatus] = useState<StatusMessage | null>(null);
  const [live, setLive] = useState('');
  const say = useCallback((text: string, kind?: 'warn' | 'err' | '') => {
    setStatus({ text, kind: kind ?? '' });
    setLive(text);
  }, []);

  const [contextOpen, setContextOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [guardOpen, setGuardOpen] = useState(false);
  const [wordOpen, setWordOpen] = useState(false);

  const [signState, setSignState] = useState<SignState>({
    open: false,
    docId: '',
    version: '',
    title: '',
    meaning: 'Reviewed',
    error: null,
    submitting: false,
    receipt: null,
  });

  const [selectedTaskId, setSelectedTaskId] = useState('TASK-001');
  const [selectedNodeId, setSelectedNodeId] = useState('gate');
  const [workflowNonce, setWorkflowNonce] = useState(0);

  const [compareTab, setCompareTab] = useState<CompareTab>('text');
  const [selectedChangeId, setSelectedChangeId] = useState<string | null>(null);
  const [swapped, setSwapped] = useState(false);

  const [auditFilters, setAuditFilters] = useState<AuditQuery>({
    range: 'february-2025',
    user: 'all',
    role: 'all',
    action: 'all',
    recordId: '',
    signatureOnly: 'false',
  });

  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [adminSaving, setAdminSaving] = useState(false);

  const metaQuery = useQuery({
    queryKey: ['documentation', 'meta'],
    queryFn: fetchDocumentationMeta,
    staleTime: 5 * 60_000,
  });
  const docsQuery = useQuery({
    queryKey: ['documentation', 'documents'],
    queryFn: () => fetchDocuments({ limit: 200 }),
  });
  const docQuery = useQuery({
    queryKey: ['documentation', 'document', selectedDocId],
    queryFn: () => fetchDocument(selectedDocId),
    enabled: Boolean(selectedDocId),
  });
  const compareQuery = useQuery({
    queryKey: ['documentation', 'compare', selectedDocId],
    queryFn: () => fetchDocumentCompare(selectedDocId),
    enabled: Boolean(selectedDocId) && view === 'compare',
  });
  const tasksQuery = useQuery({
    queryKey: ['documentation', 'tasks'],
    queryFn: fetchTasks,
  });
  const workflowQuery = useQuery({
    queryKey: ['documentation', 'workflow'],
    queryFn: fetchWorkflow,
  });
  const auditQuery = useQuery({
    queryKey: ['documentation', 'audit', auditFilters],
    queryFn: () => fetchAudit(auditFilters),
    placeholderData: (previous) => previous,
  });
  const reportsQuery = useQuery({
    queryKey: ['documentation', 'reports'],
    queryFn: fetchReports,
  });
  const adminQuery = useQuery({
    queryKey: ['documentation', 'admin'],
    queryFn: fetchAdmin,
  });

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['documentation'] });
  }, [queryClient]);

  const meta = metaQuery.data;
  const documents = docsQuery.data?.data ?? [];
  const doc: DocumentDetail | undefined = docQuery.data;
  const tasks = tasksQuery.data?.data ?? [];
  const reports = reportsQuery.data;
  const stats = reports?.stats;

  useEffect(() => {
    if (tasks.length > 0 && !tasks.some((task) => task.taskId === selectedTaskId)) {
      setSelectedTaskId(tasks[0].taskId);
    }
  }, [tasks, selectedTaskId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      if (signState.open && !signState.submitting) {
        setSignState((current) => ({ ...current, open: false }));
      } else if (createOpen) {
        setCreateOpen(false);
      } else if (guardOpen) {
        setGuardOpen(false);
      } else if (wordOpen) {
        setWordOpen(false);
      } else if (contextOpen) {
        setContextOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [signState.open, signState.submitting, createOpen, guardOpen, wordOpen, contextOpen]);

  const showView = useCallback(
    (next: ViewName, options?: { typeFilter?: string | null; message?: string }) => {
      setView(next);
      if (next === 'register') {
        setTypeFilter(options?.typeFilter ?? null);
      }
      setContextOpen(false);
      if (options?.message) {
        setStatus({ text: options.message, kind: '' });
        setLive(options.message);
      }
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    },
    []
  );

  const handleSelectDoc = (id: string) => {
    setSelectedDocId(id);
    setEditing(false);
    setSelectedChangeId(null);
    setLive(`Record ${id} selected.`);
  };

  const handleEdit = () => {
    if (!doc) {
      return;
    }
    if (doc.status === 'Effective') {
      setGuardOpen(true);
      return;
    }
    setEditing(true);
    say(
      'Authoring mode active. Content is bound to the document service; every save writes an audit event.',
      'warn'
    );
  };

  const handleSaveDraft = async () => {
    if (!doc || !docBodyRef.current || savingDraft) {
      return;
    }
    setSavingDraft(true);
    try {
      const content = docBodyRef.current.innerHTML;
      const updated = await saveDocumentContent(doc.id, content);
      setEditing(false);
      invalidate();
      say(
        `Draft v${updated.version} saved to the document service. Change IDs CHG-032 to CHG-035 recorded.`,
        'warn'
      );
    } catch (error) {
      say(errorMessage(error), 'err');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleCreateSubmit = async (payload: CreateDocumentPayload) => {
    setCreateSubmitting(true);
    setCreateError(null);
    try {
      const created = await createDocument(payload);
      invalidate();
      setCreateOpen(false);
      setSelectedDocId(created.documentId);
      setEditing(false);
      setView('register');
      say(`Draft record ${created.documentId} created. Audit event recorded.`);
    } catch (error) {
      setCreateError(errorMessage(error));
    } finally {
      setCreateSubmitting(false);
    }
  };

  const openSign = (meaning: SignMeaning, task?: ReviewTask) => {
    if (task) {
      setSignState({
        open: true,
        docId: task.documentId,
        version: task.version,
        title: task.title,
        meaning,
        taskId: task.taskId,
        error: null,
        submitting: false,
        receipt: null,
      });
      return;
    }
    if (!doc) {
      return;
    }
    setSignState({
      open: true,
      docId: doc.documentId,
      version: doc.version,
      title: doc.title,
      meaning,
      error: null,
      submitting: false,
      receipt: null,
    });
  };

  const handleSignSubmit = async (payload: {
    meaning: SignMeaning;
    comment: string;
    password: string;
    code: string;
  }) => {
    setSignState((current) => ({
      ...current,
      submitting: true,
      error: null,
    }));
    try {
      const result = await signDocument(signState.docId, {
        meaning: payload.meaning,
        comment: payload.comment,
        password: payload.password,
        code: payload.code,
        taskId: signState.taskId,
      });
      setSignState((current) => ({
        ...current,
        submitting: false,
        receipt: result,
      }));
      invalidate();
      say(`Electronic signature recorded: ${result.signature.line}`);
    } catch (error) {
      invalidate();
      setSignState((current) => ({
        ...current,
        submitting: false,
        error: errorMessage(error),
      }));
      setLive('Identity verification failed. Signature was not recorded.');
    }
  };

  const handleSendForReview = async () => {
    if (!doc) {
      return;
    }
    try {
      await sendDocumentForReview(doc.id, {});
      invalidate();
      showView('workflow');
      setWorkflowNonce((value) => value + 1);
      window.setTimeout(
        () =>
          say(
            'Review request sent. 3 parallel reviewers assigned; all must sign before QA review is released.'
          ),
        950
      );
      setLive(
        'Workflow route drawn: draft, parallel review gate, QA review, regulatory review, final approval, effective.'
      );
    } catch (error) {
      say(errorMessage(error), 'err');
    }
  };

  const handleApplyNode = async (nodeId: string, config: Partial<WorkflowNodeConfig>) => {
    try {
      await updateWorkflowNode(nodeId, config);
      invalidate();
      say(`Route node ${nodeId} configuration applied.`);
    } catch (error) {
      say(errorMessage(error), 'err');
    }
  };

  const handleExportRegister = (rows: typeof documents) => {
    const csv = toCsv([
      [
        'Document ID',
        'Title',
        'Type',
        'Version',
        'Owner',
        'Status',
        'Effective date',
        'Last modified',
      ],
      ...rows.map((row) => [
        row.id,
        row.title,
        row.type,
        `v${row.version}`,
        row.owner,
        row.status,
        row.effectiveDate,
        row.lastModified,
      ]),
    ]);
    downloadText('controlled-document-register.csv', csv, 'text/csv');
    say(`Register exported — ${rows.length} records.`);
  };

  const handleCompareExport = () => {
    if (!compareQuery.data || !doc) {
      return;
    }
    const report = {
      generatedAt: new Date().toISOString(),
      documentId: doc.documentId,
      title: doc.title,
      left: compareQuery.data.left,
      right: compareQuery.data.right,
      summary: compareQuery.data.summary,
      ledger: compareQuery.data.ledger,
    };
    downloadText(
      `${doc.documentId}-comparison-report.json`,
      JSON.stringify(report, null, 2),
      'application/json'
    );
    say(`Comparison report for ${doc.documentId} exported.`);
  };

  const handleAuditExport = () => {
    const events = auditQuery.data?.data ?? [];
    const csv = toCsv([
      ['Timestamp', 'User', 'Role', 'Record', 'Action', 'Detail', 'Reason', 'Event ID', 'Signed'],
      ...events.map((event) => [
        event.ts,
        event.user,
        event.role,
        event.record,
        event.action,
        event.detail.replace(/<[^>]*>/g, ''),
        event.reason,
        event.id,
        event.signature ? 'Yes' : 'No',
      ]),
    ]);
    downloadText('audit-trail-export.csv', csv, 'text/csv');
    say(`Audit report exported — ${events.length} events.`);
  };

  const handleGenerateOutput = async (outputId: string) => {
    if (generatingId) {
      return;
    }
    setGeneratingId(outputId);
    try {
      const result = await generateReportOutput(outputId);
      invalidate();
      say(
        `Controlled output "${result.output.title}" rendered as PDF/A by ${result.output.generatedBy}. Audit event ${result.event.id} recorded.`
      );
    } catch (error) {
      say(errorMessage(error), 'err');
    } finally {
      setGeneratingId(null);
    }
  };

  const handleExportPdf = async () => {
    await handleGenerateOutput('register-export');
  };

  const handleSavePermissions = async (matrix: RoleMatrixRow[]) => {
    setAdminSaving(true);
    try {
      await updatePermissions(matrix);
      invalidate();
      say('Permission set saved. Audit event recorded.');
    } catch (error) {
      say(errorMessage(error), 'err');
    } finally {
      setAdminSaving(false);
    }
  };

  const openCompare = (task?: ReviewTask) => {
    if (task && task.documentId !== selectedDocId) {
      setSelectedDocId(task.documentId);
    }
    setView('compare');
    setContextOpen(false);
  };

  const navItems: Array<{
    id: string;
    label: string;
    view: ViewName;
    icon: string;
    typeFilter?: string;
    count?: string;
    alert?: boolean;
  }> = [
    {
      id: 'register',
      label: 'Document Register',
      view: 'register',
      icon: 'i-doc',
      count: String(stats?.controlledRecords ?? documents.length),
    },
    {
      id: 'queue',
      label: 'My Review Queue',
      view: 'queue',
      icon: 'i-queue',
      count: String(stats?.openReviews ?? tasksQuery.data?.meta.open ?? 0),
      alert: true,
    },
    {
      id: 'workflow',
      label: 'Workflow Studio',
      view: 'workflow',
      icon: 'i-workflow',
    },
    {
      id: 'compare',
      label: 'Document Compare',
      view: 'compare',
      icon: 'i-compare',
    },
    {
      id: 'batch-records',
      label: 'Batch Records',
      view: 'register',
      icon: 'i-batch',
      typeFilter: 'Batch record',
      count: String(documents.filter((row) => row.type === 'Batch record').length),
    },
    {
      id: 'training-binders',
      label: 'Training Binders',
      view: 'register',
      icon: 'i-training',
      typeFilter: 'Training',
      count: String(documents.filter((row) => row.type === 'Training').length),
    },
    {
      id: 'audit',
      label: 'Audit Trail',
      view: 'audit',
      icon: 'i-audit',
    },
    {
      id: 'reports',
      label: 'Reports',
      view: 'reports',
      icon: 'i-reports',
    },
    {
      id: 'admin',
      label: 'Administration',
      view: 'admin',
      icon: 'i-admin',
    },
  ];

  const activeNavId =
    view === 'register' && typeFilter === 'Batch record'
      ? 'batch-records'
      : view === 'register' && typeFilter === 'Training'
        ? 'training-binders'
        : view;

  const user = meta?.user;

  return (
    <div className="vd-root" data-testid="documentation-console">
      <IconSprite />

      <header className="topbar">
        <span className="wordmark">VALIDATED</span>
        <span className="vr" aria-hidden="true" />
        <span className="facility">
          {meta?.facility ?? 'Northbridge Pharmaceutical / Building 04'}
        </span>
        <span className="vr" aria-hidden="true" />
        <span className="sysstate">
          <span className="dot" aria-hidden="true" />
          System state: {meta?.systemState ?? 'nominal'}
        </span>
        <span className="env">{meta?.envLabel ?? 'Demo / Validation state'}</span>
        <div className="topbar-right">
          <button
            className="iconbtn"
            data-tip="Search records"
            aria-label="Search records"
            onClick={() => {
              showView('register');
              say('Use the register search to find records by ID, title or owner.');
            }}
            type="button"
            data-testid="topbar-search"
          >
            <Icon name="i-search" />
          </button>
          <button
            className="iconbtn"
            data-tip="Notifications"
            aria-label="Notifications"
            onClick={() =>
              say(
                `${stats?.openReviews ?? 0} open review tasks, ${stats?.overdue ?? 0} overdue.`,
                stats?.overdue ? 'warn' : ''
              )
            }
            type="button"
            data-testid="topbar-notifications"
          >
            <Icon name="i-bell" />
          </button>
          <button
            className="iconbtn"
            data-tip="Help and compliance guide"
            aria-label="Help and compliance guide"
            onClick={() => setWordOpen(true)}
            type="button"
            data-testid="topbar-help"
          >
            <Icon name="i-help" />
          </button>
          <span className="vr" aria-hidden="true" />
          <div className="identity">
            <Icon name="i-user" />
            <div className="who">
              {user?.name ?? 'Maya Chen'}
              <span>
                {user?.role ?? 'QA Administrator'} / {user?.userId ?? 'USR-1042'}
              </span>
            </div>
          </div>
          <SessionTimer initialSeconds={meta?.sessionSeconds ?? 702} />
          <button
            className="iconbtn"
            data-tip="Inspector"
            aria-label="Open inspector"
            id="ctxToggle"
            onClick={() => setContextOpen((current) => !current)}
            type="button"
            data-testid="context-toggle"
          >
            <Icon name="i-admin" />
          </button>
        </div>
      </header>

      <div className="shell">
        <nav className="rail" aria-label="Primary">
          <div className="rail-head">
            <div className="lbl">Controlled environment</div>
            <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 5 }}>
              {meta?.site ?? 'Site NB-04 / GMP'}
            </div>
          </div>
          {navItems.map((item) => (
            <button
              key={item.id}
              className="navitem"
              data-view={item.view}
              aria-current={activeNavId === item.id ? 'page' : undefined}
              data-count-alert={item.alert ? '1' : undefined}
              onClick={() => {
                if (item.view === 'register' && item.typeFilter) {
                  showView('register', {
                    typeFilter: item.typeFilter,
                    message: `Register filtered to ${item.typeFilter} records.`,
                  });
                } else if (item.view === 'register') {
                  showView('register');
                } else {
                  showView(item.view);
                }
              }}
              type="button"
              data-testid={`nav-${item.id}`}
            >
              <Icon name={item.icon} />
              {item.label}
              {item.count ? <span className="cnt">{item.count}</span> : null}
            </button>
          ))}
          <div className="rail-foot">
            <p>
              Validation build {meta?.validationBuild ?? '4.2.1'}
              <br />
              {meta?.iqOqPq ?? 'IQ/OQ/PQ executed'}
              <br />
              {meta?.part11 ?? '21 CFR Part 11 controls enabled'}
              <br />
              Retention: {meta?.retention ?? '10 years'}
            </p>
          </div>
        </nav>

        <main className="workspace" id="workspace">
          <StatusStrip message={status} onClose={() => setStatus(null)} />

          {view === 'register' ? (
            <RegisterView
              documents={documents}
              stats={stats}
              typeFilter={typeFilter}
              doc={doc}
              selectedDocId={selectedDocId}
              onSelectDoc={handleSelectDoc}
              editing={editing}
              onEdit={handleEdit}
              onCancelEdit={() => setEditing(false)}
              onSaveDraft={handleSaveDraft}
              docBodyRef={docBodyRef}
              onSay={say}
              onOpenCreate={() => {
                setCreateError(null);
                setCreateOpen(true);
              }}
              onOpenSign={(meaning) => openSign(meaning)}
              onViewChange={(next) => showView(next)}
              onExportRegister={handleExportRegister}
            />
          ) : null}

          {view === 'queue' ? (
            <QueueView
              tasks={tasks}
              openCount={stats?.openReviews ?? tasksQuery.data?.meta.open ?? 0}
              selectedTaskId={selectedTaskId}
              onSelectTask={setSelectedTaskId}
              onSign={(meaning, task) => openSign(meaning, task)}
              onCompare={openCompare}
              onSay={say}
            />
          ) : null}

          {view === 'workflow' ? (
            workflowQuery.data ? (
              <WorkflowView
                workflow={workflowQuery.data}
                selectedNodeId={selectedNodeId}
                onSelectNode={setSelectedNodeId}
                onApplyNode={handleApplyNode}
                animationNonce={workflowNonce}
                onSendForReview={handleSendForReview}
                onSay={say}
              />
            ) : (
              <p className="reason" style={{ marginTop: 24 }}>
                Loading workflow studio…
              </p>
            )
          ) : null}

          {view === 'compare' ? (
            <CompareView
              compare={compareQuery.data}
              doc={doc}
              activeTab={compareTab}
              onTabChange={(tab) => {
                setCompareTab(tab);
                setLive(`Comparison view: ${tab}.`);
              }}
              selectedChangeId={selectedChangeId}
              onSelectChange={(id) => {
                setSelectedChangeId(id);
                setLive(`Change ${id} highlighted in both panes.`);
              }}
              swapped={swapped}
              onSwap={() => {
                setSwapped((current) => !current);
                setLive('Comparison panes swapped.');
              }}
              onExport={handleCompareExport}
              onApprove={() => {
                say(
                  `Comparison for ${selectedDocId} acknowledged and recorded with the review notes.`
                );
              }}
            />
          ) : null}

          {view === 'audit' ? (
            <AuditView
              events={auditQuery.data?.data ?? []}
              filters={auditFilters}
              onFiltersChange={setAuditFilters}
              stats={stats}
              onExport={handleAuditExport}
              loading={auditQuery.isLoading}
            />
          ) : null}

          {view === 'reports' ? (
            <ReportsView
              reports={reports}
              generatingId={generatingId}
              onGenerateOutput={handleGenerateOutput}
              onPrint={() => window.print()}
              onExportPdf={handleExportPdf}
            />
          ) : null}

          {view === 'admin' ? (
            <AdminView
              admin={adminQuery.data}
              saving={adminSaving}
              onSave={handleSavePermissions}
              onOpenWord={() => setWordOpen(true)}
            />
          ) : null}
        </main>

        <aside
          className={`context${contextOpen ? ' open' : ''}`}
          id="contextRail"
          aria-label="Document inspector"
        >
          <button
            className="iconbtn ctx-close"
            id="ctxClose"
            aria-label="Close inspector"
            onClick={() => setContextOpen(false)}
            type="button"
          >
            <Icon name="i-x" />
          </button>

          <div className="panel">
            <h3>Lifecycle state</h3>
            <div className="plate-state">
              <div className="lbl">Current state</div>
              <div className="big" id="ctxState">
                {doc?.status ?? '—'}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <svg className="seal" viewBox="0 0 40 40" aria-hidden="true">
                  <circle cx="20" cy="20" r="17" fill="none" stroke="#D5A33B" strokeWidth="1.4" />
                  <path d="M20 10v20M10 20h20" stroke="#D5A33B" strokeWidth="1.2" />
                  <circle cx="20" cy="20" r="9" fill="none" stroke="#D5A33B" strokeWidth="1.2" />
                </svg>
                <div
                  className="mono"
                  style={{ fontSize: 11, color: 'var(--ink-muted)', lineHeight: 1.6 }}
                >
                  {doc?.signatureStatus?.narrative ?? '—'}
                  <br />
                  {doc?.signatureStatus?.detail ?? '—'}
                </div>
              </div>
            </div>
            <dl className="kv">
              <dt>Effective date</dt>
              <dd id="ctxEff">{doc?.effectiveDate ?? '—'}</dd>
            </dl>
            <dl className="kv">
              <dt>Review due</dt>
              <dd>{doc?.documentId === 'DOC-QA-042' ? '15 Feb 2025' : '—'}</dd>
            </dl>
            <dl className="kv">
              <dt>Owner</dt>
              <dd id="ctxOwner">{doc?.owner ?? '—'}</dd>
            </dl>
            <dl className="kv">
              <dt>Version</dt>
              <dd id="ctxVer">v{doc?.version ?? '—'}</dd>
            </dl>
            <dl className="kv">
              <dt>Change control</dt>
              <dd>{doc?.changeControl || '—'}</dd>
            </dl>
          </div>

          <div className="panel">
            <h3>Actions</h3>
            <div className="action-bar-sticky">
              <button
                className="btn btn-primary btn-block"
                id="editContent"
                onClick={handleEdit}
                type="button"
                data-testid="context-edit"
              >
                <Icon name="i-edit" />
                Edit content
              </button>
              <div style={{ height: 8 }} />
              <button
                className="btn btn-block"
                onClick={() => showView('compare')}
                type="button"
                data-testid="context-compare"
              >
                <Icon name="i-compare" />
                Compare versions
              </button>
              <div style={{ height: 8 }} />
              <button
                className="btn btn-block"
                id="sendForReview2"
                onClick={handleSendForReview}
                type="button"
                data-testid="context-send-review"
              >
                <Icon name="i-arrow" />
                Send for review
              </button>
              <div style={{ height: 8 }} />
              <button
                className="btn btn-block"
                onClick={() => openSign('Reviewed')}
                type="button"
                data-testid="context-sign"
              >
                <Icon name="i-stamp" />
                Sign review task
              </button>
              <div style={{ height: 8 }} />
              <button
                className="btn btn-block"
                onClick={() => handleGenerateOutput('register-export')}
                type="button"
                data-testid="context-download-pdf"
              >
                <Icon name="i-download" />
                Download PDF
              </button>
              <div style={{ height: 8 }} />
              <button
                className="btn btn-block"
                onClick={() => window.print()}
                type="button"
                data-testid="context-print"
              >
                <Icon name="i-print" />
                Print controlled copy
              </button>
              <div style={{ height: 8 }} />
              <button
                className="btn btn-block"
                onClick={() => setWordOpen(true)}
                type="button"
                data-testid="context-word"
              >
                <Icon name="i-word" />
                Open in Word
              </button>
              <div style={{ height: 8 }} />
              <button
                className="btn btn-block"
                aria-disabled="true"
                disabled
                type="button"
                data-testid="context-archive"
              >
                <Icon name="i-lock" />
                Archive record
              </button>
              <div className="reason warn">
                Archive unavailable — record is {doc?.status ?? '—'} and carries an open signature
                request.
              </div>
            </div>
          </div>

          <div className="panel">
            <h3>Signature status</h3>
            <dl className="kv">
              <dt>Authored</dt>
              <dd className={signatureTone(doc?.signatureStatus?.authored ?? '')}>
                {doc?.signatureStatus?.authored ?? 'Not started'}
              </dd>
            </dl>
            <dl className="kv">
              <dt>SME review</dt>
              <dd className={signatureTone(doc?.signatureStatus?.smeReview ?? '')}>
                {doc?.signatureStatus?.smeReview ?? 'Not started'}
              </dd>
            </dl>
            <dl className="kv">
              <dt>QA review</dt>
              <dd className={signatureTone(doc?.signatureStatus?.qaReview ?? '')}>
                {doc?.signatureStatus?.qaReview ?? 'Not started'}
              </dd>
            </dl>
            <dl className="kv">
              <dt>Final approval</dt>
              <dd className={signatureTone(doc?.signatureStatus?.finalApproval ?? '')}>
                {doc?.signatureStatus?.finalApproval ?? 'Not started'}
              </dd>
            </dl>
            <div className="reason">
              Signature manifests are retained with each event and bound to the immutable version
              hash of the reviewed content.
            </div>
          </div>

          <div className="panel">
            <h3>Facility status — Building 04</h3>
            <svg
              className="facility-svg"
              viewBox="0 0 240 120"
              role="img"
              aria-label="Line drawing of Building 04 with one amber status light on suite TC-04"
            >
              <rect className="wall" x="8" y="12" width="224" height="96" />
              <path className="thin" d="M8 44h224M8 76h224M84 12v32M156 44v32M84 76v32M180 12v32" />
              <rect className="thin" x="16" y="20" width="60" height="18" />
              <rect className="thin" x="92" y="20" width="80" height="18" />
              <rect className="thin" x="188" y="20" width="36" height="18" />
              <rect className="thin" x="16" y="52" width="60" height="18" />
              <rect className="thin" x="164" y="52" width="60" height="18" />
              <rect className="thin" x="16" y="84" width="60" height="18" />
              <rect className="thin" x="92" y="84" width="132" height="18" />
              <circle className="light" cx="132" cy="61" r="4" />
              <text x="16" y="33">
                WAREHOUSE
              </text>
              <text x="92" y="33">
                PACKAGING
              </text>
              <text x="188" y="33">
                QC LAB
              </text>
              <text x="16" y="65">
                UTILITY
              </text>
              <text x="164" y="65">
                SUITE TC-04
              </text>
              <text x="16" y="97">
                DISPENSING
              </text>
              <text x="92" y="97">
                TABLET COMPRESSION / GRANULATION
              </text>
            </svg>
            <dl className="kv">
              <dt>HVAC AHU-03</dt>
              <dd className="m-green">Qualified</dd>
            </dl>
            <dl className="kv">
              <dt>TC-04 campaign</dt>
              <dd>Cleaning validation</dd>
            </dl>
            <dl className="kv">
              <dt>Last sync</dt>
              <dd>{stats?.lastRegisterSync ?? '14:32 UTC'}</dd>
            </dl>
          </div>
        </aside>
      </div>

      <SignModal
        open={signState.open}
        documentId={signState.docId}
        version={signState.version}
        title={signState.title}
        meta={meta}
        initialMeaning={signState.meaning}
        error={signState.error}
        submitting={signState.submitting}
        receipt={signState.receipt}
        onClose={() => setSignState((current) => ({ ...current, open: false, receipt: null }))}
        onSubmit={handleSignSubmit}
        onViewAudit={() => {
          setAuditFilters({
            range: 'last-24-hours',
            user: 'all',
            role: 'all',
            action: 'all',
            recordId: '',
            signatureOnly: 'false',
          });
          showView('audit');
        }}
      />
      <CreateModal
        open={createOpen}
        submitting={createSubmitting}
        error={createError}
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreateSubmit}
      />
      <GuardModal
        open={guardOpen}
        documentId={doc?.documentId ?? ''}
        version={doc?.version ?? ''}
        changeControl={doc?.changeControl ?? ''}
        onClose={() => setGuardOpen(false)}
        onCreateChangeRequest={() => {
          setGuardOpen(false);
          say(
            `Change request opened against ${
              doc?.changeControl || 'change control'
            }. A new draft version will be routed for review.`
          );
        }}
      />
      <WordDrawer open={wordOpen} onClose={() => setWordOpen(false)} />

      <div className="sr" id="live" role="status" aria-live="polite">
        {live}
      </div>
    </div>
  );
}
