import { Anchor, Badge, Button, Card, Group, Paper, Select, Stack, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { useMemo, useState } from 'react';
import { RxPage } from '@/components/page/rx-page';
import { JsonPreviewDialog } from '@/features/conversation/components/shared';
import { conversationApi } from '@/lib/conversation-api';

type ResponseItem = Record<string, unknown>;

function responseText(response: ResponseItem): string {
  if (response.message) {
    return String(response.message);
  }
  if (response.textAnswer) {
    return String(response.textAnswer);
  }
  const answer = response.answer;
  if (Array.isArray(answer)) {
    return answer.map(String).join(', ');
  }
  if (answer != null) {
    return String(answer);
  }
  return '';
}

function responseId(response: ResponseItem): string {
  return String(response.id ?? response._id ?? '');
}

function responseParticipantId(response: ResponseItem): string {
  const participant = response.participantId as Record<string, unknown> | string | undefined;
  if (participant && typeof participant === 'object') {
    return String(participant.id ?? participant._id ?? '');
  }
  return String(participant ?? '');
}

function participantLabel(participant: Record<string, unknown> | undefined): string {
  if (!participant) {
    return '';
  }
  const name =
    String(participant.name ?? '').trim() ||
    [participant.firstName, participant.lastName].filter(Boolean).join(' ').trim() ||
    String(participant.phone ?? participant.email ?? participant.externalId ?? '').trim();
  if (name) {
    return name;
  }
  const id = String(participant.id ?? participant._id ?? '');
  return id ? id.slice(0, 8) : '';
}

function projectionLabel(projection: Record<string, unknown>): string {
  const participant = (projection.participant ?? {}) as Record<string, unknown>;
  const name = participantLabel(participant);
  const role = String(projection.role ?? projection.type ?? '').trim();
  const fallbackId = String(participant.id ?? participant._id ?? '').slice(0, 8);
  const label = name || fallbackId || 'Projection';
  return role ? `${role} · ${label}` : label;
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Group
      gap="sm"
      justify="space-between"
      style={{ borderBottom: '1px solid var(--app-line)', padding: '8px 0' }}
    >
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      <Text size="sm" fw={500} style={{ textAlign: 'right' }}>
        {value}
      </Text>
    </Group>
  );
}

export function RxConversationDetailsPage({ conversationId }: { conversationId: string }) {
  const navigate = useNavigate();

  const [projectionFilter, setProjectionFilter] = useState<string | null>(null);
  const [jsonOpen, setJsonOpen] = useState(false);

  const query = useQuery({
    queryKey: ['conversations', conversationId],
    queryFn: async () => {
      const { data } = await conversationApi.get(`/conversations/${conversationId}`);
      return data;
    },
  });

  const projectionsQuery = useQuery({
    queryKey: ['conversations', conversationId, 'projections'],
    queryFn: async () => {
      const { data } = await conversationApi.get(`/conversations/${conversationId}/projections`);
      return (Array.isArray(data) ? data : (data?.data ?? [])) as Record<string, unknown>[];
    },
  });

  const conversation = query.data as Record<string, unknown> | undefined;

  const responses = useMemo(() => {
    const raw = Array.isArray(conversation?.responses)
      ? (conversation?.responses as ResponseItem[])
      : [];
    return [...raw].sort((a, b) => {
      const ta = new Date(String(a.timestamp ?? a.createdAt ?? 0)).getTime();
      const tb = new Date(String(b.timestamp ?? b.createdAt ?? 0)).getTime();
      return ta - tb;
    });
  }, [conversation?.responses]);

  const projections = projectionsQuery.data ?? [];

  const primaryProjection = useMemo(() => {
    const embedded = conversation?.projection as Record<string, unknown> | undefined;
    const embeddedId = embedded?.id ? String(embedded.id) : '';
    const matched = embeddedId
      ? projections.find(
          (projection) => String(projection.id ?? projection._id ?? '') === embeddedId
        )
      : undefined;
    return matched ?? projections[0] ?? embedded;
  }, [conversation?.projection, projections]);

  const projectionOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: { value: string; label: string }[] = [];
    const add = (value: string, label: string) => {
      if (!value || seen.has(value)) {
        return;
      }
      seen.add(value);
      options.push({ value, label });
    };

    for (const projection of projections) {
      const participant = (projection.participant ?? {}) as Record<string, unknown>;
      const participantId = String(participant.id ?? participant._id ?? '');
      add(participantId, projectionLabel(projection));
    }

    const addParticipant = (value: unknown, role: string) => {
      if (!value) {
        return;
      }
      const participant =
        typeof value === 'object' ? (value as Record<string, unknown>) : undefined;
      const participantId = participant
        ? String(participant.id ?? participant._id ?? '')
        : String(value);
      const label = participant ? participantLabel(participant) : '';
      add(participantId, label ? `${role} · ${label}` : `${role} · ${participantId.slice(0, 8)}`);
    };
    addParticipant(conversation?.participant, 'Participant');
    addParticipant(conversation?.moderator, 'Moderator');

    for (const response of responses) {
      const participantId = responseParticipantId(response);
      add(participantId, `Projection · ${participantId.slice(0, 8)}`);
    }

    return options;
  }, [conversation?.moderator, conversation?.participant, projections, responses]);

  const filteredResponses = useMemo(() => {
    if (!projectionFilter) {
      return responses;
    }
    return responses.filter((r) => responseParticipantId(r) === projectionFilter);
  }, [responses, projectionFilter]);

  const renderIdLink = (value: unknown) => {
    const id = value ? String(value) : '';
    if (!id) {
      return '-';
    }
    return (
      <Anchor
        component="button"
        size="xs"
        onClick={() => navigate({ to: `/conversation/${id}` })}
        style={{ wordBreak: 'break-all' }}
      >
        {id}
      </Anchor>
    );
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'blue';
      case 'COMPLETED':
        return 'green';
      case 'STOPPED':
        return 'orange';
      case 'CANCELLED':
        return 'red';
      default:
        return 'gray';
    }
  };

  return (
    <RxPage
      title="Conversation Details"
      breadcrumbs={[
        { label: 'Conversations', href: '/conversation' },
        { label: `${conversationId.slice(0, 8)}…` },
      ]}
      onBack={() => navigate({ to: '/conversation' })}
      actions={
        <Group>
          <Button
            variant="outline"
            data-testid="conversation-json-view"
            onClick={() => setJsonOpen(true)}
          >
            Edit
          </Button>
          <Button variant="outline" onClick={() => navigate({ to: '/conversation' })}>
            <ArrowLeft size={16} />
          </Button>
        </Group>
      }
    >
      {query.isLoading && (
        <Text size="sm" c="dimmed">
          Loading conversation...
        </Text>
      )}
      {query.isError && (
        <Text size="sm" c="red">
          Failed to load conversation.
        </Text>
      )}
      {!query.isLoading && !query.isError && conversation && (
        <Stack gap="md">
          <Card withBorder p="md">
            <Text fw={600} mb="xs">
              Overview
            </Text>
            <Stack gap={0}>
              <DetailRow
                label="ID"
                value={
                  <Text size="xs" style={{ wordBreak: 'break-all' }}>
                    {conversationId}
                  </Text>
                }
              />
              <DetailRow
                label="Status"
                value={
                  <Badge
                    color={statusColor(String(conversation.status ?? ''))}
                    size="sm"
                    variant="light"
                  >
                    {String(conversation.status ?? '-')}
                  </Badge>
                }
              />
              <DetailRow label="State" value={String(conversation.state ?? '-')} />
              <DetailRow
                label="Started At"
                value={
                  conversation.startedAt
                    ? new Date(conversation.startedAt as string).toLocaleString()
                    : '-'
                }
              />
              <DetailRow
                label="Ended At"
                value={
                  conversation.endedAt
                    ? new Date(conversation.endedAt as string).toLocaleString()
                    : '-'
                }
              />
              <DetailRow
                label="Parent"
                value={
                  <span data-testid="conversation-parent">
                    {renderIdLink(conversation.parentConversationId)}
                  </span>
                }
              />
              <DetailRow
                label="Root"
                value={
                  <span data-testid="conversation-root">
                    {renderIdLink(conversation.rootConversationId)}
                  </span>
                }
              />
            </Stack>
          </Card>

          <Card withBorder p="md">
            <Text fw={600} mb="xs">
              Projection
            </Text>
            {primaryProjection ? (
              <Stack gap={0} data-testid="conversation-projection">
                <DetailRow
                  label="Projection ID"
                  value={
                    primaryProjection.id ? (
                      <Anchor
                        component="button"
                        size="xs"
                        onClick={() =>
                          navigate({
                            to: `/conversation/projections/${String(primaryProjection.id)}`,
                          })
                        }
                        style={{ wordBreak: 'break-all' }}
                      >
                        {String(primaryProjection.id)}
                      </Anchor>
                    ) : (
                      '-'
                    )
                  }
                />
                <DetailRow label="Role" value={String(primaryProjection.role ?? '-')} />
                <DetailRow label="Type" value={String(primaryProjection.type ?? '-')} />
                <DetailRow label="Status" value={String(primaryProjection.status ?? '-')} />
                <DetailRow
                  label="Active"
                  value={
                    primaryProjection.active === undefined
                      ? '-'
                      : primaryProjection.active
                        ? 'Yes'
                        : 'No'
                  }
                />
                <DetailRow label="Priority" value={String(primaryProjection.priority ?? 0)} />
                <DetailRow
                  label="Participant"
                  value={
                    participantLabel(
                      primaryProjection.participant as Record<string, unknown> | undefined
                    ) || '-'
                  }
                />
                <DetailRow
                  label="Unread Count"
                  value={String(primaryProjection.unreadCount ?? 0)}
                />
                <DetailRow
                  label="Last Activity"
                  value={
                    primaryProjection.lastMessageAt
                      ? new Date(String(primaryProjection.lastMessageAt)).toLocaleString()
                      : '-'
                  }
                />
              </Stack>
            ) : (
              <Text size="sm" c="dimmed" data-testid="conversation-projection">
                No projection data.
              </Text>
            )}
          </Card>

          <Card withBorder p="md">
            <Text fw={600} mb="xs">
              Questionnaire
            </Text>
            <Stack gap={0}>
              <DetailRow
                label="Questionnaire"
                value={
                  conversation.questionnaireId ? (
                    <Anchor
                      component="button"
                      size="xs"
                      data-testid="conversation-questionnaire-link"
                      onClick={() =>
                        navigate({
                          to: `/conversation/questionnaires/${String(conversation.questionnaireId)}/edit`,
                        })
                      }
                    >
                      {String(
                        (conversation.questionnaire as Record<string, unknown> | undefined)?.name ??
                          conversation.questionnaireId
                      )}
                    </Anchor>
                  ) : (
                    '-'
                  )
                }
              />
              <DetailRow
                label="Questionnaire ID"
                value={
                  <Text size="xs" style={{ wordBreak: 'break-all' }}>
                    {String(conversation.questionnaireId ?? '-')}
                  </Text>
                }
              />
              <DetailRow
                label="Channel ID"
                value={
                  <Text size="xs" style={{ wordBreak: 'break-all' }}>
                    {String(conversation.channelId ?? '-')}
                  </Text>
                }
              />
              <DetailRow
                label="Current Question ID"
                value={
                  <Text size="xs" style={{ wordBreak: 'break-all' }}>
                    {String(conversation.currentQuestionId ?? '-')}
                  </Text>
                }
              />
            </Stack>
          </Card>

          <Card withBorder p="md">
            <Group justify="space-between" mb="xs" align="center">
              <Text fw={600}>Responses</Text>
              <Select
                size="xs"
                w={260}
                clearable
                placeholder="All projections"
                data-testid="responses-projection-filter"
                aria-label="Filter responses by projection"
                value={projectionFilter}
                onChange={setProjectionFilter}
                data={projectionOptions}
              />
            </Group>
            {filteredResponses.length === 0 ? (
              <Text size="sm" c="dimmed">
                No responses.
              </Text>
            ) : (
              <Stack gap="xs" data-testid="responses-chat">
                {filteredResponses.map((response, index) => {
                  const direction = String(response.direction ?? '').toUpperCase();
                  const isOutbound = direction === 'OUTBOUND';
                  const isInbound = direction === 'INBOUND';
                  const id = responseId(response) || String(index);
                  const timestamp = response.timestamp ?? response.createdAt;
                  return (
                    <Group
                      key={id}
                      justify={isInbound ? 'flex-end' : 'flex-start'}
                      align="flex-end"
                      wrap="nowrap"
                    >
                      <Paper
                        withBorder
                        p="xs"
                        radius="md"
                        data-testid={`response-bubble-${id}`}
                        style={{
                          maxWidth: '75%',
                          background: isOutbound
                            ? 'var(--mantine-color-blue-0)'
                            : isInbound
                              ? 'var(--mantine-color-gray-1)'
                              : 'var(--app-hover)',
                          borderColor: isOutbound
                            ? 'var(--mantine-color-blue-3)'
                            : 'var(--app-line)',
                        }}
                      >
                        <Group gap="xs" mb={4} justify="space-between" wrap="nowrap">
                          <Text size="xs" fw={700} c={isOutbound ? 'blue.7' : 'dimmed'}>
                            {direction || 'RESPONSE'}
                          </Text>
                          {timestamp ? (
                            <Text size="10px" c="dimmed">
                              {new Date(String(timestamp)).toLocaleString()}
                            </Text>
                          ) : null}
                        </Group>
                        <Text size="sm" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                          {responseText(response) || '—'}
                        </Text>
                        {Boolean(response.attribute || response.source) && (
                          <Text size="10px" c="dimmed" mt={4}>
                            {[response.attribute, response.source]
                              .filter(Boolean)
                              .map(String)
                              .join(' · ')}
                          </Text>
                        )}
                      </Paper>
                    </Group>
                  );
                })}
              </Stack>
            )}
          </Card>

          <Card withBorder p="md">
            <Text fw={600} mb="xs">
              Participants
            </Text>
            <Stack gap={0}>
              <DetailRow
                label="Host"
                value={
                  <Text size="xs" style={{ wordBreak: 'break-all' }}>
                    {String(conversation.hostParticipantId ?? '-')}
                  </Text>
                }
              />
              <DetailRow
                label="Bot"
                value={
                  <Text size="xs" style={{ wordBreak: 'break-all' }}>
                    {String(conversation.botParticipantId ?? '-')}
                  </Text>
                }
              />
            </Stack>
          </Card>

          {Boolean(conversation.context) && (
            <Card withBorder p="md">
              <Text fw={600} mb="xs">
                Context
              </Text>
              <pre
                style={{
                  overflowX: 'auto',
                  background: 'var(--app-hover)',
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--app-line)',
                  fontSize: 12,
                }}
              >
                {JSON.stringify(conversation.context, null, 2)}
              </pre>
            </Card>
          )}
        </Stack>
      )}
      <JsonPreviewDialog
        open={jsonOpen}
        onOpenChange={setJsonOpen}
        title={`Conversation: ${conversationId}`}
        value={conversation}
      />
    </RxPage>
  );
}
