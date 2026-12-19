import {
  Alert,
  Box,
  Button,
  Drawer,
  Group,
  List,
  Modal,
  Paper,
  Radio,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { useEffect, useState } from 'react';
import { Icon } from './icons';
import type {
  CreateDocumentPayload,
  DocumentationMeta,
  SignatureResult,
  SignMeaning,
} from './types';

/* -------------------------------------------------------------------------- */
/* Sign modal                                                                 */
/* -------------------------------------------------------------------------- */

type SignModalProps = {
  open: boolean;
  documentId: string;
  version: string;
  title: string;
  meta: DocumentationMeta | undefined;
  initialMeaning: SignMeaning;
  error: string | null;
  submitting: boolean;
  receipt: SignatureResult | null;
  onClose: () => void;
  onSubmit: (payload: {
    meaning: SignMeaning;
    comment: string;
    password: string;
    code: string;
  }) => void;
  onViewAudit: () => void;
};

const MEANINGS: Array<{ value: SignMeaning; label: string }> = [
  { value: 'Authored', label: 'Authored — I prepared this content' },
  {
    value: 'Reviewed',
    label: 'Reviewed — I have reviewed the content and find it accurate',
  },
  { value: 'Approved', label: 'Approved — I authorise this version for use' },
  { value: 'Rejected', label: 'Rejected — I do not accept this version' },
  {
    value: 'Effective',
    label: 'Effective — this version becomes the current controlled copy',
  },
];

export function SignModal({
  open,
  documentId,
  version,
  title,
  meta,
  initialMeaning,
  error,
  submitting,
  receipt,
  onClose,
  onSubmit,
  onViewAudit,
}: SignModalProps) {
  const [meaning, setMeaning] = useState<SignMeaning>(initialMeaning);
  const [comment, setComment] = useState('');
  const [password, setPassword] = useState('validated-demo');
  const [code, setCode] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMeaning(initialMeaning);
      setComment('');
      setPassword('validated-demo');
      setCode('');
      setLocalError(null);
    }
  }, [open, initialMeaning, documentId]);

  const actor = meta?.user;
  const shownError = localError ?? error;

  const submit = () => {
    if (!password.trim()) {
      setLocalError('Password is required to apply an electronic signature.');
      return;
    }
    if (!code.trim()) {
      setLocalError('Verification code is required. Enter the 6-digit code before signing.');
      return;
    }
    setLocalError(null);
    onSubmit({ meaning, comment, password, code });
  };

  return (
    <Modal
      opened={open}
      onClose={onClose}
      size="lg"
      centered
      title={
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon size={38} radius="md" variant="light" color="blue">
            <Icon name="i-stamp" />
          </ThemeIcon>
          <Box>
            <Title order={4}>Apply electronic signature</Title>
            <Text size="xs" c="dimmed">
              {documentId} / v{version} / {title}
            </Text>
          </Box>
        </Group>
      }
    >
      {receipt ? (
        <Stack gap="md">
          <Group gap="sm" wrap="nowrap" align="flex-start">
            <ThemeIcon size={48} radius="xl" variant="light" color="green">
              <Icon name="i-check" style={{ width: 24, height: 24 }} />
            </ThemeIcon>
            <Box>
              <Title order={4}>Electronic signature recorded</Title>
              <Text size="sm" c="dimmed" mt={4}>
                The signature is bound to {documentId} v{version} and to the immutable content hash
                of the reviewed version. The event is retained in the audit trail and cannot be
                deleted or edited.
              </Text>
            </Box>
          </Group>
          <Paper withBorder p="md" radius="md">
            <Stack gap={2}>
              <Text size="sm" data-testid="receipt-line">
                {receipt.signature.line}
              </Text>
              <Text
                size="xs"
                c="dimmed"
                style={{ fontFamily: 'var(--mantine-font-family-monospace)' }}
              >
                Event ID: {receipt.signature.eventId}
              </Text>
              <Text
                size="xs"
                c="dimmed"
                style={{ fontFamily: 'var(--mantine-font-family-monospace)' }}
              >
                Verification: password + one-time code / Manifest: {receipt.signature.manifestId}
              </Text>
            </Stack>
          </Paper>
          <Group justify="space-between">
            <Button
              variant="default"
              onClick={() => {
                onClose();
                onViewAudit();
              }}
              type="button"
              data-testid="sign-view-audit"
            >
              View audit event
            </Button>
            <Button onClick={onClose} type="button" data-testid="sign-receipt-close">
              Close
            </Button>
          </Group>
        </Stack>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Stack gap="md">
            {shownError ? (
              <Alert
                color="red"
                variant="light"
                title="Identity verification failed"
                data-testid="sign-error"
              >
                <b>Signature was not recorded.</b>
                <br />
                {shownError}
              </Alert>
            ) : null}

            <Paper withBorder p="md" radius="md" bg="var(--app-table-head)">
              <Group grow align="flex-start" gap="md">
                <Box>
                  <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                    Signer
                  </Text>
                  <Text size="sm">{actor?.name ?? 'Maya Chen'}</Text>
                </Box>
                <Box>
                  <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                    Role
                  </Text>
                  <Text size="sm">{actor?.role ?? 'QA Administrator'}</Text>
                </Box>
                <Box>
                  <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                    User ID
                  </Text>
                  <Text size="sm">{actor?.userId ?? 'USR-1042'}</Text>
                </Box>
                <Box>
                  <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                    Record
                  </Text>
                  <Text size="sm">
                    {documentId} / v{version}
                  </Text>
                </Box>
              </Group>
            </Paper>

            <Box>
              <Text size="sm" fw={600} mb={6}>
                Meaning of signature
              </Text>
              <Radio.Group value={meaning} onChange={(value) => setMeaning(value as SignMeaning)}>
                <Stack gap={4}>
                  {MEANINGS.map((item) => (
                    <Radio key={item.value} value={item.value} label={item.label} />
                  ))}
                </Stack>
              </Radio.Group>
            </Box>

            <Textarea
              label="Comment (optional, retained in audit trail)"
              value={comment}
              onChange={(event) => setComment(event.currentTarget.value)}
              placeholder="Reason for this signature…"
              autosize
              minRows={2}
            />
            <TextInput
              label="Password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
              autoComplete="off"
            />
            <TextInput
              label="Verification code"
              value={code}
              onChange={(event) => setCode(event.currentTarget.value)}
              placeholder="6-digit code"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              description={
                <>
                  Demo verification code: <b>{meta?.verificationCode ?? '482913'}</b>. Entering any
                  other code demonstrates a failed verification and records the attempt.
                </>
              }
            />

            <Group justify="space-between" align="flex-start">
              <Text size="xs" c="dimmed" maw={300}>
                By signing you confirm your identity and the stated meaning. This action is legally
                attributable.
              </Text>
              <Group gap="xs">
                <Button variant="default" onClick={onClose} type="button" data-testid="sign-cancel">
                  Cancel
                </Button>
                <Button
                  type="submit"
                  leftSection={<Icon name="i-stamp" />}
                  loading={submitting}
                  data-testid="sign-submit"
                >
                  Sign and record
                </Button>
              </Group>
            </Group>
          </Stack>
        </form>
      )}
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Create modal                                                               */
/* -------------------------------------------------------------------------- */

type CreateModalProps = {
  open: boolean;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (payload: CreateDocumentPayload) => void;
};

const TEMPLATES = [
  'SOP-002 — Standard operating procedure',
  'PROT-011 — Validation protocol',
  'BMR-004 — Master batch record',
  'WI-006 — Work instruction',
  'TRN-003 — Training acknowledgement',
];

export function CreateModal({ open, submitting, error, onClose, onSubmit }: CreateModalProps) {
  const [template, setTemplate] = useState(TEMPLATES[0]);
  const [title, setTitle] = useState('Cleaning Validation for Granulation Suite GL-02');
  const [type, setType] = useState('SOP');
  const [owner, setOwner] = useState('Quality Assurance');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTemplate(TEMPLATES[0]);
      setTitle('Cleaning Validation for Granulation Suite GL-02');
      setType('SOP');
      setOwner('Quality Assurance');
      setValidationError(null);
    }
  }, [open]);

  const submit = () => {
    if (!title.trim()) {
      setValidationError('Document title is required before a draft can be created.');
      return;
    }
    if (!type.trim() || !owner.trim()) {
      setValidationError('Record class and owner function are required.');
      return;
    }
    setValidationError(null);
    onSubmit({ template, title: title.trim(), type, owner });
  };

  return (
    <Modal
      opened={open}
      onClose={onClose}
      size="lg"
      centered
      title={
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon size={38} radius="md" variant="light" color="blue">
            <Icon name="i-plus" />
          </ThemeIcon>
          <Box>
            <Title order={4}>Create controlled document</Title>
            <Text size="xs" c="dimmed">
              New record / initial version v01.0 / state: Draft
            </Text>
          </Box>
        </Group>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Stack gap="md">
          {error || validationError ? (
            <Alert color="red" variant="light" data-testid="create-error">
              {validationError ?? error}
            </Alert>
          ) : null}
          <Select
            label="Controlled template"
            value={template}
            onChange={(value) => setTemplate(value ?? TEMPLATES[0])}
            data={TEMPLATES}
            allowDeselect={false}
          />
          <TextInput
            label="Document title"
            value={title}
            onChange={(event) => setTitle(event.currentTarget.value)}
            data-testid="create-title"
            required
          />
          <Group grow align="flex-start">
            <Select
              label="Record class"
              value={type}
              onChange={(value) => setType(value ?? 'SOP')}
              data={['SOP', 'Protocol', 'Batch record', 'Work instruction', 'Training']}
              allowDeselect={false}
            />
            <Select
              label="Owner function"
              value={owner}
              onChange={(value) => setOwner(value ?? 'Quality Assurance')}
              data={[
                'Quality Assurance',
                'Manufacturing',
                'Quality Control',
                'Regulatory Affairs',
                'Engineering',
              ]}
              allowDeselect={false}
            />
          </Group>
          <Text size="xs" c="dimmed">
            Creating a record allocates a document ID, stores the template hash, and writes an audit
            event. The record is Draft and cannot be distributed until approved.
          </Text>
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={onClose} type="button" data-testid="create-cancel">
              Cancel
            </Button>
            <Button
              type="submit"
              leftSection={<Icon name="i-plus" />}
              loading={submitting}
              data-testid="create-submit"
            >
              Create draft record
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Effective guard modal                                                      */
/* -------------------------------------------------------------------------- */

type GuardModalProps = {
  open: boolean;
  documentId: string;
  version: string;
  changeControl: string;
  onClose: () => void;
  onCreateChangeRequest: () => void;
};

export function GuardModal({
  open,
  documentId,
  version,
  changeControl,
  onClose,
  onCreateChangeRequest,
}: GuardModalProps) {
  return (
    <Modal
      opened={open}
      onClose={onClose}
      centered
      title={
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon size={38} radius="md" variant="light" color="red">
            <Icon name="i-lock" />
          </ThemeIcon>
          <Box>
            <Title order={4}>Document is effective</Title>
            <Text size="xs" c="dimmed">
              {documentId} / v{version} / state: Effective
            </Text>
          </Box>
        </Group>
      }
    >
      <Stack gap="md">
        <Alert color="red" variant="light">
          This document is effective and cannot be edited without a change request.
          <br />
          <br />
          Effective content is immutable. To modify this procedure, open a change request against
          change control {changeControl || 'the change control register'}; a new version is then
          created and routed for review.
        </Alert>
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose} type="button" data-testid="guard-cancel">
            Cancel
          </Button>
          <Button
            onClick={onCreateChangeRequest}
            leftSection={<Icon name="i-arrow" />}
            type="button"
            data-testid="guard-create-cc"
          >
            Create change request
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Word integration drawer                                                    */
/* -------------------------------------------------------------------------- */

export function WordDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Drawer
      opened={open}
      onClose={onClose}
      position="right"
      size={460}
      title={
        <Group gap="xs">
          <Icon name="i-word" />
          <Title order={4}>Microsoft Word integration</Title>
        </Group>
      }
    >
      <Stack gap="md">
        <Box>
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb={6}>
            Recommended architecture
          </Text>
          <Text size="sm">
            Do not treat the document as a file that is uploaded, downloaded and edited locally.
            Bind the document to a <b>server-side document service</b> and expose Word through{' '}
            <b>Microsoft Graph + a WOPI host</b>. The Word host renders and edits the checked-out
            copy; the file never leaves controlled storage.
          </Text>
        </Box>

        <Paper withBorder p="sm" radius="md">
          <svg
            viewBox="0 0 360 150"
            width="100%"
            role="img"
            aria-label="Architecture: Microsoft Word connects through WOPI and Microsoft Graph to the document service, which stores versions and renders PDF/A, all recorded by the DMS audit trail"
            style={{ display: 'block', color: 'var(--mantine-color-text)' }}
          >
            <g fill="none" stroke="currentColor" strokeWidth={1.5}>
              <rect x="8" y="12" width="96" height="34" rx="6" />
              <rect
                x="132"
                y="12"
                width="106"
                height="34"
                rx="6"
                stroke="var(--mantine-primary-color-filled)"
                fill="var(--app-blue-soft)"
              />
              <rect x="264" y="12" width="88" height="34" rx="6" />
              <path d="M104 29h28M238 29h26" />
              <rect x="132" y="72" width="106" height="34" rx="6" />
              <rect x="264" y="72" width="88" height="34" rx="6" />
              <path d="M185 46v26M292 46v26" />
              <rect x="8" y="72" width="96" height="34" rx="6" />
              <path d="M132 89H104M185 106v18H56v-18" />
            </g>
            <g fill="currentColor" fontSize="9" fontFamily="monospace">
              <text x="20" y="33">
                WORD
              </text>
              <text x="142" y="33">
                WOPI + GRAPH
              </text>
              <text x="276" y="33">
                DOC SVC
              </text>
              <text x="142" y="93">
                VERSION STORE
              </text>
              <text x="276" y="93">
                PDF/A RENDER
              </text>
              <text x="20" y="93">
                DMS AUDIT
              </text>
            </g>
          </svg>
        </Paper>

        <List size="sm" spacing="sm">
          <List.Item>
            <b>Check-out / check-in, not file transfer.</b> A single exclusive check-out per
            document prevents conflicting edits. Every save is versioned; every check-in is an audit
            event with user, timestamp and reason.
          </List.Item>
          <List.Item>
            <b>Tracked changes survive the round trip.</b> Word native revision marks are preserved
            and mapped to change IDs in the comparison ledger, so reviewers see <code>CHG-###</code>{' '}
            against each edit.
          </List.Item>
          <List.Item>
            <b>The effective version is rendered server-side.</b> Controlled copies are produced as
            immutable PDF/A from the current approved version, watermarked{' '}
            <code>CONTROLLED COPY / PRINTED COPIES ARE UNCONTROLLED</code>.
          </List.Item>
          <List.Item>
            <b>Signatures bind to content, not to the file.</b> The signature manifest stores record
            ID, version and a content hash, so re-saving the file cannot invalidate or silently
            replace a signed version.
          </List.Item>
          <List.Item>
            <b>Validation posture.</b> The WOPI host and document service are validated as
            GxP-relevant interfaces: configuration specification, IQ/OQ test scripts for check-out,
            versioning, conversion and audit logging, plus a periodic review of Graph permission
            scopes.
          </List.Item>
          <List.Item>
            <b>Fallback for offline authors.</b> Export to <code>.docx</code> with an embedded
            record header is permitted, but re-import requires a diff review and always creates a
            new draft version — never an overwrite.
          </List.Item>
        </List>

        <Alert color="blue" variant="light">
          In this prototype the authoring surface is bound to the document plane so reviewers can
          draft, comment and stage tracked changes without leaving the record. The production build
          routes the same content through the WOPI path.
        </Alert>
      </Stack>
    </Drawer>
  );
}
