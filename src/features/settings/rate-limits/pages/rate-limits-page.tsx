import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Modal,
  NumberInput,
  Select,
  Stack,
  Switch,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, ShieldCheck, Trash2, Wifi } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  createRateLimitRule,
  deleteRateLimitRule,
  fetchRateLimitConfig,
  fetchRateLimitRules,
  testRateLimitIp,
  updateRateLimitConfig,
  updateRateLimitRule,
  type IpRuleAction,
  type RateLimitRule,
} from '../api';

type RuleForm = {
  pattern: string;
  action: IpRuleAction;
  priority: number;
  note: string;
  enabled: boolean;
};

const emptyForm: RuleForm = {
  pattern: '',
  action: 'allow',
  priority: 100,
  note: '',
  enabled: true,
};

export function RateLimitsPage() {
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(false);
  const [windowMs, setWindowMs] = useState(60_000);
  const [maxRequests, setMaxRequests] = useState(100);
  const [skipHeaderEnabled, setSkipHeaderEnabled] = useState(true);
  const [editing, setEditing] = useState<RateLimitRule | 'new' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RateLimitRule | null>(null);
  const [form, setForm] = useState<RuleForm>(emptyForm);
  const [testIp, setTestIp] = useState('');
  const [testResult, setTestResult] = useState<string | null>(null);

  const configQuery = useQuery({
    queryKey: ['rate-limit-config'],
    queryFn: fetchRateLimitConfig,
  });
  const rulesQuery = useQuery({
    queryKey: ['rate-limit-rules'],
    queryFn: fetchRateLimitRules,
  });

  // Hydrate the form once the persisted config arrives. The draft deliberately
  // lives in local state so typing is not overwritten by background refetches.
  // oxlint-disable-next-line react(set-state-in-effect)
  useEffect(() => {
    const data = configQuery.data;
    if (!data) {
      return;
    }
    setEnabled(data.enabled);
    setWindowMs(data.windowMs);
    setMaxRequests(data.maxRequests);
    setSkipHeaderEnabled(data.skipHeaderEnabled);
  }, [configQuery.data]);

  const saveConfig = useMutation({
    mutationFn: () => updateRateLimitConfig({ enabled, windowMs, maxRequests, skipHeaderEnabled }),
    onSuccess: () => {
      notifications.show({
        title: 'Saved',
        message: 'Rate limit settings updated.',
        color: 'teal',
      });
      void queryClient.invalidateQueries({ queryKey: ['rate-limit-config'] });
    },
    onError: () => {
      notifications.show({ title: 'Error', message: 'Could not save settings.', color: 'red' });
    },
  });

  const saveRule = useMutation({
    mutationFn: async () => {
      const payload = {
        pattern: form.pattern.trim(),
        action: form.action,
        priority: form.priority,
        note: form.note.trim() || undefined,
        enabled: form.enabled,
      };
      if (editing && editing !== 'new') {
        return updateRateLimitRule(editing.id, payload);
      }
      return createRateLimitRule(payload);
    },
    onSuccess: () => {
      notifications.show({ title: 'Saved', message: 'IP rule saved.', color: 'teal' });
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ['rate-limit-rules'] });
      void queryClient.invalidateQueries({ queryKey: ['rate-limit-config'] });
    },
    onError: (error: unknown) => {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Invalid pattern or the rule could not be saved.';
      notifications.show({ title: 'Error', message, color: 'red' });
    },
  });

  const toggleRule = useMutation({
    mutationFn: (rule: RateLimitRule) => updateRateLimitRule(rule.id, { enabled: !rule.enabled }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['rate-limit-rules'] });
      void queryClient.invalidateQueries({ queryKey: ['rate-limit-config'] });
    },
  });

  const removeRule = useMutation({
    mutationFn: (rule: RateLimitRule) => deleteRateLimitRule(rule.id),
    onSuccess: () => {
      notifications.show({ title: 'Deleted', message: 'IP rule removed.', color: 'teal' });
      void queryClient.invalidateQueries({ queryKey: ['rate-limit-rules'] });
      void queryClient.invalidateQueries({ queryKey: ['rate-limit-config'] });
    },
  });

  const runTest = useMutation({
    mutationFn: () => testRateLimitIp(testIp.trim()),
    onSuccess: (result) => {
      if (result.decision === 'block') {
        setTestResult(`Blocked${result.rule ? ` by rule ${result.rule.pattern}` : ''}.`);
      } else if (result.decision === 'allow') {
        setTestResult(
          `Allowed (throttling bypassed)${result.rule ? ` by rule ${result.rule.pattern}` : ''}.`
        );
      } else {
        setTestResult('No IP rule matched — normal throttling applies.');
      }
    },
    onError: () => setTestResult('Could not evaluate the IP.'),
  });

  const openCreate = () => {
    setForm(emptyForm);
    setEditing('new');
  };

  const openEdit = (rule: RateLimitRule) => {
    setForm({
      pattern: rule.pattern,
      action: rule.action,
      priority: rule.priority,
      note: rule.note ?? '',
      enabled: rule.enabled,
    });
    setEditing(rule);
  };

  const rules = rulesQuery.data ?? [];

  return (
    <Stack gap="lg" data-testid="rate-limits-page">
      <Stack gap={2}>
        <Title order={2}>Rate limits</Title>
        <Text size="sm" c="dimmed">
          Configure request throttling and wildcard/CIDR IP rules. Block rules always win over allow
          rules; lower priority numbers are evaluated first.
        </Text>
      </Stack>

      <Card withBorder padding="md" data-testid="rate-limit-settings">
        <Group justify="space-between" mb="md">
          <Group gap="xs">
            <ShieldCheck size={18} />
            <Title order={4}>Throttler settings</Title>
          </Group>
          <Switch
            checked={enabled}
            onChange={(event) => setEnabled(event.currentTarget.checked)}
            label="Enabled"
            data-testid="rate-limit-enabled"
          />
        </Group>

        <Group align="flex-end" gap="md" wrap="wrap">
          <NumberInput
            label="Window (ms)"
            description="Time window for the limit"
            value={windowMs}
            onChange={(value) => setWindowMs(Number(value) || 0)}
            min={1000}
            step={1000}
            w={180}
            data-testid="rate-limit-window"
          />
          <NumberInput
            label="Max requests"
            description="Per window, per IP/org"
            value={maxRequests}
            onChange={(value) => setMaxRequests(Number(value) || 0)}
            min={1}
            w={180}
            data-testid="rate-limit-max"
          />
          <Switch
            checked={skipHeaderEnabled}
            onChange={(event) => setSkipHeaderEnabled(event.currentTarget.checked)}
            label="Allow internal skip header"
            description="x-rate-limit-skip"
            data-testid="rate-limit-skip-header"
          />
          <Button
            onClick={() => saveConfig.mutate()}
            loading={saveConfig.isPending}
            data-testid="rate-limit-save"
          >
            Save settings
          </Button>
        </Group>
      </Card>

      <Card withBorder padding="md" data-testid="rate-limit-rules">
        <Group justify="space-between" mb="md">
          <Group gap="xs">
            <Wifi size={18} />
            <Title order={4}>IP allow / block rules</Title>
          </Group>
          <Button
            leftSection={<Plus size={14} />}
            onClick={openCreate}
            data-testid="rate-limit-rule-add"
          >
            Add rule
          </Button>
        </Group>

        {rulesQuery.isLoading ? (
          <Group justify="center" py="md">
            <Loader size="sm" />
          </Group>
        ) : (
          <Table striped highlightOnHover miw={640} data-testid="rate-limit-rules-table">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Pattern</Table.Th>
                <Table.Th>Action</Table.Th>
                <Table.Th>Priority</Table.Th>
                <Table.Th>Enabled</Table.Th>
                <Table.Th>Note</Table.Th>
                <Table.Th ta="right">Actions</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rules.length === 0 ? (
                <Table.Tr>
                  <Table.Td colSpan={6}>
                    <Text size="sm" c="dimmed">
                      No rules yet. Add a wildcard such as 192.168.*.* or a CIDR such as 10.0.0.0/8.
                    </Text>
                  </Table.Td>
                </Table.Tr>
              ) : (
                rules.map((rule) => (
                  <Table.Tr key={rule.id} data-testid={`rate-limit-rule-${rule.id}`}>
                    <Table.Td>
                      <Text ff="monospace" size="sm">
                        {rule.pattern}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <Badge color={rule.action === 'allow' ? 'teal' : 'red'} variant="light">
                        {rule.action}
                      </Badge>
                    </Table.Td>
                    <Table.Td>{rule.priority}</Table.Td>
                    <Table.Td>
                      <Switch
                        checked={rule.enabled}
                        onChange={() => toggleRule.mutate(rule)}
                        size="sm"
                        data-testid={`rate-limit-rule-enabled-${rule.id}`}
                      />
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm" c="dimmed">
                        {rule.note || '—'}
                      </Text>
                    </Table.Td>
                    <Table.Td ta="right">
                      <Group gap={4} justify="flex-end">
                        <Button
                          size="compact-sm"
                          variant="subtle"
                          leftSection={<Pencil size={13} />}
                          onClick={() => openEdit(rule)}
                          data-testid={`rate-limit-rule-edit-${rule.id}`}
                        >
                          Edit
                        </Button>
                        <Button
                          size="compact-sm"
                          variant="subtle"
                          color="red"
                          leftSection={<Trash2 size={13} />}
                          onClick={() => setDeleteTarget(rule)}
                          data-testid={`rate-limit-rule-delete-${rule.id}`}
                        >
                          Delete
                        </Button>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))
              )}
            </Table.Tbody>
          </Table>
        )}
      </Card>

      <Card withBorder padding="md" data-testid="rate-limit-test">
        <Title order={4} mb="sm">
          Test an IP
        </Title>
        <Group align="flex-end" gap="sm" wrap="wrap">
          <TextInput
            label="IP address"
            placeholder="203.0.113.7"
            value={testIp}
            onChange={(event) => setTestIp(event.currentTarget.value)}
            w={220}
            data-testid="rate-limit-test-ip"
          />
          <Button
            onClick={() => runTest.mutate()}
            loading={runTest.isPending}
            disabled={!testIp.trim()}
            data-testid="rate-limit-test-run"
          >
            Evaluate
          </Button>
        </Group>
        {testResult ? (
          <Alert mt="md" color="blue" data-testid="rate-limit-test-result">
            {testResult}
          </Alert>
        ) : null}
      </Card>

      <Modal
        opened={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete IP rule"
        data-testid="rate-limit-rule-delete-modal"
      >
        <Stack>
          <Text size="sm">
            Delete rule <strong>{deleteTarget?.pattern}</strong>? This cannot be undone.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              color="red"
              loading={removeRule.isPending}
              onClick={() => {
                if (deleteTarget) {
                  removeRule.mutate(deleteTarget, {
                    onSettled: () => setDeleteTarget(null),
                  });
                }
              }}
              data-testid="rate-limit-rule-delete-confirm"
            >
              Delete
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add IP rule' : 'Edit IP rule'}
        data-testid="rate-limit-rule-modal"
      >
        <Stack>
          <TextInput
            label="Pattern"
            description="IP, CIDR or wildcard (192.168.*.*)"
            value={form.pattern}
            onChange={(event) => setForm({ ...form, pattern: event.currentTarget.value })}
            required
            data-testid="rate-limit-rule-pattern"
          />
          <Select
            label="Action"
            value={form.action}
            onChange={(value) => setForm({ ...form, action: (value as IpRuleAction) ?? 'allow' })}
            data={[
              { value: 'allow', label: 'Allow (bypass throttling)' },
              { value: 'block', label: 'Block (always 429)' },
            ]}
            data-testid="rate-limit-rule-action"
          />
          <NumberInput
            label="Priority"
            description="Lower numbers are evaluated first"
            value={form.priority}
            onChange={(value) => setForm({ ...form, priority: Number(value) || 100 })}
            min={0}
            data-testid="rate-limit-rule-priority"
          />
          <TextInput
            label="Note"
            value={form.note}
            onChange={(event) => setForm({ ...form, note: event.currentTarget.value })}
            data-testid="rate-limit-rule-note"
          />
          <Switch
            label="Enabled"
            checked={form.enabled}
            onChange={(event) => setForm({ ...form, enabled: event.currentTarget.checked })}
            data-testid="rate-limit-rule-enabled"
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => saveRule.mutate()}
              loading={saveRule.isPending}
              disabled={!form.pattern.trim()}
              data-testid="rate-limit-rule-save"
            >
              Save rule
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
