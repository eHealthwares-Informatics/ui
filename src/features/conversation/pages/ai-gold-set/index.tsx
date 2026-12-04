import {
  Alert,
  Badge,
  Button,
  Card,
  Code,
  Divider,
  Group,
  Loader,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { RxPage } from '@/components/page/rx-page';
import { conversationApi } from '@/lib/conversation-api';

type GoldTurn = {
  responseId: string;
  subDialogueId: string;
  input: string;
  expectedOutput: string;
  turnType: 'answer' | 'tool_call' | 'clarification';
  direction: 'inbound' | 'outbound' | 'unknown';
  done: boolean;
  verdict?: 'accepted' | 'rejected';
  included: boolean;
};

type GoldDialogue = {
  subDialogueId: string;
  settled: boolean;
  acceptedCount: number;
  rejectedCount: number;
  turns: GoldTurn[];
};

type GoldSetPayload = {
  questionId: string;
  examples: GoldTurn[];
  dialogues: GoldDialogue[];
  meta: {
    exampleCount: number;
    dialogueCount: number;
    settledDialogueCount: number;
  };
};

const turnTypeColor = (turnType: string) => {
  switch (turnType) {
    case 'tool_call':
      return 'violet';
    case 'clarification':
      return 'orange';
    default:
      return 'blue';
  }
};

const verdictColor = (verdict?: string) => {
  if (verdict === 'accepted') return 'green';
  if (verdict === 'rejected') return 'red';
  return 'gray';
};

export function RxAIGoldSetPage() {
  const [questionIdInput, setQuestionIdInput] = useState('');
  const [questionId, setQuestionId] = useState('');
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['ai-gold-set', questionId],
    queryFn: async () => {
      const { data } = await conversationApi.get<GoldSetPayload>('/ai/gold-set', {
        params: { questionId, includeRejected: true },
      });
      return data;
    },
    enabled: Boolean(questionId),
  });

  const verdict = useMutation({
    mutationFn: async (input: { responseId: string; verdict: 'accepted' | 'rejected' | null }) => {
      const { data } = await conversationApi.post(`/ai/gold-set/${input.responseId}/verdict`, {
        verdict: input.verdict,
        by: 'admin-ui',
      });
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ai-gold-set', questionId] });
    },
  });

  return (
    <RxPage
      title="AI Gold Set"
      description="Settled sub-dialogue gold examples per question, with turn-type labels and human accept/reject verdicts. Accepted turns are preferred; rejected turns never enter the gold set."
      breadcrumbs={[{ label: 'Conversation' }, { label: 'AI' }, { label: 'Gold Set' }]}
    >
      <Stack gap="md">
        <Group align="flex-end">
          <TextInput
            label="Question ID"
            placeholder="Paste the question _id"
            value={questionIdInput}
            onChange={(event) => setQuestionIdInput(event.currentTarget.value)}
            style={{ flex: 1, maxWidth: 480 }}
            data-testid="ai-gold-set-question-id"
          />
          <Button
            onClick={() => setQuestionId(questionIdInput.trim())}
            disabled={!questionIdInput.trim()}
            data-testid="ai-gold-set-load"
          >
            Load gold set
          </Button>
        </Group>

        {query.isLoading && <Loader />}
        {query.isError && <Alert color="red">Failed to load the gold set.</Alert>}

        {query.data && (
          <>
            <Group gap="lg">
              <Badge size="lg" variant="light">
                {query.data.meta.exampleCount} gold examples
              </Badge>
              <Badge size="lg" variant="light" color="teal">
                {query.data.meta.settledDialogueCount} settled dialogues
              </Badge>
              <Badge size="lg" variant="light" color="gray">
                {query.data.meta.dialogueCount} dialogues
              </Badge>
            </Group>

            {query.data.dialogues.length === 0 && (
              <Alert color="yellow">
                No settled sub-dialogues yet. A dialogue is settled when it has a done:true terminal
                turn.
              </Alert>
            )}

            {query.data.dialogues.map((dialogue) => (
              <Card key={dialogue.subDialogueId} withBorder radius="md" p="lg">
                <Group justify="space-between" mb="xs">
                  <div>
                    <Title order={5}>Sub-dialogue</Title>
                    <Code>{dialogue.subDialogueId}</Code>
                  </div>
                  <Group gap="xs">
                    <Badge color={dialogue.settled ? 'teal' : 'gray'} variant="light">
                      {dialogue.settled ? 'settled' : 'in progress'}
                    </Badge>
                    <Badge color="green" variant="light">
                      {dialogue.acceptedCount} accepted
                    </Badge>
                    <Badge color="red" variant="light">
                      {dialogue.rejectedCount} rejected
                    </Badge>
                  </Group>
                </Group>
                <Divider mb="sm" />

                <Table.ScrollContainer minWidth={820}>
                  <Table striped withTableBorder>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Turn type</Table.Th>
                        <Table.Th>Dir</Table.Th>
                        <Table.Th>Input</Table.Th>
                        <Table.Th>Expected output</Table.Th>
                        <Table.Th>Verdict</Table.Th>
                        <Table.Th>In gold</Table.Th>
                        <Table.Th>Actions</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {dialogue.turns.map((turn) => (
                        <Table.Tr key={turn.responseId} opacity={turn.included ? 1 : 0.55}>
                          <Table.Td>
                            <Badge color={turnTypeColor(turn.turnType)} variant="light">
                              {turn.turnType}
                            </Badge>
                          </Table.Td>
                          <Table.Td>
                            <Text size="xs" c="dimmed">
                              {turn.direction}
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{turn.input || '—'}</Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{turn.expectedOutput || '—'}</Text>
                          </Table.Td>
                          <Table.Td>
                            <Badge color={verdictColor(turn.verdict)} variant="light">
                              {turn.verdict ?? 'no verdict'}
                            </Badge>
                          </Table.Td>
                          <Table.Td>{turn.included ? '✅' : '—'}</Table.Td>
                          <Table.Td>
                            <Group gap={4}>
                              <Button
                                size="compact-xs"
                                color="green"
                                variant="light"
                                data-testid={`ai-gold-set-accept-${turn.responseId}`}
                                onClick={() =>
                                  verdict.mutate({
                                    responseId: turn.responseId,
                                    verdict: 'accepted',
                                  })
                                }
                              >
                                Accept
                              </Button>
                              <Button
                                size="compact-xs"
                                color="red"
                                variant="light"
                                data-testid={`ai-gold-set-reject-${turn.responseId}`}
                                onClick={() =>
                                  verdict.mutate({
                                    responseId: turn.responseId,
                                    verdict: 'rejected',
                                  })
                                }
                              >
                                Reject
                              </Button>
                              <Button
                                size="compact-xs"
                                color="gray"
                                variant="subtle"
                                data-testid={`ai-gold-set-clear-${turn.responseId}`}
                                onClick={() =>
                                  verdict.mutate({
                                    responseId: turn.responseId,
                                    verdict: null,
                                  })
                                }
                              >
                                Clear
                              </Button>
                            </Group>
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </Table.ScrollContainer>
              </Card>
            ))}
          </>
        )}
      </Stack>
    </RxPage>
  );
}

export default RxAIGoldSetPage;
