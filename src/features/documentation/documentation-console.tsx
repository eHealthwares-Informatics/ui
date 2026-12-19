import {
  Box,
  Button,
  Drawer,
  Group,
  List,
  Paper,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  Title,
} from '@mantine/core';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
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
import {
  consumeCompareIntent,
  consumeReportsTab,
  consumeReviewsTab,
  getLastSelectedDocId,
  requestDocumentCompare,
  requestReportsTab,
  requestReviewsTab,
  setLastSelectedDocId,
} from './intent';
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

export type DocumentationSection = 'documents' | 'reviews' | 'reports' | 'configuration';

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

function signatureTone(value: string): string {
  if (/not started/i.test(value)) {
    return 'dimmed';
  }
  if (/pending|overdue|of \d+ signed/i.test(value)) {
    return 'yellow.7';
  }
  if (/signed|complete|effective/i.test(value)) {
    return 'green.7';
  }
  return 'dimmed';
}

export function DocumentationConsole({ section }: { section: DocumentationSection }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [selectedDocId, setSelectedDocId] = useState(getLastSelectedDocId());
  const [documentsMode, setDocumentsMode] = useState<'register' | 'compare'>('register');
  const [reviewsTab, setReviewsTab] = useState<'queue' | 'workflow'>('queue');
  const [reportsTab, setReportsTab] = useState<'reports' | 'audit'>('reports');
  const [editing, setEditing] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const docBodyRef = useRef<HTMLDivElement>(null);

  const [status, setStatus] = useState<StatusMessage | null>(null);
  const [live, setLive] = useState('');
  const say = useCallback((text: string, kind?: 'warn' | 'err' | '') => {
    setStatus({ text, kind: kind ?? '' });
    setLive(text);
  }, []);

  const [inspectorOpen, setInspectorOpen] = useState(false);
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
    enabled: Boolean(selectedDocId) && section === 'documents' && documentsMode === 'compare',
  });
  const tasksQuery = useQuery({
    queryKey: ['documentation', 'tasks'],
    queryFn: fetchTasks,
    enabled: section === 'reviews',
  });
  const workflowQuery = useQuery({
    queryKey: ['documentation', 'workflow'],
    queryFn: fetchWorkflow,
    enabled: section === 'reviews',
  });
  const auditQuery = useQuery({
    queryKey: ['documentation', 'audit', auditFilters],
    queryFn: () => fetchAudit(auditFilters),
    enabled: section === 'reports',
    placeholderData: (previous) => previous,
  });
  const reportsQuery = useQuery({
    queryKey: ['documentation', 'reports'],
    queryFn: fetchReports,
    enabled: section === 'reports' || section === 'documents' || section === 'reviews',
  });
  const adminQuery = useQuery({
    queryKey: ['documentation', 'admin'],
    queryFn: fetchAdmin,
    enabled: section === 'configuration',
  });

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['documentation'] });
  }, [queryClient]);

  useEffect(() => {
    const compareIntent = consumeCompareIntent();
    if (section === 'documents' && compareIntent) {
      setSelectedDocId(compareIntent);
      setLastSelectedDocId(compareIntent);
      setDocumentsMode('compare');
    }
    if (section === 'reviews') {
      const tab = consumeReviewsTab();
      if (tab) {
        setReviewsTab(tab);
      }
    }
    if (section === 'reports') {
      const tab = consumeReportsTab();
      if (tab) {
        setReportsTab(tab);
      }
    }
  }, [section]);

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
      } else if (inspectorOpen) {
        setInspectorOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [signState.open, signState.submitting, createOpen, guardOpen, wordOpen, inspectorOpen]);

  const selectDocument = (id: string) => {
    setSelectedDocId(id);
    setLastSelectedDocId(id);
    setEditing(false);
    setSelectedChangeId(null);
    setLive(`Record ${id} selected.`);
  };

  const handleSelectDoc = (id: string) => selectDocument(id);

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
      selectDocument(created.documentId);
      setDocumentsMode('register');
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
      setWorkflowNonce((value) => value + 1);
      if (section === 'reviews') {
        setReviewsTab('workflow');
      } else {
        requestReviewsTab('workflow');
        navigate({ to: '/documentation/reviews' });
      }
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
    const targetId = task?.documentId ?? selectedDocId;
    if (section === 'documents') {
      if (task) {
        selectDocument(task.documentId);
      }
      setDocumentsMode('compare');
      return;
    }
    requestDocumentCompare(targetId);
    navigate({ to: '/documentation' });
  };

  const viewAuditEvent = () => {
    setAuditFilters({
      range: 'last-24-hours',
      user: 'all',
      role: 'all',
      action: 'all',
      recordId: '',
      signatureOnly: 'false',
    });
    if (section === 'reports') {
      setReportsTab('audit');
    } else {
      requestReportsTab('audit');
      navigate({ to: '/documentation/reports' });
    }
  };

  const signatureRows = [
    ['Authored', doc?.signatureStatus?.authored ?? 'Not started'],
    ['SME review', doc?.signatureStatus?.smeReview ?? 'Not started'],
    ['QA review', doc?.signatureStatus?.qaReview ?? 'Not started'],
    ['Final approval', doc?.signatureStatus?.finalApproval ?? 'Not started'],
  ];

  return (
    <Stack gap="md" data-testid="documentation-console">
      <IconSprite />
      <StatusStrip message={status} onClose={() => setStatus(null)} />

      {section === 'documents' && documentsMode === 'register' ? (
        <RegisterView
          documents={documents}
          stats={stats}
          typeFilter={null}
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
          onViewChange={() => setDocumentsMode('compare')}
          onExportRegister={handleExportRegister}
          onSendForReview={handleSendForReview}
          onOpenInspector={() => setInspectorOpen(true)}
        />
      ) : null}

      {section === 'documents' && documentsMode === 'compare' ? (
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
            say(`Comparison for ${selectedDocId} acknowledged and recorded with the review notes.`);
          }}
          onBack={() => setDocumentsMode('register')}
        />
      ) : null}

      {section === 'reviews' ? (
        <Tabs
          value={reviewsTab}
          onChange={(value) => setReviewsTab((value ?? 'queue') as 'queue' | 'workflow')}
        >
          <Tabs.List mb="md">
            <Tabs.Tab value="queue" data-testid="reviews-tab-queue">
              Review queue
            </Tabs.Tab>
            <Tabs.Tab value="workflow" data-testid="reviews-tab-workflow">
              Workflow studio
            </Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="queue">
            <QueueView
              tasks={tasks}
              openCount={stats?.openReviews ?? tasksQuery.data?.meta.open ?? 0}
              selectedTaskId={selectedTaskId}
              onSelectTask={setSelectedTaskId}
              onSign={(meaning, task) => openSign(meaning, task)}
              onCompare={openCompare}
              onSay={say}
            />
          </Tabs.Panel>
          <Tabs.Panel value="workflow">
            {workflowQuery.data ? (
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
              <Paper withBorder radius="md" p="lg">
                <Text size="sm" c="dimmed">
                  Loading workflow studio…
                </Text>
              </Paper>
            )}
          </Tabs.Panel>
        </Tabs>
      ) : null}

      {section === 'reports' ? (
        <Tabs
          value={reportsTab}
          onChange={(value) => setReportsTab((value ?? 'reports') as 'reports' | 'audit')}
        >
          <Tabs.List mb="md">
            <Tabs.Tab value="reports" data-testid="reports-tab-reports">
              Reports
            </Tabs.Tab>
            <Tabs.Tab value="audit" data-testid="reports-tab-audit">
              Audit trail
            </Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="reports">
            <ReportsView
              reports={reports}
              generatingId={generatingId}
              onGenerateOutput={handleGenerateOutput}
              onPrint={() => window.print()}
              onExportPdf={handleExportPdf}
            />
          </Tabs.Panel>
          <Tabs.Panel value="audit">
            <AuditView
              events={auditQuery.data?.data ?? []}
              filters={auditFilters}
              onFiltersChange={setAuditFilters}
              stats={stats}
              onExport={handleAuditExport}
              loading={auditQuery.isLoading}
            />
          </Tabs.Panel>
        </Tabs>
      ) : null}

      {section === 'configuration' ? (
        <AdminView
          admin={adminQuery.data}
          saving={adminSaving}
          onSave={handleSavePermissions}
          onOpenWord={() => setWordOpen(true)}
        />
      ) : null}

      <Drawer
        opened={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        position="right"
        size={360}
        title={
          <Group gap="xs">
            <Icon name="i-admin" />
            <Title order={4}>Document inspector</Title>
          </Group>
        }
      >
        <Stack gap="md">
          <Paper withBorder radius="md" p="md">
            <Text size="xs" fw={700} c="dimmed" tt="uppercase">
              Lifecycle state
            </Text>
            <Title order={4} mt={4}>
              {doc?.status ?? '—'}
            </Title>
            <Text size="xs" c="dimmed" ff="monospace" mt={4}>
              {doc?.signatureStatus?.narrative ?? '—'}
              <br />
              {doc?.signatureStatus?.detail ?? '—'}
            </Text>
            <List size="xs" mt="sm" spacing={4}>
              <List.Item>Effective date: {doc?.effectiveDate ?? '—'}</List.Item>
              <List.Item>Owner: {doc?.owner ?? '—'}</List.Item>
              <List.Item>Version: v{doc?.version ?? '—'}</List.Item>
              <List.Item>Change control: {doc?.changeControl || '—'}</List.Item>
            </List>
          </Paper>

          <Paper withBorder radius="md" p="md">
            <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs">
              Actions
            </Text>
            <Stack gap="xs">
              <Button
                onClick={handleEdit}
                leftSection={<Icon name="i-edit" />}
                data-testid="context-edit"
              >
                Edit content
              </Button>
              <Button
                variant="default"
                leftSection={<Icon name="i-compare" />}
                onClick={() => {
                  setInspectorOpen(false);
                  setDocumentsMode('compare');
                  if (section !== 'documents') {
                    requestDocumentCompare(selectedDocId);
                    navigate({ to: '/documentation' });
                  }
                }}
                data-testid="context-compare"
              >
                Compare versions
              </Button>
              <Button
                variant="default"
                leftSection={<Icon name="i-arrow" />}
                onClick={() => {
                  setInspectorOpen(false);
                  void handleSendForReview();
                }}
                data-testid="context-send-review"
              >
                Send for review
              </Button>
              <Button
                variant="default"
                leftSection={<Icon name="i-stamp" />}
                onClick={() => {
                  setInspectorOpen(false);
                  openSign('Reviewed');
                }}
                data-testid="context-sign"
              >
                Sign review task
              </Button>
              <Button
                variant="default"
                leftSection={<Icon name="i-download" />}
                onClick={() => void handleGenerateOutput('register-export')}
                data-testid="context-download-pdf"
              >
                Download PDF
              </Button>
              <Button
                variant="default"
                leftSection={<Icon name="i-print" />}
                onClick={() => window.print()}
                data-testid="context-print"
              >
                Print controlled copy
              </Button>
              <Button
                variant="default"
                leftSection={<Icon name="i-word" />}
                onClick={() => {
                  setInspectorOpen(false);
                  setWordOpen(true);
                }}
                data-testid="context-word"
              >
                Open in Word
              </Button>
              <Button
                variant="default"
                disabled
                leftSection={<Icon name="i-lock" />}
                data-testid="context-archive"
              >
                Archive record
              </Button>
              <Text size="xs" c="red.6">
                Archive unavailable — record is {doc?.status ?? '—'} and carries an open signature
                request.
              </Text>
            </Stack>
          </Paper>

          <Paper withBorder radius="md" p="md">
            <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs">
              Signature status
            </Text>
            <Stack gap={4}>
              {signatureRows.map(([label, value]) => (
                <Group key={label} justify="space-between" gap="sm">
                  <Text size="xs" c="dimmed">
                    {label}
                  </Text>
                  <Text size="xs" fw={600} c={signatureTone(value)} ta="right">
                    {value}
                  </Text>
                </Group>
              ))}
            </Stack>
          </Paper>

          <Paper withBorder radius="md" p="md">
            <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs">
              Facility status — Building 04
            </Text>
            <SimpleGrid cols={1} spacing={4}>
              <Group justify="space-between">
                <Text size="xs" c="dimmed">
                  HVAC AHU-03
                </Text>
                <Text size="xs" fw={600} c="green.7">
                  Qualified
                </Text>
              </Group>
              <Group justify="space-between">
                <Text size="xs" c="dimmed">
                  TC-04 campaign
                </Text>
                <Text size="xs" fw={600}>
                  Cleaning validation
                </Text>
              </Group>
              <Group justify="space-between">
                <Text size="xs" c="dimmed">
                  Last sync
                </Text>
                <Text size="xs" fw={600}>
                  {stats?.lastRegisterSync ?? '14:32 UTC'}
                </Text>
              </Group>
            </SimpleGrid>
          </Paper>
        </Stack>
      </Drawer>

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
          setSignState((current) => ({ ...current, open: false, receipt: null }));
          viewAuditEvent();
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

      <Box
        aria-live="polite"
        role="status"
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          overflow: 'hidden',
          clipPath: 'inset(50%)',
        }}
      >
        {live}
      </Box>
    </Stack>
  );
}
