import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Select,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Ban, RefreshCw, ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardPage } from '@/components/dashboard/dashboard-surface';
import {
  blockMetricIp,
  fetchMetricEvents,
  fetchMetricsIps,
  fetchMetricsOverview,
  fetchMetricsRoutes,
  fetchMetricsSecurity,
  fetchMetricsSuspicious,
  METRIC_SERVICES,
  type MetricService,
  type MetricsQuery,
  type MetricsTotals,
} from '@/features/admin/metrics/api';

const number = new Intl.NumberFormat();

function fmt(value: number | undefined): string {
  return number.format(value ?? 0);
}

function pct(value: number | undefined): string {
  return `${(value ?? 0).toFixed(1)}%`;
}

function delta(current: number, previous: number): { label: string; color: string } {
  if (!previous) return { label: '—', color: 'dimmed' };
  const change = ((current - previous) / previous) * 100;
  return {
    label: `${change >= 0 ? '+' : ''}${change.toFixed(1)}% vs previous`,
    color: change > 25 ? 'orange' : 'teal',
  };
}

function Stat({
  label,
  value,
  hint,
  testId,
}: {
  label: string;
  value: string;
  hint?: { label: string; color: string };
  testId: string;
}) {
  return (
    <Card withBorder padding="md" data-testid={testId}>
      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
        {label}
      </Text>
      <Title order={3} mt={4}>
        {value}
      </Title>
      {hint ? (
        <Text size="xs" c={hint.color} mt={4}>
          {hint.label}
        </Text>
      ) : null}
    </Card>
  );
}

function Kpis({ totals, previous }: { totals: MetricsTotals; previous: MetricsTotals }) {
  return (
    <SimpleGrid cols={{ base: 1, sm: 2, lg: 5 }} spacing="md" data-testid="metrics-kpis">
      <Stat
        label="Requests"
        value={fmt(totals.requests)}
        hint={delta(totals.requests, previous.requests)}
        testId="metrics-requests"
      />
      <Stat
        label="5xx error rate"
        value={pct(totals.errorRate)}
        hint={{
          label: `${fmt(totals.errors)} server errors`,
          color: totals.errors ? 'red' : 'dimmed',
        }}
        testId="metrics-error-rate"
      />
      <Stat
        label="P95 latency"
        value={`${fmt(totals.p95Ms)} ms`}
        hint={{ label: `avg ${fmt(totals.avgMs)} ms`, color: 'dimmed' }}
        testId="metrics-p95"
      />
      <Stat
        label="Unique IPs"
        value={fmt(totals.uniqueIps)}
        hint={delta(totals.uniqueIps, previous.uniqueIps)}
        testId="metrics-ips"
      />
      <Stat
        label="Unique users"
        value={fmt(totals.uniqueUsers)}
        hint={delta(totals.uniqueUsers, previous.uniqueUsers)}
        testId="metrics-users"
      />
    </SimpleGrid>
  );
}

function RowsTable({
  headers,
  rows,
  testId,
  empty = 'No data for this period.',
}: {
  headers: string[];
  rows: React.ReactNode[][];
  testId: string;
  empty?: string;
}) {
  return (
    <Table.ScrollContainer minWidth={560}>
      <Table striped highlightOnHover data-testid={testId}>
        <Table.Thead>
          <Table.Tr>
            {headers.map((header, index) => (
              <Table.Th key={header} ta={index === 0 ? 'left' : 'right'}>
                {header}
              </Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.length === 0 ? (
            <Table.Tr>
              <Table.Td colSpan={headers.length}>
                <Text size="sm" c="dimmed">
                  {empty}
                </Text>
              </Table.Td>
            </Table.Tr>
          ) : (
            rows.map((row, index) => (
              <Table.Tr key={`${testId}-${index}`}>
                {row.map((cell, cellIndex) => (
                  <Table.Td
                    key={`${testId}-${index}-${cellIndex}`}
                    ta={cellIndex === 0 ? 'left' : 'right'}
                  >
                    {cell}
                  </Table.Td>
                ))}
              </Table.Tr>
            ))
          )}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

export function ApiMetricsPage() {
  const queryClient = useQueryClient();
  const [service, setService] = useState<MetricService>('rxsoft');
  const [hours, setHours] = useState('24');
  const [eventPage, setEventPage] = useState(1);

  const query: MetricsQuery = useMemo(() => {
    const to = new Date();
    const from = new Date(to.getTime() - Number(hours) * 60 * 60 * 1000);
    return { service, from: from.toISOString(), to: to.toISOString(), interval: 'hour' };
  }, [service, hours]);

  const overview = useQuery({
    queryKey: ['metrics-overview', service, hours],
    queryFn: () => fetchMetricsOverview(query),
  });
  const routes = useQuery({
    queryKey: ['metrics-routes', service, hours],
    queryFn: () => fetchMetricsRoutes(query),
  });
  const ips = useQuery({
    queryKey: ['metrics-ips', service, hours],
    queryFn: () => fetchMetricsIps(query),
  });
  const suspicious = useQuery({
    queryKey: ['metrics-suspicious', service, hours],
    queryFn: () => fetchMetricsSuspicious(query),
  });
  const security = useQuery({
    queryKey: ['metrics-security', service],
    queryFn: () => fetchMetricsSecurity(service),
  });
  const events = useQuery({
    queryKey: ['metrics-events', service, hours, eventPage],
    queryFn: () => fetchMetricEvents({ ...query, page: eventPage, limit: 25 }),
  });

  const block = useMutation({
    mutationFn: ({ ip, note }: { ip: string; note?: string }) => blockMetricIp(ip, note),
    onSuccess: (_data, variables) => {
      notifications.show({
        title: 'IP blocked',
        message: `${variables.ip} is now blocked by the central rate-limit rules.`,
        color: 'teal',
      });
      void queryClient.invalidateQueries({ queryKey: ['metrics-ips', service] });
      void queryClient.invalidateQueries({ queryKey: ['metrics-suspicious', service] });
      void queryClient.invalidateQueries({ queryKey: ['metrics-security', service] });
    },
    onError: () => {
      notifications.show({
        title: 'Block failed',
        message: 'Could not add the IP rule.',
        color: 'red',
      });
    },
  });

  const totals = overview.data?.totals;
  const previous = overview.data?.previous;
  const loading = overview.isLoading;

  return (
    <DashboardPage testId="api-metrics-page">
      <Stack gap="lg">
        <Group justify="space-between" align="flex-end" wrap="wrap">
          <Stack gap={2}>
            <Group gap="xs">
              <ShieldAlert size={22} />
              <Title order={2}>API metrics & security</Title>
            </Group>
            <Text size="sm" c="dimmed">
              Per-endpoint traffic, errors and latency for every service, with suspected
              scraping/DoS traffic and one-click IP blocks.
            </Text>
          </Stack>
          <Group gap="sm" wrap="wrap">
            <Select
              value={service}
              onChange={(value) => {
                setService((value as MetricService) ?? 'rxsoft');
                setEventPage(1);
              }}
              data={METRIC_SERVICES.map((value) => ({ value, label: value }))}
              w={160}
              data-testid="metrics-service"
            />
            <SegmentedControl
              value={hours}
              onChange={(value) => {
                setHours(value);
                setEventPage(1);
              }}
              data={[
                { label: '1h', value: '1' },
                { label: '24h', value: '24' },
                { label: '7d', value: '168' },
              ]}
              data-testid="metrics-range"
            />
            <Button
              variant="light"
              leftSection={<RefreshCw size={14} />}
              onClick={() => {
                void overview.refetch();
                void routes.refetch();
                void ips.refetch();
                void suspicious.refetch();
                void security.refetch();
                void events.refetch();
              }}
              data-testid="metrics-refresh"
            >
              Refresh
            </Button>
            <Button
              component={Link}
              to="/settings/rate-limits"
              variant="default"
              data-testid="metrics-throttle-link"
            >
              Throttle settings
            </Button>
          </Group>
        </Group>

        {overview.isError ? (
          <Alert color="red" title="Metrics unavailable" data-testid="metrics-error">
            The metrics collector could not be reached. Check rxsoft is running with MongoDB enabled
            and METRICS_ENABLED=true.
          </Alert>
        ) : null}

        <Card withBorder padding="sm" data-testid="metrics-security-summary">
          <Group justify="space-between" wrap="wrap">
            <Group gap="xs">
              <Badge color={security.data?.enabled ? 'orange' : 'gray'} variant="light">
                {security.data?.enabled ? 'Throttling on' : 'Throttling off'}
              </Badge>
              <Text size="sm">
                {security.data
                  ? `${security.data.maxRequests} req / ${Math.round(security.data.windowMs / 1000)}s per IP`
                  : 'Loading rules…'}
              </Text>
            </Group>
            <Group gap="xs">
              <Text size="xs" c="dimmed">
                {security.data?.rules.length ?? 0} IP rule(s)
              </Text>
              <Text size="xs" c="dimmed">
                {suspicious.data?.length ?? 0} suspicious IP(s)
              </Text>
            </Group>
          </Group>
        </Card>

        {loading || !totals || !previous ? (
          <Group justify="center" py="xl">
            <Loader data-testid="metrics-loading" />
          </Group>
        ) : (
          <>
            <Kpis totals={totals} previous={previous} />

            <Card withBorder padding="md" data-testid="metrics-chart-card">
              <Title order={4}>Traffic</Title>
              <Text size="sm" c="dimmed" mb="sm">
                Requests and errors per hour.
              </Text>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={overview.data?.series ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e9ecef" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={44} />
                  <ChartTooltip />
                  <Area
                    type="monotone"
                    dataKey="requests"
                    name="Requests"
                    stroke="#1c7ed6"
                    fill="#1c7ed6"
                    fillOpacity={0.15}
                  />
                  <Area
                    type="monotone"
                    dataKey="errors"
                    name="5xx errors"
                    stroke="#fa5252"
                    fill="#fa5252"
                    fillOpacity={0.12}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </Card>

            <Tabs defaultValue="routes" data-testid="metrics-tabs">
              <Tabs.List>
                <Tabs.Tab value="routes">Top routes</Tabs.Tab>
                <Tabs.Tab value="ips">Top IPs</Tabs.Tab>
                <Tabs.Tab value="suspicious">Suspicious</Tabs.Tab>
                <Tabs.Tab value="events">Raw events</Tabs.Tab>
              </Tabs.List>

              <Tabs.Panel value="routes" pt="md">
                <Card withBorder padding="md" data-testid="metrics-routes">
                  <RowsTable
                    headers={['Route', 'Requests', '5xx', 'Error %', 'Avg ms', 'P95 ms']}
                    testId="metrics-routes-table"
                    rows={(routes.data ?? []).map((row) => [
                      <Text size="xs" ff="monospace">
                        {row.method} {row.route}
                      </Text>,
                      fmt(row.requests),
                      fmt(row.errors),
                      pct(row.requests ? (row.errors / row.requests) * 100 : 0),
                      fmt(row.avgMs),
                      fmt(row.p95Ms),
                    ])}
                  />
                </Card>
              </Tabs.Panel>

              <Tabs.Panel value="ips" pt="md">
                <Card withBorder padding="md" data-testid="metrics-ips-panel">
                  <RowsTable
                    headers={['IP', 'Requests', '5xx', 'Routes', 'Last seen', '']}
                    testId="metrics-ips-table"
                    rows={(ips.data ?? []).map((row) => [
                      <Text size="xs" ff="monospace">
                        {row.ip}
                      </Text>,
                      fmt(row.requests),
                      fmt(row.errors),
                      fmt(row.distinctRoutes),
                      new Date(row.lastSeen).toLocaleString(),
                      <Button
                        size="compact-xs"
                        color="red"
                        variant="light"
                        leftSection={<Ban size={12} />}
                        loading={block.isPending && block.variables?.ip === row.ip}
                        onClick={() =>
                          block.mutate({ ip: row.ip, note: 'Blocked from API metrics' })
                        }
                        data-testid={`metrics-block-${row.ip}`}
                      >
                        Block
                      </Button>,
                    ])}
                  />
                </Card>
              </Tabs.Panel>

              <Tabs.Panel value="suspicious" pt="md">
                <Card withBorder padding="md" data-testid="metrics-suspicious-panel">
                  <RowsTable
                    headers={['IP', 'Requests/min', 'Routes', 'Reasons', '']}
                    testId="metrics-suspicious-table"
                    empty="No suspicious traffic detected in this period."
                    rows={(suspicious.data ?? []).map((row) => [
                      <Text size="xs" ff="monospace">
                        {row.ip}
                      </Text>,
                      `${row.perMinute ?? 0}/min`,
                      fmt(row.distinctRoutes),
                      <Text size="xs">{(row.reasons ?? []).join(', ')}</Text>,
                      <Button
                        size="compact-xs"
                        color="red"
                        variant="light"
                        leftSection={<Ban size={12} />}
                        onClick={() =>
                          block.mutate({ ip: row.ip, note: 'Blocked from suspicious traffic' })
                        }
                        data-testid={`metrics-block-suspicious-${row.ip}`}
                      >
                        Block
                      </Button>,
                    ])}
                  />
                </Card>
              </Tabs.Panel>

              <Tabs.Panel value="events" pt="md">
                <Card withBorder padding="md" data-testid="metrics-events-panel">
                  <Group justify="space-between" mb="sm">
                    <Title order={5}>Recent requests</Title>
                    <Group gap="xs">
                      <Button
                        size="compact-sm"
                        variant="default"
                        disabled={eventPage <= 1}
                        onClick={() => setEventPage((page) => Math.max(1, page - 1))}
                      >
                        Previous
                      </Button>
                      <Text size="xs" c="dimmed">
                        Page {events.data?.meta.page ?? 1} of {events.data?.meta.totalPages || 1}
                      </Text>
                      <Button
                        size="compact-sm"
                        variant="default"
                        disabled={
                          !events.data ||
                          (events.data.meta.page ?? 1) >= (events.data.meta.totalPages || 1)
                        }
                        onClick={() => setEventPage((page) => page + 1)}
                      >
                        Next
                      </Button>
                    </Group>
                  </Group>
                  <RowsTable
                    headers={['Time', 'Request', 'Status', 'ms', 'IP', 'User']}
                    testId="metrics-events-table"
                    rows={(events.data?.data ?? []).map((row) => [
                      new Date(row.ts).toLocaleTimeString(),
                      <Text size="xs" ff="monospace">
                        {row.method} {row.route}
                      </Text>,
                      <Badge
                        size="xs"
                        color={
                          row.statusCode >= 500 ? 'red' : row.statusCode >= 400 ? 'orange' : 'teal'
                        }
                        variant="light"
                      >
                        {row.statusCode}
                      </Badge>,
                      fmt(row.durationMs),
                      row.ip ?? '—',
                      row.username ?? row.userId ?? '—',
                    ])}
                  />
                </Card>
              </Tabs.Panel>
            </Tabs>
          </>
        )}
      </Stack>
    </DashboardPage>
  );
}
