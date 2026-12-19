import {
  Badge,
  Box,
  Button,
  Card,
  Grid,
  Group,
  Paper,
  ScrollArea,
  Stack,
  Tabs,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { useEffect, useMemo, useRef } from 'react';
import { Icon } from './icons';
import { sanitizeHtml } from './shared';
import type { DocumentCompare, DocumentDetail } from './types';
import styles from './documentation.module.css';

export type CompareTab = 'text' | 'table' | 'format' | 'meta' | 'redline';

const TABS: Array<{ id: CompareTab; label: string }> = [
  { id: 'text', label: 'Text' },
  { id: 'table', label: 'Tables' },
  { id: 'format', label: 'Formatting' },
  { id: 'meta', label: 'Metadata' },
  { id: 'redline', label: 'Redline' },
];

type CompareViewProps = {
  compare: DocumentCompare | undefined;
  doc: DocumentDetail | undefined;
  activeTab: CompareTab;
  onTabChange: (tab: CompareTab) => void;
  selectedChangeId: string | null;
  onSelectChange: (id: string) => void;
  swapped: boolean;
  onSwap: () => void;
  onExport: () => void;
  onApprove: () => void;
  onBack?: () => void;
};

export function CompareView({
  compare,
  doc,
  activeTab,
  onTabChange,
  selectedChangeId,
  onSelectChange,
  swapped,
  onSwap,
  onExport,
  onApprove,
  onBack,
}: CompareViewProps) {
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);

  const visibleLedger = useMemo(() => {
    if (!compare) {
      return [];
    }
    if (activeTab === 'redline') {
      return compare.ledger;
    }
    return compare.ledger.filter((entry) => entry.kind === activeTab);
  }, [compare, activeTab]);

  useEffect(() => {
    if (!compare) {
      return;
    }
    const containers = [leftRef.current, rightRef.current];
    const all = activeTab === 'redline';
    containers.forEach((container) => {
      container?.querySelectorAll<HTMLElement>('.chg').forEach((element) => {
        const kind = element.getAttribute('data-kind');
        const dim = !(all || kind === activeTab || activeTab === 'text');
        element.style.opacity = dim ? '.35' : '';
      });
    });
  }, [activeTab, compare, swapped]);

  useEffect(() => {
    if (!selectedChangeId) {
      return;
    }
    const containers = [leftRef.current, rightRef.current];
    let first: HTMLElement | null = null;
    containers.forEach((container) => {
      container?.querySelectorAll<HTMLElement>('.chg').forEach((element) => {
        element.classList.remove('flash');
        if (element.getAttribute('data-chg') === selectedChangeId) {
          void element.offsetWidth;
          element.classList.add('flash');
          if (!first) {
            first = element;
          }
        }
      });
    });
    if (first) {
      (first as HTMLElement).scrollIntoView({
        block: 'center',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    }
  }, [selectedChangeId, swapped]);

  const firstPane = swapped ? compare?.right : compare?.left;
  const secondPane = swapped ? compare?.left : compare?.right;

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="sm">
        <Box>
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.08em' }}>
            Document control / Comparison
          </Text>
          <Title order={2}>Compare versions</Title>
        </Box>
        <Group gap="xs" wrap="wrap">
          {onBack ? (
            <Button variant="subtle" onClick={onBack} leftSection={<Icon name="i-arrow" />}>
              Back to documents
            </Button>
          ) : null}
          <Button variant="default" onClick={onSwap} data-testid="compare-swap">
            Swap sides
          </Button>
          <Button
            variant="default"
            leftSection={<Icon name="i-download" />}
            onClick={onExport}
            data-testid="compare-export"
          >
            Export comparison report
          </Button>
          <Button
            leftSection={<Icon name="i-check" />}
            onClick={onApprove}
            data-testid="compare-approve"
          >
            Approve comparison
          </Button>
        </Group>
      </Group>

      <Tabs value={activeTab} onChange={(value) => onTabChange((value ?? 'text') as CompareTab)}>
        <Tabs.List>
          {TABS.map((tab) => (
            <Tabs.Tab key={tab.id} value={tab.id} data-testid={`compare-tab-${tab.id}`}>
              {tab.label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>

      <Grid>
        <Grid.Col span={{ base: 12, md: 3 }}>
          <Paper withBorder radius="md" p="md">
            <Title order={5} mb="sm">
              Comparison set — {doc?.documentId ?? '—'}
            </Title>
            <Stack gap="xs">
              <Card
                withBorder
                radius="md"
                p="sm"
                bg="var(--app-blue-soft)"
                data-testid="compare-left-version"
              >
                <Group gap="xs" wrap="nowrap" align="flex-start">
                  <Icon name="i-doc" style={{ marginTop: 2 }} />
                  <Box>
                    <Text size="sm" fw={600} ff="monospace">
                      Left: {compare?.left.version ?? '—'}
                    </Text>
                    <Text size="xs" c="dimmed" ff="monospace">
                      {compare?.left.state ?? ''} / {doc?.createdBy ?? ''}
                    </Text>
                  </Box>
                </Group>
              </Card>
              <Card
                withBorder
                radius="md"
                p="sm"
                bg="var(--app-blue-soft)"
                data-testid="compare-right-version"
              >
                <Group gap="xs" wrap="nowrap" align="flex-start">
                  <Icon name="i-doc" style={{ marginTop: 2 }} />
                  <Box>
                    <Text size="sm" fw={600} ff="monospace">
                      Right: {compare?.right.version ?? '—'}
                    </Text>
                    <Text size="xs" c="dimmed" ff="monospace">
                      {compare?.right.state ?? ''} / {doc?.owner ?? ''}
                    </Text>
                  </Box>
                </Group>
              </Card>
            </Stack>

            <Box mt="md" pt="md" style={{ borderTop: '1px solid var(--app-line)' }}>
              <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs">
                Change summary
              </Text>
              <Stack gap={4}>
                <Group justify="space-between">
                  <Text size="xs" c="dimmed">
                    Text changes
                  </Text>
                  <Text size="xs" fw={600}>
                    {compare?.summary.textChanges ?? 0}
                  </Text>
                </Group>
                <Group justify="space-between">
                  <Text size="xs" c="dimmed">
                    Table changes
                  </Text>
                  <Text size="xs" fw={600}>
                    {compare?.summary.tableChanges ?? 0}
                  </Text>
                </Group>
                <Group justify="space-between">
                  <Text size="xs" c="dimmed">
                    Formatting changes
                  </Text>
                  <Text size="xs" fw={600}>
                    {compare?.summary.formattingChanges ?? 0}
                  </Text>
                </Group>
                <Group justify="space-between">
                  <Text size="xs" c="dimmed">
                    Metadata changes
                  </Text>
                  <Text size="xs" fw={600}>
                    {compare?.summary.metadataChanges ?? 0}
                  </Text>
                </Group>
                <Group justify="space-between">
                  <Text size="xs" c="dimmed">
                    Total change IDs
                  </Text>
                  <Text size="xs" fw={600}>
                    {compare?.summary.total ?? 0}
                  </Text>
                </Group>
              </Stack>
            </Box>

            <Box mt="md" pt="md" style={{ borderTop: '1px solid var(--app-line)' }}>
              <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs">
                Legend
              </Text>
              <Stack gap={4}>
                <Text size="xs">
                  <Badge color="green" variant="light" size="xs" mr={4}>
                    Inserted
                  </Badge>
                  inserted text
                </Text>
                <Text size="xs">
                  <Badge color="red" variant="light" size="xs" mr={4}>
                    Removed
                  </Badge>
                  removed text
                </Text>
                <Text size="xs">
                  <Badge color="yellow" variant="light" size="xs" mr={4}>
                    Changed
                  </Badge>
                  changed paragraph
                </Text>
              </Stack>
            </Box>
          </Paper>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 9 }}>
          {compare ? (
            <Grid>
              <Grid.Col span={{ base: 12, lg: 6 }}>
                <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
                  <Group
                    justify="space-between"
                    px="md"
                    py="sm"
                    style={{
                      borderBottom: '1px solid var(--app-line)',
                      background: 'var(--app-table-head)',
                    }}
                  >
                    <Text size="sm" fw={600} ff="monospace">
                      {firstPane?.version} — {firstPane?.state}
                    </Text>
                    <Badge variant="default">{firstPane?.label}</Badge>
                  </Group>
                  <ScrollArea.Autosize mah={560}>
                    <Box
                      p="md"
                      className={styles.richContent}
                      ref={leftRef}
                      dangerouslySetInnerHTML={sanitizeHtml(firstPane?.html ?? '')}
                    />
                  </ScrollArea.Autosize>
                </Paper>
              </Grid.Col>
              <Grid.Col span={{ base: 12, lg: 6 }}>
                <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
                  <Group
                    justify="space-between"
                    px="md"
                    py="sm"
                    style={{
                      borderBottom: '1px solid var(--app-line)',
                      background: 'var(--app-table-head)',
                    }}
                  >
                    <Text size="sm" fw={600} ff="monospace">
                      {secondPane?.version} — {secondPane?.state}
                    </Text>
                    <Badge variant="default">{secondPane?.label}</Badge>
                  </Group>
                  <ScrollArea.Autosize mah={560}>
                    <Box
                      p="md"
                      className={styles.richContent}
                      ref={rightRef}
                      dangerouslySetInnerHTML={sanitizeHtml(secondPane?.html ?? '')}
                    />
                  </ScrollArea.Autosize>
                </Paper>
              </Grid.Col>
            </Grid>
          ) : (
            <Paper withBorder radius="md" p="lg">
              <Text size="sm" c="dimmed">
                Loading comparison…
              </Text>
            </Paper>
          )}

          <Paper withBorder radius="md" mt="md" style={{ overflow: 'hidden' }}>
            <Box
              px="md"
              py="sm"
              style={{
                borderBottom: '1px solid var(--app-line)',
                background: 'var(--app-table-head)',
              }}
            >
              <Text size="sm" fw={600}>
                Change ledger — every change carries a change ID and an audit annotation
              </Text>
            </Box>
            {visibleLedger.map((entry) => (
              <UnstyledButton
                key={entry.id}
                onClick={() => onSelectChange(entry.id)}
                style={{ display: 'block', width: '100%', textAlign: 'left' }}
                data-testid={`change-${entry.id}`}
                aria-current={selectedChangeId === entry.id ? 'true' : undefined}
              >
                <Box
                  px="md"
                  py="sm"
                  style={{
                    borderBottom: '1px solid var(--app-line)',
                    background: selectedChangeId === entry.id ? 'var(--app-blue-soft)' : undefined,
                  }}
                >
                  <Group gap="xs" mb={4}>
                    <Text size="xs" ff="monospace" fw={600} c="blue.6">
                      {entry.id}
                    </Text>
                    <Badge size="xs" variant="light">
                      {entry.kindLabel}
                    </Badge>
                  </Group>
                  <Text size="xs" c="red.7" ff="monospace">
                    {entry.was}
                  </Text>
                  <Text size="xs" c="green.7" ff="monospace">
                    {entry.now}
                  </Text>
                  <Text size="xs" c="dimmed" mt={4}>
                    {entry.note}
                  </Text>
                </Box>
              </UnstyledButton>
            ))}
            {visibleLedger.length === 0 ? (
              <Box p="md">
                <Text size="sm" c="dimmed">
                  No changes of this type between the selected versions.
                </Text>
              </Box>
            ) : null}
          </Paper>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
