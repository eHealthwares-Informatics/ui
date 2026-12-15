import {
  Alert,
  Badge,
  Button,
  Card,
  Code,
  Divider,
  Group,
  Loader,
  Modal,
  Stack,
  Table,
  Text,
  Textarea,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { RxPage } from '@/components/page/rx-page';
import { conversationApi } from '@/lib/conversation-api';
import { AiQuestionSelect } from '../../components/ai-question-select';

type GoldTurn = {
  responseId: string;
  subDialogueId: string;
  input: string;
  expectedOutput: string;
  turnType: 'answer' | 'tool_call' | 'clarification';
  direction: 'inbound' | 'outbound' | 'unknown';
  done: boolean;
  verdict?: 'accepted' | 'rejected';
  correction?: string;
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
  if (verdict === 'accepted') {
    return 'green';
  }
  if (verdict === 'rejected') {
    return 'red';
  }
  return 'gray';
};

export function RxAIGoldSetPage() {
  const [questionId, setQuestionId] = useState('');
  const [correcting, setCorrecting] = useState<GoldTurn | null>(null);
  const [correctionText, setCorrectionText] = useState('');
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
    onError: () => {
      notifications.show({ message: 'Failed to save verdict', color: 'red' });
    },
  });

  const saveCorrection = useMutation({
    mutationFn: async (input: { responseId: string; correction: string }) => {
      const { data } = await conversationApi.post(`/ai/gold-set/${input.responseId}/correction`, {
        correction: input.correction,
        by: 'admin-ui',
      });
      return data;
    },
    onSuccess: () => {
      notifications.show({ message: 'Correction saved', color: 'green' });
      setCorrecting(null);
      void queryClient.invalidateQueries({ queryKey: ['ai-gold-set', questionId] });
    },
    onError: () => {
      notifications.show({ message: 'Failed to save correction', color: 'red' });
    },
  });

  const openCorrect = (turn: GoldTurn) => {
    setCorrecting(turn);
    setCorrectionText(turn.correction ?? turn.expectedOutput);
  };

  return (
    <RxPage
      title="AI Gold Set"
      description="Settled sub-dialogue gold examples per question, with turn-type labels and human accept/reject/correct verdicts. Accepted and corrected turns are preferred; rejected turns never enter the gold set."
      breadcrumbs={[{ label: 'Conversation' }, { label: 'AI' }, { label: 'Gold Set' }]}
    >
      <Stack gap="md">
        <Group align="flex-end">
          <AiQuestionSelect
            value={questionId}
            onChange={setQuestionId}
            label="AI question"
            testId="ai-gold-set-question-id"
          />
        </Group>

        {query.isLoading && <Loader />}
        {query.isError && <Alert color="red">Failed to load the gold set.</Alert>}
        {!questionId && (
          <Alert color="blue">
            Search and pick an AI question to load its settled sub-dialogues.
          </Alert>
        )}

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

                <Table.ScrollContainer minWidth={980}>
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
                            {turn.correction && (
                              <Badge mt={4} size="xs" color="teal" variant="light">
                                corrected
                              </Badge>
                            )}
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
                                color="teal"
                                variant="light"
                                data-testid={`ai-gold-set-correct-${turn.responseId}`}
                                onClick={() => openCorrect(turn)}
                              >
                                Correct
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

      <Modal
        opened={Boolean(correcting)}
        onClose={() => setCorrecting(null)}
        title="Correct expected response"
        size="lg"
      >
        {correcting && (
          <Stack gap="md">
            <Text size="sm" c="dimmed">
              Input: {correcting.input || '—'}
            </Text>
            <Textarea
              label="Expected response"
              description="This text replaces the observed response as the expected output during evaluation."
              value={correctionText}
              onChange={(event) => setCorrectionText(event.currentTarget.value)}
              autosize
              minRows={4}
              data-testid="ai-gold-set-correction-input"
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setCorrecting(null)}>
                Cancel
              </Button>
              <Button
                onClick={() =>
                  saveCorrection.mutate({
                    responseId: correcting.responseId,
                    correction: correctionText,
                  })
                }
                loading={saveCorrection.isPending}
                disabled={!correctionText.trim()}
                data-testid="ai-gold-set-correction-save"
              >
                Save correction
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </RxPage>
  );
}

export default RxAIGoldSetPage;
