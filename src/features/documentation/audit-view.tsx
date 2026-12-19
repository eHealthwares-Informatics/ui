import {
  Badge,
  Box,
  Button,
  Grid,
  Group,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import type { AuditQuery } from './api';
import { Icon } from './icons';
import { sanitizeHtml } from './shared';
import type { AuditEvent, ReportsData } from './types';
import styles from './documentation.module.css';

type AuditViewProps = {
  events: AuditEvent[];
  filters: AuditQuery;
  onFiltersChange: (next: AuditQuery) => void;
  stats: ReportsData['stats'] | undefined;
  onExport: () => void;
  loading?: boolean;
};

export function AuditView({
  events,
  filters,
  onFiltersChange,
  stats,
  onExport,
  loading,
}: AuditViewProps) {
  const update = (patch: Partial<AuditQuery>) => onFiltersChange({ ...filters, ...patch });

  return (
    <Stack gap="lg">
      <Box>
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.08em' }}>
          System of record
        </Text>
        <Title order={2}>Audit trail</Title>
        <Text size="sm" c="dimmed" maw={720} mt={4}>
          Every action is attributable, time-stamped, and retained. Audit records are immutable;
          corrections are recorded as additional events and cannot overwrite prior entries.
        </Text>
      </Box>

      <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="sm">
        <Paper withBorder radius="md" p="md">
          <Text fw={700} fz="xl">
            {stats?.controlledRecords ?? 0}
          </Text>
          <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
            Controlled records in Building 04
          </Text>
        </Paper>
        <Paper withBorder radius="md" p="md">
          <Text fw={700} fz="xl">
            {(stats?.auditActionsThisMonth ?? 0).toLocaleString('en-US')}
          </Text>
          <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
            Actions this month — February 2025
          </Text>
        </Paper>
        <Paper withBorder radius="md" p="md">
          <Text fw={700} fz="xl">
            {stats?.pendingSignatures ?? 0}
          </Text>
          <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
            Pending signatures across 7 workflows
          </Text>
        </Paper>
        <Paper withBorder radius="md" p="md">
          <Text fw={700} fz="xl" c="red.6">
            {stats?.overdueReviews ?? 0}
          </Text>
          <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
            Overdue reviews — escalation notified
          </Text>
        </Paper>
      </SimpleGrid>

      <Paper withBorder radius="md" p="md">
        <Group gap="sm" wrap="wrap" align="flex-end">
          <Select
            label="Date range"
            size="xs"
            value={filters.range ?? 'february-2025'}
            onChange={(value) => update({ range: value ?? 'february-2025' })}
            data={[
              { value: 'february-2025', label: 'February 2025' },
              { value: 'last-7-days', label: 'Last 7 days' },
              { value: 'last-24-hours', label: 'Last 24 hours' },
              { value: 'all', label: 'All dates' },
            ]}
            allowDeselect={false}
            data-testid="audit-range"
            w={170}
          />
          <Select
            label="User"
            size="xs"
            value={filters.user ?? 'all'}
            onChange={(value) => update({ user: value ?? 'all' })}
            data={[
              { value: 'all', label: 'All users' },
              { value: 'Maya Chen', label: 'Maya Chen' },
              { value: 'Luis Novak', label: 'Luis Novak' },
              { value: 'L. Novak', label: 'L. Novak' },
              { value: 'D. Okoye', label: 'D. Okoye' },
              { value: 'A. Rahman', label: 'A. Rahman' },
              { value: 'R. Patel', label: 'R. Patel' },
              { value: 'System', label: 'System' },
            ]}
            allowDeselect={false}
            data-testid="audit-user"
            w={160}
          />
          <Select
            label="Role"
            size="xs"
            value={filters.role ?? 'all'}
            onChange={(value) => update({ role: value ?? 'all' })}
            data={[
              { value: 'all', label: 'All roles' },
              { value: 'QA Administrator', label: 'QA Administrator' },
              { value: 'Manufacturing SME', label: 'Manufacturing SME' },
              { value: 'Engineering SME', label: 'Engineering SME' },
              { value: 'QA Director', label: 'QA Director' },
              { value: 'Workflow engine', label: 'Workflow engine' },
              { value: 'Scheduler', label: 'Scheduler' },
            ]}
            allowDeselect={false}
            data-testid="audit-role"
            w={180}
          />
          <Select
            label="Action"
            size="xs"
            value={filters.action ?? 'all'}
            onChange={(value) => update({ action: value ?? 'all' })}
            data={[
              { value: 'all', label: 'All actions' },
              { value: 'Electronic signature applied', label: 'Electronic signature applied' },
              {
                value: 'Electronic signature attempt failed',
                label: 'Electronic signature attempt failed',
              },
              { value: 'Version created', label: 'Version created' },
              { value: 'Draft content modified', label: 'Draft content modified' },
              { value: 'Comment added', label: 'Comment added' },
              { value: 'Parallel review gate opened', label: 'Parallel review gate opened' },
              { value: 'Review request sent', label: 'Review request sent' },
              { value: 'Review escalated', label: 'Review escalated' },
              { value: 'Record created', label: 'Record created' },
            ]}
            allowDeselect={false}
            data-testid="audit-action"
            w={240}
          />
          <TextInput
            label="Record ID"
            size="xs"
            placeholder="Record ID…"
            value={filters.recordId ?? ''}
            onChange={(event) => update({ recordId: event.currentTarget.value })}
            data-testid="audit-record"
            w={160}
          />
          <Button
            size="xs"
            variant={filters.signatureOnly === 'true' ? 'filled' : 'default'}
            leftSection={<Icon name="i-stamp" style={{ width: 12, height: 12 }} />}
            onClick={() =>
              update({ signatureOnly: filters.signatureOnly === 'true' ? 'false' : 'true' })
            }
            data-testid="audit-signature-only"
          >
            Electronic signature events only
          </Button>
          <Button
            size="xs"
            variant="default"
            leftSection={<Icon name="i-download" />}
            onClick={onExport}
            ml="auto"
            data-testid="audit-export"
          >
            Export audit report
          </Button>
        </Group>
      </Paper>

      <Stack gap="xs" aria-live="polite" aria-busy={loading}>
        {loading ? (
          <Text size="sm" c="dimmed">
            Loading audit events…
          </Text>
        ) : null}
        {!loading && events.length === 0 ? (
          <Paper withBorder radius="md" p="md">
            <Text size="sm" c="dimmed">
              No audit events match the selected filters.
            </Text>
          </Paper>
        ) : null}
        {events.map((event) => (
          <Paper
            key={event.id}
            withBorder
            radius="md"
            p="md"
            data-testid={`audit-event-${event.id}`}
          >
            <Grid align="flex-start">
              <Grid.Col span={{ base: 12, md: 3 }}>
                <Text size="xs" ff="monospace" fw={600}>
                  {event.ts}
                </Text>
                <Text size="xs" c="dimmed">
                  {event.user} · {event.role}
                </Text>
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 7 }}>
                <Text size="sm" fw={600}>
                  {event.action}
                </Text>
                <Box
                  className={`${styles.richContent} ${styles.auditDetail}`}
                  mt={4}
                  dangerouslySetInnerHTML={sanitizeHtml(
                    `<span class="was">${event.detail}</span><br>Record: ${event.record}<br>Reason: ${event.reason}`
                  )}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, md: 2 }}>
                <Text size="xs" c="dimmed" ff="monospace" ta={{ base: 'left', md: 'right' }}>
                  {event.id}
                </Text>
                {event.signature ? (
                  <Badge
                    color="green"
                    variant="light"
                    size="xs"
                    mt={4}
                    leftSection={<Icon name="i-stamp" style={{ width: 11, height: 11 }} />}
                  >
                    Signed
                  </Badge>
                ) : null}
              </Grid.Col>
            </Grid>
          </Paper>
        ))}
      </Stack>
    </Stack>
  );
}
