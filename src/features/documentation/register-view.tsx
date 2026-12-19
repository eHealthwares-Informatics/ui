import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Checkbox,
  Group,
  Paper,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Stepper,
  Table,
  Text,
  TextInput,
  ThemeIcon,
  Title,
  Tooltip,
} from '@mantine/core';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Icon } from './icons';
import { StatusBadge, sanitizeHtml } from './shared';
import type { Approval, DocumentDetail, DocumentSummary, ReportsData, SignMeaning } from './types';
import styles from './documentation.module.css';

const STATUS_FILTERS = [
  'all',
  'Draft',
  'In review',
  'Approved',
  'Effective',
  'Superseded',
  'Overdue',
];

type RegisterViewProps = {
  documents: DocumentSummary[];
  stats: ReportsData['stats'] | undefined;
  typeFilter: string | null;
  doc: DocumentDetail | undefined;
  selectedDocId: string;
  onSelectDoc: (id: string) => void;
  editing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSaveDraft: () => void;
  docBodyRef: RefObject<HTMLDivElement | null>;
  onSay: (text: string, kind?: 'warn' | 'err' | '') => void;
  onOpenCreate: () => void;
  onOpenSign: (meaning: SignMeaning) => void;
  onViewChange: (view: 'compare') => void;
  onExportRegister: (rows: DocumentSummary[]) => void;
  onSendForReview?: () => void;
  onOpenInspector?: () => void;
};

function ApprovalBadge({ approval }: { approval: Approval }) {
  if (approval.status === 'reviewed') {
    return (
      <Badge
        color="green"
        variant="light"
        leftSection={<Icon name="i-check" style={{ width: 11, height: 11 }} />}
      >
        Reviewed
      </Badge>
    );
  }
  if (approval.status === 'rejected') {
    return (
      <Badge
        color="red"
        variant="light"
        leftSection={<Icon name="i-x" style={{ width: 11, height: 11 }} />}
      >
        Rejected
      </Badge>
    );
  }
  return (
    <Badge
      color="yellow"
      variant="light"
      leftSection={<Icon name="i-clock" style={{ width: 11, height: 11 }} />}
    >
      Review pending
    </Badge>
  );
}

function routeStep(doc: DocumentDetail): number {
  switch (doc.status) {
    case 'Draft':
      return 0;
    case 'In review':
    case 'Overdue':
      return 1;
    case 'Approved':
      return 2;
    case 'Effective':
      return 4;
    default:
      return 1;
  }
}

export function RegisterView({
  documents,
  stats,
  typeFilter,
  doc,
  selectedDocId,
  onSelectDoc,
  editing,
  onEdit,
  onCancelEdit,
  onSaveDraft,
  docBodyRef,
  onSay,
  onOpenCreate,
  onOpenSign,
  onViewChange,
  onExportRegister,
  onSendForReview,
  onOpenInspector,
}: RegisterViewProps) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedVersion, setSelectedVersion] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (doc) {
      setSelectedVersion(`v${doc.version} — current`);
    }
  }, [doc]);

  const boundEditKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!editing) {
      boundEditKeyRef.current = null;
      return;
    }
    if (!docBodyRef.current || !doc) {
      return;
    }
    const key = `${doc.documentId}:${doc.version}`;
    if (boundEditKeyRef.current === key) {
      return;
    }
    boundEditKeyRef.current = key;
    docBodyRef.current.innerHTML = sanitizeHtml(doc.content).__html;
  }, [editing, doc, docBodyRef]);

  const visibleDocs = useMemo(() => {
    const query = search.toLowerCase().trim();
    return documents.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) {
        return false;
      }
      if (typeFilter && row.type !== typeFilter) {
        return false;
      }
      if (query) {
        const hay = `${row.id} ${row.title} ${row.owner} ${row.type} ${row.sub}`.toLowerCase();
        if (!hay.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }, [documents, statusFilter, typeFilter, search]);

  const counts = useMemo(() => {
    const base: Record<string, number> = { all: documents.length };
    for (const row of documents) {
      base[row.status] = (base[row.status] ?? 0) + 1;
    }
    return base;
  }, [documents]);

  const runCommand = (cmd: string) => {
    if (!docBodyRef.current) {
      return;
    }
    docBodyRef.current.focus();
    if (cmd === 'h3') {
      document.execCommand('formatBlock', false, 'h3');
      return;
    }
    if (cmd === 'insertTable') {
      document.execCommand(
        'insertHTML',
        false,
        '<table class="doc-table"><thead><tr><th>Limit type</th><th>Requirement</th><th>Method</th></tr></thead><tbody><tr><td>New criterion</td><td class="mono">NMT</td><td class="mono">Method</td></tr></tbody></table><p><br></p>'
      );
      return;
    }
    if (cmd === 'comment') {
      const selection = window.getSelection()?.toString().slice(0, 60) || 'Section';
      onSay(`Comment pinned to "${selection}" and queued for the review team.`);
      return;
    }
    document.execCommand(cmd, false);
  };

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="sm">
        <Box>
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.08em' }}>
            Document control / My documents
          </Text>
          <Title order={2}>Controlled documents</Title>
        </Box>
        <Group gap="xs" wrap="wrap">
          <Button
            onClick={onOpenCreate}
            leftSection={<Icon name="i-plus" />}
            data-testid="create-document"
          >
            Create document
          </Button>
          <Button
            variant="default"
            onClick={() =>
              onSay(
                'Import uses the validated import pipeline. Use Create document to start from a controlled template.'
              )
            }
            data-testid="import-register"
          >
            Import
          </Button>
          <Button
            variant="default"
            leftSection={<Icon name="i-download" />}
            onClick={() => onExportRegister(visibleDocs)}
            data-testid="export-register"
          >
            Export register
          </Button>
          <Button
            variant="default"
            leftSection={<Icon name="i-filter" />}
            aria-label="Filter register"
            onClick={() => {
              searchRef.current?.focus();
              onSay('Use the lifecycle state chips or search to narrow the register.');
            }}
            data-testid="filter-register"
          >
            Filter
          </Button>
          {onSendForReview ? (
            <Button
              variant="default"
              leftSection={<Icon name="i-arrow" />}
              onClick={onSendForReview}
              data-testid="register-send-review"
            >
              Send for review
            </Button>
          ) : null}
          {onOpenInspector ? (
            <Button
              variant="default"
              leftSection={<Icon name="i-admin" />}
              onClick={onOpenInspector}
              data-testid="register-inspector"
            >
              Inspector
            </Button>
          ) : null}
        </Group>
      </Group>

      <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="sm">
        <Paper withBorder radius="md" p="md">
          <Text fw={700} fz="xl">
            {stats?.controlledRecords ?? documents.length}
          </Text>
          <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
            Controlled records
          </Text>
        </Paper>
        <Paper withBorder radius="md" p="md">
          <Text fw={700} fz="xl" c="yellow.7">
            {stats?.openReviews ?? 0}
          </Text>
          <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
            Open reviews
          </Text>
        </Paper>
        <Paper withBorder radius="md" p="md">
          <Text fw={700} fz="xl" c={stats?.overdue ? 'red.6' : undefined}>
            {stats?.overdue ?? 0}
          </Text>
          <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
            Overdue
          </Text>
        </Paper>
        <Paper withBorder radius="md" p="md">
          <Text fw={700} fz="lg">
            {stats?.lastRegisterSync ?? '—'}
          </Text>
          <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
            Last register sync
          </Text>
        </Paper>
      </SimpleGrid>

      <Paper withBorder radius="md" p="md">
        <Stack gap="sm">
          <Group gap="xs" wrap="wrap" align="center">
            <Text size="xs" fw={700} c="dimmed" tt="uppercase">
              Lifecycle state
            </Text>
            {STATUS_FILTERS.map((value) => (
              <Button
                key={value}
                size="compact-xs"
                variant={statusFilter === value ? 'filled' : 'default'}
                data-filter={value}
                aria-pressed={statusFilter === value}
                onClick={() => setStatusFilter(value)}
                data-testid={`register-filter-${value}`}
              >
                {value === 'all' ? `All ${counts.all ?? 0}` : value}
              </Button>
            ))}
            {typeFilter ? (
              <Badge variant="light" data-testid="register-type-filter">
                Type: {typeFilter}
              </Badge>
            ) : null}
            <TextInput
              ref={searchRef}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder="Search ID, title, owner…"
              leftSection={<Icon name="i-search" style={{ width: 14, height: 14 }} />}
              style={{ marginLeft: 'auto', minWidth: 220 }}
              data-testid="register-search"
              aria-label="Search records"
            />
          </Group>

          <ScrollArea h={360} type="auto">
            <Table striped highlightOnHover verticalSpacing="xs" horizontalSpacing="sm" fz="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th style={{ width: 36 }}>
                    <span style={{ position: 'absolute', left: -9999 }}>Select</span>
                  </Table.Th>
                  <Table.Th>Document ID</Table.Th>
                  <Table.Th>Title</Table.Th>
                  <Table.Th>Type</Table.Th>
                  <Table.Th>Version</Table.Th>
                  <Table.Th>Owner</Table.Th>
                  <Table.Th>Status</Table.Th>
                  <Table.Th>Effective date</Table.Th>
                  <Table.Th>Last modified</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {visibleDocs.map((row) => (
                  <Table.Tr
                    key={row.id}
                    data-id={row.id}
                    tabIndex={0}
                    aria-selected={row.id === selectedDocId}
                    onClick={() => onSelectDoc(row.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onSelectDoc(row.id);
                      }
                    }}
                    style={{
                      cursor: 'pointer',
                      backgroundColor:
                        row.id === selectedDocId ? 'var(--app-blue-soft)' : undefined,
                    }}
                    data-testid={`doc-row-${row.id}`}
                  >
                    <Table.Td>
                      <Checkbox
                        aria-label={`Select ${row.id}`}
                        onClick={(event) => event.stopPropagation()}
                      />
                    </Table.Td>
                    <Table.Td ff="monospace" fz="xs">
                      {row.id}
                    </Table.Td>
                    <Table.Td>
                      <Text fw={600} size="sm">
                        {row.title}
                      </Text>
                      <Text size="xs" c="dimmed" ff="monospace">
                        {row.sub}
                      </Text>
                    </Table.Td>
                    <Table.Td>{row.type}</Table.Td>
                    <Table.Td ff="monospace" fz="xs">
                      v{row.version}
                    </Table.Td>
                    <Table.Td>{row.owner}</Table.Td>
                    <Table.Td>
                      <StatusBadge status={row.status} />
                    </Table.Td>
                    <Table.Td ff="monospace" fz="xs">
                      {row.effectiveDate}
                    </Table.Td>
                    <Table.Td ff="monospace" fz="xs">
                      {row.lastModified}
                    </Table.Td>
                  </Table.Tr>
                ))}
                {visibleDocs.length === 0 ? (
                  <Table.Tr>
                    <Table.Td colSpan={9}>
                      <Text size="sm" c="dimmed" ta="center" py="md">
                        No records match the current filters.
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ) : null}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        </Stack>
      </Paper>

      {doc ? (
        <Stack gap="md" component="section" aria-label="Selected document dossier">
          <Box>
            <Text ff="monospace" size="sm" c="blue.6" fw={600}>
              {doc.documentId}
            </Text>
            <Title order={2} mt={4} mb="xs">
              {doc.title}
            </Title>
            <Group gap="lg" wrap="wrap">
              <Text size="xs" c="dimmed">
                Record class{' '}
                <Text span fw={600} c="var(--mantine-color-text)">
                  {doc.type}
                </Text>
              </Text>
              <Text size="xs" c="dimmed">
                Version{' '}
                <Text span fw={600} c="var(--mantine-color-text)">
                  v{doc.version}
                </Text>
              </Text>
              <Text size="xs" c="dimmed">
                Owner{' '}
                <Text span fw={600} c="var(--mantine-color-text)">
                  {doc.owner}
                </Text>
              </Text>
              <Text size="xs" c="dimmed">
                Last modified{' '}
                <Text span fw={600} c="var(--mantine-color-text)">
                  {doc.lastModified}
                </Text>
              </Text>
              <Text size="xs" c="dimmed">
                Retention{' '}
                <Text span fw={600} c="var(--mantine-color-text)">
                  {doc.retention}
                </Text>
              </Text>
            </Group>
          </Box>

          {editing ? (
            <Paper withBorder p="xs" radius="md" bg="var(--app-table-head)">
              <Group gap={4} wrap="wrap" role="toolbar" aria-label="Authoring controls">
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" mr="xs">
                  Authoring
                </Text>
                <Tooltip label="Bold">
                  <ActionIcon
                    variant="default"
                    size="md"
                    aria-label="Bold"
                    onClick={() => runCommand('bold')}
                  >
                    <b>B</b>
                  </ActionIcon>
                </Tooltip>
                <Tooltip label="Italic">
                  <ActionIcon
                    variant="default"
                    size="md"
                    aria-label="Italic"
                    onClick={() => runCommand('italic')}
                  >
                    <i>I</i>
                  </ActionIcon>
                </Tooltip>
                <Tooltip label="Underline">
                  <ActionIcon
                    variant="default"
                    size="md"
                    aria-label="Underline"
                    onClick={() => runCommand('underline')}
                  >
                    <u>U</u>
                  </ActionIcon>
                </Tooltip>
                <Button size="compact-xs" variant="default" onClick={() => runCommand('h3')}>
                  H3
                </Button>
                <Button
                  size="compact-xs"
                  variant="default"
                  onClick={() => runCommand('insertUnorderedList')}
                >
                  List
                </Button>
                <Button
                  size="compact-xs"
                  variant="default"
                  onClick={() => runCommand('insertOrderedList')}
                >
                  Steps
                </Button>
                <Button
                  size="compact-xs"
                  variant="default"
                  onClick={() => runCommand('insertTable')}
                >
                  Table
                </Button>
                <Button size="compact-xs" variant="default" onClick={() => runCommand('comment')}>
                  Comment
                </Button>
                <Group gap="xs" ml="auto">
                  <Text size="xs" c="dimmed">
                    Bound to document service
                  </Text>
                  <Button size="compact-sm" onClick={onSaveDraft} data-testid="save-draft">
                    Save draft
                  </Button>
                  <Button
                    size="compact-sm"
                    variant="default"
                    onClick={onCancelEdit}
                    data-testid="cancel-edit"
                  >
                    Close
                  </Button>
                </Group>
              </Group>
            </Paper>
          ) : null}

          <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
            <Group
              justify="space-between"
              wrap="wrap"
              gap="sm"
              px="md"
              py="sm"
              style={{
                borderBottom: '1px solid var(--app-line)',
                background: 'var(--app-table-head)',
              }}
            >
              <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                Northbridge Pharmaceutical / Quality Assurance
              </Text>
              <Box ta="center">
                <Badge color="red" variant="outline" size="sm">
                  CONTROLLED COPY
                </Badge>
                <Text size="xs" c="dimmed" mt={2}>
                  Printed copies are uncontrolled
                </Text>
              </Box>
              <Group gap="xs">
                <Text
                  size="xs"
                  fw={700}
                  c="dimmed"
                  tt="uppercase"
                  component="label"
                  htmlFor="verSelect"
                >
                  Version
                </Text>
                <Select
                  id="verSelect"
                  size="xs"
                  value={selectedVersion}
                  onChange={(value) => {
                    setSelectedVersion(value ?? '');
                    onSay(
                      `Version ${(value ?? '')
                        .split('—')[0]
                        .trim()} rendered. Signed content is immutable; differences are available in Compare versions.`,
                      'warn'
                    );
                  }}
                  data={[
                    `v${doc.version} — current`,
                    ...doc.versions
                      .filter((version) => version.version !== `v${doc.version}`)
                      .map((version) => version.version),
                  ]}
                  allowDeselect={false}
                  data-testid="version-select"
                  w={170}
                />
              </Group>
            </Group>
            <Box
              key={`${doc.documentId}-${editing ? 'edit' : 'view'}`}
              className={styles.richContent}
              id="docBody"
              ref={docBodyRef}
              contentEditable={editing || undefined}
              suppressContentEditableWarning
              p={{ base: 'md', md: 'xl' }}
              style={{
                outline: editing ? '2px solid var(--mantine-primary-color-filled)' : undefined,
                background: editing ? 'var(--app-hover)' : undefined,
                minHeight: 240,
              }}
              dangerouslySetInnerHTML={
                editing
                  ? undefined
                  : sanitizeHtml(
                      doc.content ||
                        `<h2>${doc.title}</h2><p>No content has been authored for this record yet.</p>`
                    )
              }
              data-testid="document-body"
            />
          </Paper>

          <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
            <Paper withBorder radius="md" p="md">
              <Title order={5} mb="sm">
                Version history
              </Title>
              <Table.ScrollContainer minWidth={440}>
                <Table fz="xs" verticalSpacing="xs">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Version</Table.Th>
                      <Table.Th>State</Table.Th>
                      <Table.Th>Effective</Table.Th>
                      <Table.Th>Created by</Table.Th>
                      <Table.Th>Signature</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {doc.versions.map((version) => (
                      <Table.Tr key={version.version}>
                        <Table.Td ff="monospace">{version.version}</Table.Td>
                        <Table.Td>
                          <StatusBadge status={version.state} />
                        </Table.Td>
                        <Table.Td ff="monospace">{version.effective}</Table.Td>
                        <Table.Td>{version.createdBy}</Table.Td>
                        <Table.Td>{version.signature}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            </Paper>

            <Paper withBorder radius="md" p="md">
              <Title order={5} mb="sm">
                Related records
              </Title>
              <Table fz="xs" verticalSpacing="xs">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Record</Table.Th>
                    <Table.Th>Relationship</Table.Th>
                    <Table.Th>State</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {doc.relatedRecords.length > 0 ? (
                    doc.relatedRecords.map((related) => (
                      <Table.Tr key={related.record}>
                        <Table.Td ff="monospace">{related.record}</Table.Td>
                        <Table.Td>{related.relationship}</Table.Td>
                        <Table.Td>{related.state}</Table.Td>
                      </Table.Tr>
                    ))
                  ) : (
                    <Table.Tr>
                      <Table.Td colSpan={3}>
                        <Text size="sm" c="dimmed">
                          No related records linked to this document.
                        </Text>
                      </Table.Td>
                    </Table.Tr>
                  )}
                </Table.Tbody>
              </Table>
            </Paper>
          </SimpleGrid>

          <Paper withBorder radius="md" p="md">
            <Title order={5} mb="sm">
              Review and approval — parallel review gate (3 of 3 required)
            </Title>
            <Stack gap="md">
              <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="sm">
                {doc.approvals.map((approval) => (
                  <Paper key={approval.id} withBorder radius="md" p="sm">
                    <Group align="flex-start" wrap="nowrap" gap="sm">
                      <ThemeIcon
                        size={34}
                        radius="xl"
                        variant="light"
                        color={
                          approval.status === 'reviewed'
                            ? 'green'
                            : approval.status === 'rejected'
                              ? 'red'
                              : 'yellow'
                        }
                      >
                        <Icon
                          name={
                            approval.status === 'reviewed'
                              ? 'i-check'
                              : approval.status === 'rejected'
                                ? 'i-x'
                                : 'i-clock'
                          }
                        />
                      </ThemeIcon>
                      <Box>
                        <Text fw={600} size="sm">
                          {approval.name}
                        </Text>
                        <Text size="xs" c="dimmed" ff="monospace">
                          {approval.role} · {approval.userId} / {approval.timestamp}
                        </Text>
                        <Box mt={6}>
                          <ApprovalBadge approval={approval} />
                        </Box>
                      </Box>
                    </Group>
                  </Paper>
                ))}
              </SimpleGrid>
              <Stepper active={routeStep(doc)} size="xs" wrap={false} style={{ overflowX: 'auto' }}>
                <Stepper.Step label="Draft" />
                <Stepper.Step label="SME review ×3" />
                <Stepper.Step label="QA review" />
                <Stepper.Step label="Regulatory" />
                <Stepper.Step label="Effective" />
              </Stepper>
            </Stack>
          </Paper>

          <Paper withBorder radius="md" p="md">
            <Title order={5} mb="sm">
              Comment margin — pinned to sections
            </Title>
            {doc.comments.length > 0 ? (
              <Stack gap="sm">
                {doc.comments.map((comment) => (
                  <Group key={comment.id} align="flex-start" wrap="nowrap" gap="sm">
                    <Badge variant="default" ff="monospace" style={{ flex: 'none' }}>
                      {comment.anchor}
                    </Badge>
                    <Box>
                      <Text size="xs" c="dimmed" ff="monospace" mb={2}>
                        {comment.who} / {comment.meta}
                      </Text>
                      <Text size="sm">{comment.body}</Text>
                    </Box>
                  </Group>
                ))}
              </Stack>
            ) : (
              <Text size="sm" c="dimmed">
                No reviewer comments are pinned to this record.
              </Text>
            )}
          </Paper>

          <Group gap="xs" wrap="wrap">
            <Button
              leftSection={<Icon name="i-stamp" />}
              onClick={() => onOpenSign('Reviewed')}
              data-testid="dossier-sign-review"
            >
              Sign review task
            </Button>
            <Button
              variant="default"
              leftSection={<Icon name="i-compare" />}
              onClick={() => onViewChange('compare')}
              data-testid="dossier-compare"
            >
              Compare versions
            </Button>
            <Button
              variant="default"
              leftSection={<Icon name="i-edit" />}
              onClick={onEdit}
              data-testid="dossier-edit"
            >
              Edit content
            </Button>
          </Group>
        </Stack>
      ) : (
        <Paper withBorder radius="md" p="lg">
          <Text size="sm" c="dimmed">
            Loading record dossier…
          </Text>
        </Paper>
      )}
    </Stack>
  );
}
