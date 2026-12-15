import {
  Alert,
  Badge,
  Button,
  Card,
  Divider,
  Grid,
  Group,
  Loader,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { RxPage } from '@/components/page/rx-page';
import { conversationApi } from '@/lib/conversation-api';
import { AiQuestionSelect } from '../../components/ai-question-select';

type InstructionVersion = {
  index: number;
  content: string;
  examples: string;
  score: number;
  createdAt?: string;
  promoted?: boolean;
};

type InstructionState = {
  questionId: string;
  activeInstructions?: string;
  activeExamples?: string;
  activeScore?: number;
  versions: InstructionVersion[];
};

type EvalLog = {
  id: string;
  questionId: string;
  currentScore: number;
  candidateScore: number;
  currentPathScore: number;
  candidatePathScore: number;
  marginDelta: number;
  pathMarginDelta: number;
  promoted: boolean;
  pathPromoted: boolean;
  triggeredBy: string;
  candidateContent?: string;
  createdAt?: string;
};

const score = (value?: number) => Number(value ?? 0).toFixed(3);

export function RxAIPromotionsPage() {
  const [questionId, setQuestionId] = useState('');
  const queryClient = useQueryClient();

  const instructionQuery = useQuery({
    queryKey: ['ai-instruction-state', questionId],
    queryFn: async () => {
      const { data } = await conversationApi.get<InstructionState>(
        `/ai/instructions/${questionId}/versions`
      );
      return data;
    },
    enabled: Boolean(questionId),
  });

  const evalQuery = useQuery({
    queryKey: ['ai-eval-runs', questionId],
    queryFn: async () => {
      const { data } = await conversationApi.get<{ data: EvalLog[] }>('/ai/eval-logs', {
        params: {
          questionId,
          limit: 20,
          sortBy: 'createdAt',
          sortOrder: 'desc',
        },
      });
      return data.data;
    },
    enabled: Boolean(questionId),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['ai-instruction-state', questionId] });
    void queryClient.invalidateQueries({ queryKey: ['ai-eval-runs', questionId] });
    void queryClient.invalidateQueries({ queryKey: ['rxsoft-data-page', '/ai/eval-logs'] });
  };

  const runEval = useMutation({
    mutationFn: async () => {
      const { data } = await conversationApi.post<{ promoted?: boolean }>(
        `/ai/questions/${questionId}/run-eval`,
        { triggeredBy: 'admin-ui' }
      );
      return data;
    },
    onSuccess: (data) => {
      notifications.show({
        message: data?.promoted
          ? 'Eval complete — candidate promoted'
          : 'Eval complete — candidate did not pass the dual gate',
        color: data?.promoted ? 'green' : 'blue',
      });
      invalidate();
    },
    onError: () => {
      notifications.show({ message: 'Eval run failed', color: 'red' });
    },
  });

  const promote = useMutation({
    mutationFn: async (run: EvalLog) => {
      const { data } = await conversationApi.post(`/ai/instructions/${questionId}/promote`, {
        content: run.candidateContent,
        score: run.candidateScore,
      });
      return data;
    },
    onSuccess: () => {
      notifications.show({ message: 'Candidate promoted', color: 'green' });
      invalidate();
    },
    onError: () => {
      notifications.show({ message: 'Promotion failed', color: 'red' });
    },
  });

  const rollback = useMutation({
    mutationFn: async (versionIndex: number) => {
      const { data } = await conversationApi.post(`/ai/instructions/${questionId}/rollback`, {
        versionIndex,
      });
      return data;
    },
    onSuccess: () => {
      notifications.show({ message: 'Rolled back to version', color: 'green' });
      invalidate();
    },
    onError: () => {
      notifications.show({ message: 'Rollback failed', color: 'red' });
    },
  });

  const state = instructionQuery.data;
  const latestRun = evalQuery.data?.[0];

  return (
    <RxPage
      title="AI Promotion Review"
      description="Compare the active instructions with the latest evaluated candidate at both levels — per-response and whole-path — then promote or roll back."
      breadcrumbs={[{ label: 'Conversation' }, { label: 'AI' }, { label: 'Promotions' }]}
    >
      <Stack gap="md">
        <Group align="flex-end">
          <AiQuestionSelect
            value={questionId}
            onChange={setQuestionId}
            label="AI question"
            testId="ai-promotions-question-id"
          />
          <Button
            onClick={() => runEval.mutate()}
            loading={runEval.isPending}
            disabled={!questionId}
            data-testid="ai-promotions-run-eval"
          >
            Run eval
          </Button>
        </Group>
        {!questionId && (
          <Alert color="blue">
            Search and pick an AI question, then run the eval loop to generate a candidate.
          </Alert>
        )}

        {(instructionQuery.isLoading || evalQuery.isLoading) && <Loader />}
        {(instructionQuery.isError || evalQuery.isError) && (
          <Alert color="red">Failed to load instruction/promotion data.</Alert>
        )}

        {state && (
          <Grid>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <Card withBorder radius="md" p="lg" h="100%">
                <Group justify="space-between">
                  <Title order={4}>Current active</Title>
                  <Badge variant="light">{score(state.activeScore)}</Badge>
                </Group>
                <Divider my="sm" />
                <Text component="pre" size="xs" style={{ whiteSpace: 'pre-wrap' }}>
                  {state.activeInstructions || 'No active instructions.'}
                </Text>
              </Card>
            </Grid.Col>

            <Grid.Col span={{ base: 12, md: 6 }}>
              <Card withBorder radius="md" p="lg" h="100%">
                <Group justify="space-between">
                  <Title order={4}>Latest candidate</Title>
                  {latestRun ? (
                    <Group gap={4}>
                      <Badge color={latestRun.promoted ? 'green' : 'gray'} variant="light">
                        response {latestRun.promoted ? 'promoted' : 'rejected'}
                      </Badge>
                      <Badge color={latestRun.pathPromoted ? 'green' : 'gray'} variant="light">
                        path {latestRun.pathPromoted ? 'promoted' : 'rejected'}
                      </Badge>
                    </Group>
                  ) : (
                    <Badge color="gray">no runs</Badge>
                  )}
                </Group>
                <Divider my="sm" />
                {latestRun ? (
                  <Stack gap="xs">
                    <Group gap="xs">
                      <Badge variant="light">
                        response {score(latestRun.currentScore)} → {score(latestRun.candidateScore)}
                      </Badge>
                      <Badge variant="light" color="teal">
                        margin {score(latestRun.marginDelta)}
                      </Badge>
                    </Group>
                    <Group gap="xs">
                      <Badge variant="light">
                        path {score(latestRun.currentPathScore)} →{' '}
                        {score(latestRun.candidatePathScore)}
                      </Badge>
                      <Badge variant="light" color="teal">
                        margin {score(latestRun.pathMarginDelta)}
                      </Badge>
                    </Group>
                    <Text component="pre" size="xs" style={{ whiteSpace: 'pre-wrap' }}>
                      {latestRun.candidateContent || 'No candidate content.'}
                    </Text>
                    <Group justify="flex-end">
                      <Button
                        onClick={() => promote.mutate(latestRun)}
                        loading={promote.isPending}
                        disabled={!latestRun.candidateContent}
                        data-testid="ai-promotions-promote-candidate"
                      >
                        Promote candidate
                      </Button>
                    </Group>
                  </Stack>
                ) : (
                  <Text size="sm" c="dimmed">
                    No eval runs yet. Click Run eval to generate and validate a candidate.
                  </Text>
                )}
              </Card>
            </Grid.Col>
          </Grid>
        )}

        {latestRun && (
          <Card withBorder radius="md" p="lg">
            <Title order={5} mb="xs">
              Eval run detail
            </Title>
            <Table withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Level</Table.Th>
                  <Table.Th>Current</Table.Th>
                  <Table.Th>Candidate</Table.Th>
                  <Table.Th>Margin</Table.Th>
                  <Table.Th>Gate</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                <Table.Tr>
                  <Table.Td>Per-response</Table.Td>
                  <Table.Td>{score(latestRun.currentScore)}</Table.Td>
                  <Table.Td>{score(latestRun.candidateScore)}</Table.Td>
                  <Table.Td>{score(latestRun.marginDelta)}</Table.Td>
                  <Table.Td>{latestRun.promoted ? 'pass' : 'fail'}</Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td>Whole-path</Table.Td>
                  <Table.Td>{score(latestRun.currentPathScore)}</Table.Td>
                  <Table.Td>{score(latestRun.candidatePathScore)}</Table.Td>
                  <Table.Td>{score(latestRun.pathMarginDelta)}</Table.Td>
                  <Table.Td>{latestRun.pathPromoted ? 'pass' : 'fail'}</Table.Td>
                </Table.Tr>
              </Table.Tbody>
            </Table>
          </Card>
        )}

        {state && (
          <Card withBorder radius="md" p="lg">
            <Title order={5} mb="xs">
              Version history ({state.versions.length})
            </Title>
            {state.versions.length === 0 && (
              <Text size="sm" c="dimmed">
                No previous versions yet.
              </Text>
            )}
            <Stack gap="sm">
              {state.versions.map((version) => (
                <Card key={version.index} withBorder p="sm">
                  <Group justify="space-between" mb="xs">
                    <Group gap="xs">
                      <Badge variant="light">v{version.index}</Badge>
                      <Badge variant="light" color="teal">
                        score {score(version.score)}
                      </Badge>
                      {version.createdAt && (
                        <Text size="xs" c="dimmed">
                          {new Date(version.createdAt).toLocaleString()}
                        </Text>
                      )}
                    </Group>
                    <Button
                      size="compact-sm"
                      variant="light"
                      onClick={() => rollback.mutate(version.index)}
                      loading={rollback.isPending}
                      data-testid={`ai-promotions-rollback-${version.index}`}
                    >
                      Rollback to this version
                    </Button>
                  </Group>
                  <Text component="pre" size="xs" style={{ whiteSpace: 'pre-wrap' }}>
                    {version.content}
                  </Text>
                </Card>
              ))}
            </Stack>
          </Card>
        )}
      </Stack>
    </RxPage>
  );
}

export default RxAIPromotionsPage;
