import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Progress,
  ScrollArea,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useQuery } from '@tanstack/react-query';
import { Download, RefreshCw } from 'lucide-react';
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
import { DashboardCard, DashboardPage } from '@/components/dashboard/dashboard-surface';
import {
  downloadEventsCsv,
  fetchDevices,
  fetchEvents,
  fetchLive,
  fetchOverview,
  fetchPages,
  fetchReferrers,
  fetchUsage,
  type AnalyticsQuery,
  type AnalyticsSite,
  type AnalyticsTotals,
} from './api';

const numberFormat = new Intl.NumberFormat();

function formatNumber(value: number | undefined): string {
  return numberFormat.format(value ?? 0);
}

function formatDuration(ms: number | undefined): string {
  if (!ms || ms <= 0) {
    return '0s';
  }
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}m ${remainder}s`;
}

function delta(current: number, previous: number): { label: string; color: string } {
  if (!previous) {
    return { label: '—', color: 'dimmed' };
  }
  const change = ((current - previous) / previous) * 100;
  const sign = change > 0 ? '+' : '';
  return {
    label: `${sign}${change.toFixed(1)}% vs previous`,
    color: change >= 0 ? 'teal' : 'red',
  };
}

function StatCard({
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

function SimpleTable({
  headers,
  rows,
  testId,
  empty = 'No data for this period.',
}: {
  headers: string[];
  rows: (string | number)[][];
  testId: string;
  empty?: string;
}) {
  return (
    <ScrollArea type="auto">
      <Table striped highlightOnHover miw={420} data-testid={testId}>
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
            rows.map((row, rowIndex) => (
              <Table.Tr key={`${testId}-${rowIndex}`}>
                {row.map((cell, cellIndex) => (
                  <Table.Td
                    key={`${testId}-${rowIndex}-${cellIndex}`}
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
    </ScrollArea>
  );
}

function TrendChart({ data }: { data: { date: string; pageviews: number; visitors: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e9ecef" />
        <XAxis dataKey="date" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 12 }} tickLine={false} axisLine={false} width={40} />
        <ChartTooltip />
        <Area
          type="monotone"
          dataKey="pageviews"
          name="Pageviews"
          stroke="#1c7ed6"
          fill="#1c7ed6"
          fillOpacity={0.15}
          strokeWidth={2}
        />
        <Area
          type="monotone"
          dataKey="visitors"
          name="Visitors"
          stroke="#12b886"
          fill="#12b886"
          fillOpacity={0.1}
          strokeWidth={2}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function TotalsGrid({ totals, previous }: { totals: AnalyticsTotals; previous: AnalyticsTotals }) {
  return (
    <SimpleGrid cols={{ base: 1, sm: 2, lg: 5 }} spacing="md" data-testid="analytics-kpi-grid">
      <StatCard
        label="Visits"
        value={formatNumber(totals.sessions)}
        hint={delta(totals.sessions, previous.sessions)}
        testId="analytics-kpi-sessions"
      />
      <StatCard
        label="Pageviews"
        value={formatNumber(totals.pageviews)}
        hint={delta(totals.pageviews, previous.pageviews)}
        testId="analytics-kpi-pageviews"
      />
      <StatCard
        label="Unique visitors"
        value={formatNumber(totals.visitors)}
        hint={delta(totals.visitors, previous.visitors)}
        testId="analytics-kpi-visitors"
      />
      <StatCard
        label="Bounce rate"
        value={`${totals.bounceRate}%`}
        hint={{ label: `${totals.bounces} single-page visits`, color: 'dimmed' }}
        testId="analytics-kpi-bounce"
      />
      <StatCard
        label="Avg. time on page"
        value={formatDuration(totals.avgDurationMs)}
        hint={delta(totals.avgDurationMs, previous.avgDurationMs)}
        testId="analytics-kpi-duration"
      />
    </SimpleGrid>
  );
}

export function EhealthwaresAnalyticsPage() {
  const [site, setSite] = useState<AnalyticsSite>('website');
  const [days, setDays] = useState('30');
  const [eventPage, setEventPage] = useState(1);

  const query: AnalyticsQuery = useMemo(() => {
    const to = new Date();
    const from = new Date(to.getTime() - Number(days) * 24 * 60 * 60 * 1000);
    return { site, from: from.toISOString(), to: to.toISOString(), interval: 'day' };
  }, [site, days]);

  const overview = useQuery({
    queryKey: ['analytics-overview', site, days],
    queryFn: () => fetchOverview(query),
  });
  const pages = useQuery({
    queryKey: ['analytics-pages', site, days],
    queryFn: () => fetchPages(query),
  });
  const referrers = useQuery({
    queryKey: ['analytics-referrers', site, days],
    queryFn: () => fetchReferrers(query),
  });
  const devices = useQuery({
    queryKey: ['analytics-devices', site, days],
    queryFn: () => fetchDevices(query),
  });
  const live = useQuery({
    queryKey: ['analytics-live', site],
    queryFn: () => fetchLive(site),
    refetchInterval: 30_000,
  });
  const usage = useQuery({
    queryKey: ['analytics-usage', days],
    queryFn: () => fetchUsage({ ...query, site: 'admin' }),
    enabled: site === 'admin',
  });
  const events = useQuery({
    queryKey: ['analytics-events', site, days, eventPage],
    queryFn: () => fetchEvents({ ...query, page: eventPage, limit: 25 }),
  });

  const loading = overview.isLoading;
  const failed = overview.isError;

  const exportCsv = async () => {
    try {
      const blob = await downloadEventsCsv(query);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `visit-analytics-${site}-${days}d.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      notifications.show({
        title: 'Export failed',
        message: 'The analytics export could not be generated.',
        color: 'red',
      });
    }
  };

  const totals = overview.data?.totals;
  const previous = overview.data?.previous;

  return (
    <DashboardPage testId="ehealthwares-analytics-page">
      <Stack gap="lg">
        <Group justify="space-between" align="flex-end" wrap="wrap">
          <Stack gap={2}>
            <Title order={2}>Website analytics</Title>
            <Text size="sm" c="dimmed">
              Visits to the eHealthwares website and the admin app, with user, organisation and
              module attribution.
            </Text>
          </Stack>
          <Group gap="sm" wrap="wrap">
            <SegmentedControl
              value={site}
              onChange={(value) => {
                setSite(value as AnalyticsSite);
                setEventPage(1);
              }}
              data={[
                { label: 'Website', value: 'website' },
                { label: 'Admin app', value: 'admin' },
              ]}
              data-testid="analytics-site-switch"
            />
            <SegmentedControl
              value={days}
              onChange={(value) => {
                setDays(value);
                setEventPage(1);
              }}
              data={[
                { label: '7 days', value: '7' },
                { label: '30 days', value: '30' },
                { label: '90 days', value: '90' },
              ]}
              data-testid="analytics-range-switch"
            />
            <Button
              variant="light"
              leftSection={<RefreshCw size={14} />}
              onClick={() => {
                void overview.refetch();
                void pages.refetch();
                void referrers.refetch();
                void devices.refetch();
                void live.refetch();
                void events.refetch();
                if (site === 'admin') {
                  void usage.refetch();
                }
              }}
              data-testid="analytics-refresh"
            >
              Refresh
            </Button>
            <Button
              variant="default"
              leftSection={<Download size={14} />}
              onClick={() => void exportCsv()}
              data-testid="analytics-export-csv"
            >
              Export CSV
            </Button>
          </Group>
        </Group>

        {failed ? (
          <Alert color="red" title="Analytics unavailable" data-testid="analytics-error">
            The collector could not be reached. Check that rxsoft is running with MongoDB enabled
            and ANALYTICS_ENABLED is not false.
          </Alert>
        ) : null}

        {loading || !totals || !previous ? (
          <Group justify="center" py="xl">
            <Loader data-testid="analytics-loading" />
          </Group>
        ) : (
          <>
            <Card withBorder padding="sm" data-testid="analytics-live">
              <Group justify="space-between">
                <Group gap="xs">
                  <Badge color="green" variant="dot">
                    Live now
                  </Badge>
                  <Text size="sm" fw={600} data-testid="analytics-live-count">
                    {live.data?.count ?? 0} active in the last 5 minutes
                  </Text>
                </Group>
                <Text size="xs" c="dimmed">
                  {live.data?.visitors?.[0]?.lastPath
                    ? `Most recent: ${live.data.visitors[0].lastPath}`
                    : 'Waiting for traffic'}
                </Text>
              </Group>
            </Card>

            <TotalsGrid totals={totals} previous={previous} />

            <DashboardCard padding="md" testId="analytics-trend-card">
              <Stack gap={4}>
                <Title order={4}>Traffic overview</Title>
                <Text size="sm" c="dimmed">
                  Pageviews and unique visitors per day.
                </Text>
              </Stack>
              <div style={{ paddingTop: 16 }}>
                <TrendChart data={overview.data?.series ?? []} />
              </div>
            </DashboardCard>

            <Tabs defaultValue="content" data-testid="analytics-tabs">
              <Tabs.List>
                <Tabs.Tab value="content">Pages & sources</Tabs.Tab>
                <Tabs.Tab value="devices">Devices & countries</Tabs.Tab>
                {site === 'admin' ? <Tabs.Tab value="usage">App usage</Tabs.Tab> : null}
                <Tabs.Tab value="events">Raw events</Tabs.Tab>
              </Tabs.List>

              <Tabs.Panel value="content" pt="md">
                <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
                  <Card withBorder padding="md" data-testid="analytics-top-pages">
                    <Title order={5} mb="sm">
                      Top pages
                    </Title>
                    <SimpleTable
                      headers={['Page', 'Views', 'Visitors']}
                      testId="analytics-top-pages-table"
                      rows={(pages.data ?? []).map((row) => [
                        row.path,
                        formatNumber(row.views),
                        formatNumber(row.visitors),
                      ])}
                    />
                  </Card>
                  <Card withBorder padding="md" data-testid="analytics-referrers">
                    <Title order={5} mb="sm">
                      Traffic sources
                    </Title>
                    <SimpleTable
                      headers={['Source', 'Visits', 'Visitors']}
                      testId="analytics-referrers-table"
                      rows={(referrers.data ?? []).map((row) => [
                        row.source,
                        formatNumber(row.visits),
                        formatNumber(row.visitors),
                      ])}
                    />
                  </Card>
                </SimpleGrid>
              </Tabs.Panel>

              <Tabs.Panel value="devices" pt="md">
                <SimpleGrid cols={{ base: 1, lg: 3 }} spacing="md">
                  <Card withBorder padding="md" data-testid="analytics-device-types">
                    <Title order={5} mb="sm">
                      Devices
                    </Title>
                    <SimpleTable
                      headers={['Device', 'Visits']}
                      testId="analytics-device-types-table"
                      rows={(devices.data?.types ?? []).map((row) => [
                        row.key,
                        formatNumber(row.visits),
                      ])}
                    />
                  </Card>
                  <Card withBorder padding="md" data-testid="analytics-browsers">
                    <Title order={5} mb="sm">
                      Browsers
                    </Title>
                    <SimpleTable
                      headers={['Browser', 'Visits']}
                      testId="analytics-browsers-table"
                      rows={(devices.data?.browsers ?? []).map((row) => [
                        row.key,
                        formatNumber(row.visits),
                      ])}
                    />
                  </Card>
                  <Card withBorder padding="md" data-testid="analytics-countries">
                    <Title order={5} mb="sm">
                      Countries
                    </Title>
                    <SimpleTable
                      headers={['Country', 'Visits']}
                      testId="analytics-countries-table"
                      rows={(devices.data?.countries ?? []).map((row) => [
                        row.key,
                        formatNumber(row.visits),
                      ])}
                    />
                  </Card>
                </SimpleGrid>
              </Tabs.Panel>

              {site === 'admin' ? (
                <Tabs.Panel value="usage" pt="md">
                  <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
                    <Card withBorder padding="md" data-testid="analytics-usage-modules">
                      <Title order={5} mb="sm">
                        Modules used
                      </Title>
                      <SimpleTable
                        headers={['Module', 'Views', 'Visitors']}
                        testId="analytics-usage-modules-table"
                        rows={(usage.data?.modules ?? []).map((row) => [
                          row.key,
                          formatNumber(row.visits),
                          formatNumber(row.visitors),
                        ])}
                      />
                    </Card>
                    <Card withBorder padding="md" data-testid="analytics-usage-users">
                      <Title order={5} mb="sm">
                        Active users
                      </Title>
                      <SimpleTable
                        headers={['User', 'Pageviews']}
                        testId="analytics-usage-users-table"
                        rows={(usage.data?.users ?? []).map((row) => [
                          row.username ?? row.userId ?? 'Unknown',
                          formatNumber(row.views),
                        ])}
                      />
                    </Card>
                    <Card withBorder padding="md" data-testid="analytics-usage-routes">
                      <Title order={5} mb="sm">
                        Top routes
                      </Title>
                      <SimpleTable
                        headers={['Route', 'Views', 'Visitors']}
                        testId="analytics-usage-routes-table"
                        rows={(usage.data?.routes ?? []).map((row) => [
                          row.path,
                          formatNumber(row.views),
                          formatNumber(row.visitors),
                        ])}
                      />
                    </Card>
                    <Card withBorder padding="md" data-testid="analytics-usage-orgs">
                      <Title order={5} mb="sm">
                        Organisations
                      </Title>
                      <SimpleTable
                        headers={['Organisation', 'Views']}
                        testId="analytics-usage-orgs-table"
                        rows={(usage.data?.organisations ?? []).map((row) => [
                          row.key,
                          formatNumber(row.visits),
                        ])}
                      />
                    </Card>
                  </SimpleGrid>
                </Tabs.Panel>
              ) : null}

              <Tabs.Panel value="events" pt="md">
                <Card withBorder padding="md" data-testid="analytics-events">
                  <Group justify="space-between" mb="sm">
                    <Title order={5}>Recent events</Title>
                    <Group gap="xs">
                      <Button
                        size="compact-sm"
                        variant="default"
                        disabled={eventPage <= 1}
                        onClick={() => setEventPage((page) => Math.max(1, page - 1))}
                        data-testid="analytics-events-prev"
                      >
                        Previous
                      </Button>
                      <Text size="xs" c="dimmed" data-testid="analytics-events-page">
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
                        data-testid="analytics-events-next"
                      >
                        Next
                      </Button>
                    </Group>
                  </Group>
                  <SimpleTable
                    headers={['Time', 'Type', 'Path', 'IP', 'User']}
                    testId="analytics-events-table"
                    rows={(events.data?.data ?? []).map((row) => [
                      new Date(row.ts).toLocaleString(),
                      row.type,
                      row.path,
                      row.ip ?? '—',
                      row.username ?? row.userId ?? '—',
                    ])}
                  />
                </Card>
              </Tabs.Panel>
            </Tabs>
          </>
        )}

        {!loading && overview.data?.series?.length ? (
          <Card withBorder padding="md" data-testid="analytics-progress-card">
            <Title order={5} mb="sm">
              Daily share
            </Title>
            <Stack gap="xs">
              {overview.data.series.slice(-7).map((point) => {
                const max = Math.max(...overview.data.series.map((p) => p.pageviews), 1);
                return (
                  <Group key={point.date} gap="sm" wrap="nowrap">
                    <Text size="xs" w={90}>
                      {point.date}
                    </Text>
                    <Progress style={{ flex: 1 }} value={(point.pageviews / max) * 100} size="sm" />
                    <Text size="xs" w={60} ta="right">
                      {formatNumber(point.pageviews)}
                    </Text>
                  </Group>
                );
              })}
            </Stack>
          </Card>
        ) : null}
      </Stack>
    </DashboardPage>
  );
}
