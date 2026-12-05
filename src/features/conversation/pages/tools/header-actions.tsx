import {
  Badge,
  Button,
  Card,
  Divider,
  FileButton,
  Group,
  Modal,
  Select,
  Stack,
  Switch,
  Table,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import { getApiErrorMessage } from '@/lib/get-api-error-message';
import {
  importOpenApiTools,
  importPostgresTool,
  seedNativeTools,
  type OpenApiImportResult,
  type PostgresImportResult,
} from './api';

type ImportMode = 'postgres' | 'openapi' | null;
type ImportResult = PostgresImportResult | OpenApiImportResult;

const ACTION_COLOR: Record<string, string> = {
  create: 'green',
  update: 'blue',
  skip: 'gray',
};

const parseJson = (value: string, field: string) => {
  if (!value.trim()) return undefined;
  try {
    return JSON.parse(value);
  } catch (error) {
    throw new Error(`${field}: ${error instanceof Error ? error.message : 'invalid JSON'}`);
  }
};

const splitList = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

function isOpenApiResult(result: ImportResult): result is OpenApiImportResult {
  return 'summary' in result && 'entries' in result;
}

function ImportResultPanel({ result }: { result: ImportResult | null }) {
  if (!result) return null;

  if (isOpenApiResult(result)) {
    return (
      <Card withBorder padding="sm" bg="var(--mantine-color-default-hover)">
        <Stack gap="xs">
          <Group justify="space-between" align="center">
            <Text size="sm" fw={600}>
              {result.dryRun ? 'Preview — nothing written' : 'Import complete'}
            </Text>
            <Badge variant="light" color="blue">
              {result.summary.create} created · {result.summary.update} updated ·{' '}
              {result.summary.skip} skipped
            </Badge>
          </Group>
          <Text size="xs" c="dimmed">
            Source: {result.sourceRef}
          </Text>
          <Table.ScrollContainer minWidth={320} maxHeight={240}>
            <Table highlightOnHover stickyHeader>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Tool</Table.Th>
                  <Table.Th>Action</Table.Th>
                  <Table.Th>Reason</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {result.entries.map((entry, index) => (
                  <Table.Tr key={`${entry.code}-${index}`}>
                    <Table.Td>
                      <Text size="xs" ff="monospace">
                        {entry.code}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <Badge size="xs" variant="light" color={ACTION_COLOR[entry.action]}>
                        {entry.action}
                      </Badge>
                    </Table.Td>
                    <Table.Td>
                      <Text size="xs" c="dimmed">
                        {entry.reason ?? '—'}
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Stack>
      </Card>
    );
  }

  return (
    <Card withBorder padding="sm" bg="var(--mantine-color-default-hover)">
      <Stack gap="xs">
        <Group justify="space-between" align="center">
          <Text size="sm" fw={600}>
            {result.dryRun ? 'Preview — nothing written' : 'Import complete'}
          </Text>
          <Badge variant="light" color={ACTION_COLOR[result.action]}>
            {result.action}
          </Badge>
        </Group>
        <Text size="xs">
          {result.tool?.code ? (
            <>
              Tool{' '}
              <Text component="span" ff="monospace">
                {result.tool.code}
              </Text>
              {result.tool.kind ? ` (${result.tool.kind})` : ''}
            </>
          ) : (
            'Tool imported'
          )}
        </Text>
        {result.reason && (
          <Text size="xs" c="dimmed">
            {result.reason}
          </Text>
        )}
      </Stack>
    </Card>
  );
}

/** Tools page header actions: seed native tools and run the two importers. */
export function ToolsHeaderActions({ refresh }: { refresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<ImportMode>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const [pg, setPg] = useState({
    code: '',
    name: '',
    connectionRef: '',
    statement: 'SELECT 1 AS ok',
    description: '',
    sideEffect: 'read',
    dryRun: true,
    parameters: '',
    attributes: '',
    outputSchema: '',
  });

  const [openapi, setOpenapi] = useState({
    specUrl: '',
    document: '',
    baseUrl: '',
    authRef: '',
    tags: '',
    operationIds: '',
    dryRun: true,
    force: false,
  });

  const openMode = (next: ImportMode) => {
    setResult(null);
    setMode(next);
  };

  const run = async (label: string, task: () => Promise<ImportResult | void>) => {
    setBusy(true);
    setResult(null);
    try {
      const data = await task();
      if (data) setResult(data);
      notifications.show({ color: 'green', message: `${label} succeeded` });
      refresh();
      return data;
    } catch (error) {
      notifications.show({
        color: 'red',
        message: `${label} failed: ${getApiErrorMessage(error)}`,
        autoClose: 8000,
      });
      return undefined;
    } finally {
      setBusy(false);
    }
  };

  const seedNative = () =>
    run('Seed native tools', async () => {
      await seedNativeTools();
    });

  const runPostgresImport = () =>
    run('Postgres import', () =>
      importPostgresTool({
        code: pg.code.trim(),
        name: pg.name.trim(),
        connectionRef: pg.connectionRef.trim(),
        statement: pg.statement,
        description: pg.description || undefined,
        sideEffect: pg.sideEffect as 'read' | 'write',
        dryRun: pg.dryRun,
        parameters: parseJson(pg.parameters, 'parameters'),
        attributes: parseJson(pg.attributes, 'attributes'),
        outputSchema: parseJson(pg.outputSchema, 'outputSchema'),
      })
    );

  const runOpenApiImport = () =>
    run('OpenAPI import', () =>
      importOpenApiTools({
        specUrl: openapi.specUrl || undefined,
        document: parseJson(openapi.document, 'document'),
        baseUrl: openapi.baseUrl || undefined,
        authRef: openapi.authRef || undefined,
        tags: splitList(openapi.tags),
        operationIds: splitList(openapi.operationIds),
        dryRun: openapi.dryRun,
        force: openapi.force,
      })
    );

  const loadSpecFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      JSON.parse(text);
      setOpenapi((current) => ({ ...current, document: text }));
    } catch (error) {
      notifications.show({
        color: 'red',
        message: `Could not read ${file.name}: ${
          error instanceof Error ? error.message : 'invalid JSON'
        }`,
      });
    }
  };

  return (
    <>
      <Group gap="xs" wrap="nowrap">
        <Button
          data-testid="tools-actions-253"
          size="xs"
          variant="light"
          onClick={seedNative}
          loading={busy}
        >
          Seed native
        </Button>
        <Button
          data-testid="tools-actions-256"
          size="xs"
          variant="light"
          onClick={() => openMode('postgres')}
        >
          Import query
        </Button>
        <Button
          data-testid="tools-actions-259"
          size="xs"
          variant="light"
          onClick={() => openMode('openapi')}
        >
          Import OpenAPI
        </Button>
      </Group>

      <Modal
        opened={mode === 'postgres'}
        onClose={() => setMode(null)}
        title="Import a Postgres query"
        size="lg"
      >
        <Stack gap="sm">
          <Text size="xs" c="dimmed">
            The connection is referenced by env/secret name. Only single read statements are
            accepted unless the side effect is explicitly set to write (created inactive).
          </Text>
          <Group grow>
            <TextInput
              data-testid="tools-actions-276"
              label="Code"
              placeholder="patients.byId"
              value={pg.code}
              onChange={(event) => setPg({ ...pg, code: event.currentTarget.value })}
            />
            <TextInput
              data-testid="tools-actions-282"
              label="Name"
              value={pg.name}
              onChange={(event) => setPg({ ...pg, name: event.currentTarget.value })}
            />
          </Group>
          <TextInput
            data-testid="tools-actions-288"
            label="Connection ref (env/secret name)"
            placeholder="TOOL_DB_REPORTS_URL"
            description="Must resolve to a postgres:// or postgresql:// DSN. Credentials are never stored."
            value={pg.connectionRef}
            onChange={(event) => setPg({ ...pg, connectionRef: event.currentTarget.value })}
          />
          <Textarea
            data-testid="tools-actions-295"
            label="SQL statement"
            description="One statement. Use :name or $1 placeholders; values are always bound."
            minRows={4}
            autosize
            value={pg.statement}
            onChange={(event) => setPg({ ...pg, statement: event.currentTarget.value })}
          />
          <TextInput
            data-testid="tools-actions-303"
            label="Description"
            value={pg.description}
            onChange={(event) => setPg({ ...pg, description: event.currentTarget.value })}
          />
          <Group grow>
            <Select
              data-testid="tools-actions-309"
              label="Side effect"
              data={[
                { value: 'read', label: 'Read' },
                { value: 'write', label: 'Write (approved only)' },
              ]}
              value={pg.sideEffect}
              onChange={(value) => setPg({ ...pg, sideEffect: value ?? 'read' })}
            />
            <Switch
              data-testid="tools-actions-318"
              label="Dry run (preview only)"
              mt="xl"
              checked={pg.dryRun}
              onChange={(event) => setPg({ ...pg, dryRun: event.currentTarget.checked })}
            />
          </Group>
          <Divider label="Optional contract JSON" />
          <Textarea
            data-testid="tools-actions-326"
            label="Parameters (JSON array)"
            placeholder='[{"name":"id","in":"argument","type":"string","required":true}]'
            minRows={2}
            value={pg.parameters}
            onChange={(event) => setPg({ ...pg, parameters: event.currentTarget.value })}
          />
          <Textarea
            data-testid="tools-actions-333"
            label="Attributes (JSON array)"
            placeholder='[{"name":"id","path":"id","type":"string"}]'
            minRows={2}
            value={pg.attributes}
            onChange={(event) => setPg({ ...pg, attributes: event.currentTarget.value })}
          />
          <Textarea
            data-testid="tools-actions-340"
            label="Output schema (JSON object)"
            minRows={2}
            value={pg.outputSchema}
            onChange={(event) => setPg({ ...pg, outputSchema: event.currentTarget.value })}
          />
          <ImportResultPanel result={result} />
          <Group justify="flex-end">
            <Button data-testid="tools-actions-348" variant="default" onClick={() => setMode(null)}>
              Close
            </Button>
            <Button data-testid="tools-actions-351" onClick={runPostgresImport} loading={busy}>
              {pg.dryRun ? 'Preview' : 'Import'}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={mode === 'openapi'}
        onClose={() => setMode(null)}
        title="Import an OpenAPI/Swagger spec"
        size="lg"
      >
        <Stack gap="sm">
          <Text size="xs" c="dimmed">
            One tool per operation. Read operations are active; write operations are inactive until
            approved. Auth is stored as a reference only.
          </Text>
          <TextInput
            data-testid="tools-actions-369"
            label="Spec URL"
            placeholder="https://example.test/openapi.json"
            value={openapi.specUrl}
            onChange={(event) => setOpenapi({ ...openapi, specUrl: event.currentTarget.value })}
          />
          <Group justify="space-between" align="end">
            <Text size="sm" fw={500}>
              or paste / upload spec JSON
            </Text>
            <FileButton onChange={loadSpecFile} accept="application/json,.json">
              {(props) => (
                <Button data-testid="tools-actions-381" {...props} size="xs" variant="subtle">
                  Load .json file
                </Button>
              )}
            </FileButton>
          </Group>
          <Textarea
            data-testid="tools-actions-387"
            minRows={4}
            autosize
            value={openapi.document}
            onChange={(event) => setOpenapi({ ...openapi, document: event.currentTarget.value })}
          />
          <Group grow>
            <TextInput
              data-testid="tools-actions-396"
              label="Base URL override"
              value={openapi.baseUrl}
              onChange={(event) => setOpenapi({ ...openapi, baseUrl: event.currentTarget.value })}
            />
            <TextInput
              data-testid="tools-actions-401"
              label="Auth ref"
              placeholder="env:API_TOKEN"
              description="Secret reference only; never the value."
              value={openapi.authRef}
              onChange={(event) => setOpenapi({ ...openapi, authRef: event.currentTarget.value })}
            />
          </Group>
          <Group grow>
            <TextInput
              data-testid="tools-actions-410"
              label="Tags (comma separated)"
              value={openapi.tags}
              onChange={(event) => setOpenapi({ ...openapi, tags: event.currentTarget.value })}
            />
            <TextInput
              data-testid="tools-actions-415"
              label="Operation IDs (comma separated)"
              value={openapi.operationIds}
              onChange={(event) =>
                setOpenapi({ ...openapi, operationIds: event.currentTarget.value })
              }
            />
          </Group>
          <Group>
            <Switch
              data-testid="tools-actions-424"
              label="Dry run (preview only)"
              checked={openapi.dryRun}
              onChange={(event) => setOpenapi({ ...openapi, dryRun: event.currentTarget.checked })}
            />
            <Switch
              data-testid="tools-actions-429"
              label="Force overwrite"
              checked={openapi.force}
              onChange={(event) => setOpenapi({ ...openapi, force: event.currentTarget.checked })}
            />
          </Group>
          <ImportResultPanel result={result} />
          <Group justify="flex-end">
            <Button data-testid="tools-actions-437" variant="default" onClick={() => setMode(null)}>
              Close
            </Button>
            <Button data-testid="tools-actions-440" onClick={runOpenApiImport} loading={busy}>
              {openapi.dryRun ? 'Preview' : 'Import'}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
