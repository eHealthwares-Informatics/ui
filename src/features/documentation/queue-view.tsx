import {
  Alert,
  Badge,
  Box,
  Button,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { Icon } from './icons';
import { StatusBadge, sanitizeHtml } from './shared';
import type { ReviewTask, SignMeaning } from './types';
import styles from './documentation.module.css';

type QueueViewProps = {
  tasks: ReviewTask[];
  openCount: number;
  selectedTaskId: string;
  onSelectTask: (taskId: string) => void;
  onSign: (meaning: SignMeaning, task?: ReviewTask) => void;
  onCompare: (task?: ReviewTask) => void;
  onSay: (text: string, kind?: 'warn' | 'err' | '') => void;
};

export function QueueView({
  tasks,
  openCount,
  selectedTaskId,
  onSelectTask,
  onSign,
  onCompare,
  onSay,
}: QueueViewProps) {
  const selectedTask = tasks.find((task) => task.taskId === selectedTaskId) ?? tasks[0];

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="sm">
        <Box>
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.08em' }}>
            Document control / Reviews
          </Text>
          <Title order={2}>Review tasks</Title>
        </Box>
        <Group gap="xs" wrap="wrap">
          <Button
            variant="default"
            onClick={() =>
              onSay(
                'Reassign requires a named reviewer and a reason. Choose a reviewer in the task preview.'
              )
            }
            data-testid="reassign-task"
          >
            Reassign task
          </Button>
          <Button
            variant="default"
            onClick={() =>
              onSay(
                'Extension request logged for the QA Director. The due date remains visible until approved.'
              )
            }
            data-testid="request-extension"
          >
            Request extension
          </Button>
          <Button
            leftSection={<Icon name="i-stamp" />}
            onClick={() => onSign('Reviewed', selectedTask)}
            data-testid="sign-review-task-top"
          >
            Sign review task
          </Button>
        </Group>
      </Group>

      <Alert color="yellow" variant="light" icon={<Icon name="i-alert" />}>
        1 review task is overdue. Escalation path: QA Director (R. Patel). Overdue review affects
        effective date 18 Feb 2025.
      </Alert>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg" style={{ gridTemplateColumns: undefined }}>
        <Box>
          <Title order={5} mb="sm">
            Assigned tasks — {openCount} open
          </Title>
          <Stack gap="xs">
            {tasks.map((task) => {
              const selected = task.taskId === selectedTask?.taskId;
              return (
                <UnstyledButton
                  key={task.taskId}
                  onClick={() => onSelectTask(task.taskId)}
                  style={{ display: 'block', width: '100%' }}
                  data-testid={`task-${task.taskId}`}
                >
                  <Paper
                    withBorder
                    radius="md"
                    p="sm"
                    bg={selected ? 'var(--app-blue-soft)' : undefined}
                    style={{
                      borderColor: selected ? 'var(--app-blue)' : undefined,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <Group justify="space-between" align="flex-start" wrap="nowrap">
                      <Box>
                        <Text fw={600} size="sm">
                          {task.documentId} / v{task.version}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {task.title}
                        </Text>
                        <Text size="xs" c="dimmed" mt={4}>
                          {task.type} · {task.group} · due {task.dueDate}
                        </Text>
                      </Box>
                      <Badge color={task.urgent ? 'red' : 'blue'} variant="light">
                        {task.status}
                      </Badge>
                    </Group>
                  </Paper>
                </UnstyledButton>
              );
            })}
            {tasks.length === 0 ? (
              <Paper withBorder radius="md" p="md">
                <Text size="sm" c="dimmed">
                  No review tasks assigned.
                </Text>
              </Paper>
            ) : null}
          </Stack>
        </Box>

        <Box>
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
              <Box>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                  Task preview
                </Text>
                <Text fw={600} size="sm">
                  {selectedTask ? `${selectedTask.documentId} / v${selectedTask.version}` : '—'}
                </Text>
              </Box>
              {selectedTask ? (
                <StatusBadge status={selectedTask.urgent ? 'Overdue' : 'In review'} />
              ) : (
                <StatusBadge status="Draft" />
              )}
            </Group>
            <Box
              p="md"
              className={styles.richContent}
              dangerouslySetInnerHTML={sanitizeHtml(selectedTask?.preview ?? '')}
            />
          </Paper>
          <Group gap="xs" wrap="wrap" mt="md">
            <Button
              leftSection={<Icon name="i-stamp" />}
              onClick={() => onSign('Reviewed', selectedTask)}
              data-testid="sign-review-task"
            >
              Sign review task
            </Button>
            <Button
              variant="default"
              color="red"
              leftSection={<Icon name="i-x" />}
              onClick={() => onSign('Rejected', selectedTask)}
              data-testid="reject-review-task"
            >
              Reject with comment
            </Button>
            <Button
              variant="default"
              leftSection={<Icon name="i-compare" />}
              onClick={() => onCompare(selectedTask)}
              data-testid="queue-compare"
            >
              Compare {selectedTask ? `v${selectedTask.version}` : 'versions'} to previous
            </Button>
          </Group>
        </Box>
      </SimpleGrid>
    </Stack>
  );
}
