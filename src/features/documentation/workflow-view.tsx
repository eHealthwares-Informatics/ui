import {
  Box,
  Button,
  Checkbox,
  Grid,
  Group,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { useEffect, useState } from 'react';
import { Icon } from './icons';
import type { WorkflowData, WorkflowNodeConfig, WorkflowTemplate } from './types';
import styles from './documentation.module.css';

type WorkflowViewProps = {
  workflow: WorkflowData;
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
  onApplyNode: (nodeId: string, config: Partial<WorkflowNodeConfig>) => Promise<void> | void;
  animationNonce: number;
  onSendForReview: () => void;
  onSay: (text: string, kind?: 'warn' | 'err' | '') => void;
};

const ROLE_OPTIONS = [
  'Subject matter expert',
  'QA reviewer',
  'Regulatory reviewer',
  'QA director',
  'Author',
  'Effective release',
];

export function WorkflowView({
  workflow,
  selectedNodeId,
  onSelectNode,
  onApplyNode,
  animationNonce,
  onSendForReview,
  onSay,
}: WorkflowViewProps) {
  const [selectedTemplate, setSelectedTemplate] = useState(
    workflow.activeTemplate ?? workflow.templates[0]?.name ?? ''
  );
  const [revealIn, setRevealIn] = useState(false);
  const [cardsIn, setCardsIn] = useState(false);
  const [routeDrawn, setRouteDrawn] = useState(false);

  const selectedConfig: WorkflowNodeConfig = workflow.nodeConfigs[selectedNodeId] ??
    workflow.nodeConfigs.gate ?? {
      title: 'Workflow node',
      nodeId: selectedNodeId,
      owner: '',
      dueDate: '',
      requiredRole: 'Subject matter expert',
      parallelApproval: false,
      evidenceRequired: true,
      escalationPath: '',
    };

  const [form, setForm] = useState<WorkflowNodeConfig>(selectedConfig);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    setForm(selectedConfig);
  }, [selectedNodeId, workflow]);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setRevealIn(false);
    setCardsIn(false);
    setRouteDrawn(false);
    const t0 = window.setTimeout(() => setRouteDrawn(true), 20);
    const t1 = window.setTimeout(() => setRevealIn(true), reduce ? 0 : 320);
    const t2 = window.setTimeout(() => setCardsIn(true), reduce ? 0 : 780);
    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [animationNonce]);

  const mainNodes = workflow.nodes.filter((node) => node.kind !== 'reviewer');
  const reviewerNodes = workflow.nodes.filter((node) => node.kind === 'reviewer');
  const rolesForSelect = ROLE_OPTIONS.includes(form.requiredRole)
    ? ROLE_OPTIONS
    : [...ROLE_OPTIONS, form.requiredRole];

  const apply = async () => {
    setApplying(true);
    try {
      await onApplyNode(selectedNodeId, form);
    } finally {
      setApplying(false);
    }
  };

  const nodeClass = (state: string, selected: boolean, reveal = false) =>
    [
      styles.workflowNode,
      state === 'active' ? styles.workflowNodeActive : '',
      state === 'done' ? styles.workflowNodeDone : '',
      state === 'pending' ? styles.workflowNodePending : '',
      selected ? styles.workflowNodeSelected : '',
      reveal ? styles.workflowNodeReveal : '',
      reveal && revealIn ? styles.workflowNodeRevealIn : '',
    ]
      .filter(Boolean)
      .join(' ');

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="sm">
        <Box>
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.08em' }}>
            Workflow / Studio
          </Text>
          <Title order={2}>Document change control route</Title>
        </Box>
        <Group gap="xs" wrap="wrap">
          <Button
            variant="default"
            onClick={() =>
              onSay(
                `Route template "${selectedTemplate}" saved. Configuration is versioned and requires QA Director approval before execution.`
              )
            }
            data-testid="save-template"
          >
            Save template
          </Button>
          <Button
            variant="default"
            onClick={() =>
              onSay(
                'Route validated: every stage has an owner, a due date, and an evidence requirement.'
              )
            }
            data-testid="validate-route"
          >
            Validate route
          </Button>
          <Button
            leftSection={<Icon name="i-arrow" />}
            onClick={onSendForReview}
            data-testid="send-for-review"
          >
            Send for review
          </Button>
        </Group>
      </Group>

      <Grid>
        <Grid.Col span={{ base: 12, lg: 3 }}>
          <Title order={5} mb="sm">
            Workflow templates
          </Title>
          <Stack gap="xs">
            {workflow.templates.map((template: WorkflowTemplate) => {
              const active = selectedTemplate === template.name;
              return (
                <Button
                  key={template.id}
                  variant={active ? 'light' : 'default'}
                  color={active ? 'blue' : undefined}
                  fullWidth
                  h="auto"
                  py="sm"
                  px="md"
                  style={{ height: 'auto', textAlign: 'left' }}
                  aria-pressed={active}
                  onClick={() => setSelectedTemplate(template.name)}
                  data-testid={`workflow-template-${template.id}`}
                >
                  <Stack gap={2} align="flex-start">
                    <Text size="sm" fw={600}>
                      {template.name}
                    </Text>
                    <Text size="xs" c="dimmed" fw={400}>
                      {template.meta}
                    </Text>
                  </Stack>
                </Button>
              );
            })}
          </Stack>
          <Text size="xs" c="dimmed" mt="sm">
            Route templates are validated content. Changing stage logic requires a change request
            and re-validation of the workflow engine configuration.
          </Text>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 6 }}>
          <Box className={styles.workflowCanvas}>
            <Box className={styles.workflowInner}>
              <svg className={styles.workflowSvg} viewBox="0 0 1240 390" aria-hidden="true">
                <defs>
                  <marker
                    id="ah2"
                    viewBox="0 0 8 8"
                    refX="6.5"
                    refY="4"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path d="M0 0l7 4-7 4z" fill="var(--mantine-color-gray-5)" />
                  </marker>
                  <marker
                    id="ah3"
                    viewBox="0 0 8 8"
                    refX="6.5"
                    refY="4"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path d="M0 0l7 4-7 4z" fill="var(--mantine-primary-color-filled)" />
                  </marker>
                </defs>
                {[184, 384, 584, 784, 984].map((x) => (
                  <path
                    key={`base-${x}`}
                    d={`M${x} 96h40`}
                    stroke="var(--mantine-color-gray-4)"
                    strokeWidth="2"
                    fill="none"
                    markerEnd="url(#ah2)"
                  />
                ))}
                <path
                  d="M184 96h40M384 96h40M584 96h40M784 96h40M984 96h40"
                  stroke="var(--mantine-primary-color-filled)"
                  strokeWidth="2"
                  fill="none"
                  strokeDasharray="1"
                  style={{
                    strokeDashoffset: routeDrawn ? 0 : 1,
                    transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  markerEnd="url(#ah3)"
                />
                <path
                  d="M304 168v26H184v22M304 194h240v22M304 194h420v22"
                  stroke="var(--mantine-color-yellow-6)"
                  strokeWidth="1.6"
                  fill="none"
                  strokeDasharray="4 4"
                />
              </svg>

              {mainNodes.map((node) => (
                <UnstyledButton
                  key={node.nodeId}
                  className={nodeClass(node.state, selectedNodeId === node.nodeId)}
                  data-node={node.nodeId}
                  data-state={node.state}
                  style={{ left: node.left, top: node.top }}
                  onClick={() => onSelectNode(node.nodeId)}
                  data-testid={`wf-node-${node.nodeId}`}
                >
                  <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                    {node.stageLabel}
                  </Text>
                  <Text size="sm" fw={600} mt={4} mb={2}>
                    {node.title}
                  </Text>
                  <Text size="xs" c="dimmed" ff="monospace">
                    {node.meta}
                  </Text>
                </UnstyledButton>
              ))}

              {reviewerNodes.map((node) => (
                <UnstyledButton
                  key={node.nodeId}
                  className={nodeClass(node.state, selectedNodeId === node.nodeId, true)}
                  data-node={node.nodeId}
                  data-state={node.state}
                  style={{ left: node.left, top: node.top }}
                  onClick={() => onSelectNode(node.nodeId)}
                  data-testid={`wf-node-${node.nodeId}`}
                >
                  <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                    {node.stageLabel}
                  </Text>
                  <Text size="sm" fw={600} mt={4} mb={2}>
                    {node.title}
                  </Text>
                  <Text size="xs" c="dimmed" ff="monospace">
                    {node.meta}
                  </Text>
                </UnstyledButton>
              ))}

              <Box
                className={styles.workflowGate}
                style={{
                  left: workflow.gate.left,
                  top: workflow.gate.top,
                  width: workflow.gate.width,
                }}
              >
                <Text size="xs" fw={700} tt="uppercase">
                  {workflow.gate.label}
                </Text>
              </Box>

              {workflow.signatureEvidence.map((card, index) => (
                <Paper
                  key={`${card.who}-${index}`}
                  withBorder
                  p="xs"
                  radius="sm"
                  className={`${styles.sigCard}${cardsIn ? ` ${styles.sigCardIn}` : ''}`}
                  style={{ left: card.left, top: card.top }}
                >
                  <Text size="xs" fw={600}>
                    {card.who}
                  </Text>
                  <Text
                    size="xs"
                    c="dimmed"
                    ff="monospace"
                    mt={2}
                    dangerouslySetInnerHTML={{ __html: card.meta }}
                  />
                </Paper>
              ))}
            </Box>
          </Box>

          <Group gap="md" mt="sm" wrap="wrap">
            <Group gap={6}>
              <Box w={10} h={10} bg="green.6" style={{ borderRadius: 2 }} />
              <Text size="xs" c="dimmed">
                Stage complete with signature
              </Text>
            </Group>
            <Group gap={6}>
              <Box w={10} h={10} bg="blue.6" style={{ borderRadius: 2 }} />
              <Text size="xs" c="dimmed">
                Current stage / gate open
              </Text>
            </Group>
            <Group gap={6}>
              <Box w={10} h={10} bg="gray.4" style={{ borderRadius: 2 }} />
              <Text size="xs" c="dimmed">
                Not started
              </Text>
            </Group>
            <Group gap={6}>
              <Box
                w={10}
                h={10}
                style={{ borderRadius: 2, border: '1px dashed var(--mantine-color-yellow-6)' }}
              />
              <Text size="xs" c="dimmed">
                Parallel approval required
              </Text>
            </Group>
          </Group>
          <Text size="xs" c="dimmed" mt="xs">
            Route-line animation confirms the sequence of control: draft → parallel SME gate → QA →
            regulatory → final approval → effective. Every stage transition writes an audit event.
          </Text>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 3 }}>
          <Paper withBorder radius="md" p="md">
            <Title order={5}>{selectedConfig.title}</Title>
            <Text size="xs" c="dimmed" mb="sm">
              Node ID: {selectedConfig.nodeId} / Route: {selectedTemplate}
            </Text>
            <Stack gap="sm">
              <TextInput
                label="Owner"
                value={form.owner}
                onChange={(event) => setForm({ ...form, owner: event.currentTarget.value })}
                styles={{ input: { fontFamily: 'var(--mantine-font-family-monospace)' } }}
              />
              <TextInput
                label="Due date"
                value={form.dueDate}
                onChange={(event) => setForm({ ...form, dueDate: event.currentTarget.value })}
                styles={{ input: { fontFamily: 'var(--mantine-font-family-monospace)' } }}
              />
              <Select
                label="Required role"
                value={form.requiredRole}
                onChange={(value) => setForm({ ...form, requiredRole: value ?? form.requiredRole })}
                data={rolesForSelect}
                allowDeselect={false}
              />
              <Checkbox
                label="Parallel approval (all reviewers must sign)"
                checked={form.parallelApproval}
                onChange={(event) =>
                  setForm({ ...form, parallelApproval: event.currentTarget.checked })
                }
              />
              <Checkbox
                label="Evidence required (signature record retained)"
                checked={form.evidenceRequired}
                onChange={(event) =>
                  setForm({ ...form, evidenceRequired: event.currentTarget.checked })
                }
              />
              <TextInput
                label="Escalation path"
                value={form.escalationPath}
                onChange={(event) =>
                  setForm({ ...form, escalationPath: event.currentTarget.value })
                }
                styles={{ input: { fontFamily: 'var(--mantine-font-family-monospace)' } }}
              />
              <Button onClick={apply} loading={applying} fullWidth data-testid="apply-route">
                Apply to route
              </Button>
              <Text size="xs" c="dimmed">
                Configuration changes are versioned and require QA Director approval before the
                route can be executed.
              </Text>
            </Stack>
          </Paper>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
