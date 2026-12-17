import {
  Alert,
  Box,
  Button,
  Card,
  Group,
  Loader,
  ScrollArea,
  Stack,
  Text,
  Textarea,
} from '@mantine/core';
import { AlertCircle, MessageSquare, Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MarkdownText } from '@/components/markdown-text';
import { useAuthStore } from '@/stores/auth-store';
import {
  ensureUserParticipant,
  ensureUserProjection,
  loadConversationThread,
  sendConversationMessage,
  type AppointmentChatMessage,
} from '../../lib/appointment-chat-service';
import { getApiErrorMessage } from '../../lib/emr-errors';

/**
 * Inline conversation thread for an encounter's appointment conversation.
 *
 * Mirrors the appointment chat dialog, but stays on the encounter page so a
 * clinician can read (and reply to) the patient's conversation alongside the
 * encounter details, documentation and requests.
 */
export function EncounterConversationTab({
  conversationId,
  isLoading = false,
}: {
  conversationId: string | null;
  isLoading?: boolean;
}) {
  const user = useAuthStore((state) => state.user);
  const [participantId, setParticipantId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AppointmentChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!conversationId || !user?.id) {
      setParticipantId(null);
      setMessages([]);
      setLoading(false);
      setError(null);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setParticipantId(null);
    setMessages([]);
    (async () => {
      try {
        const participant = await ensureUserParticipant(user);
        if (cancelled) {
          return;
        }
        setParticipantId(participant);
        await ensureUserProjection(conversationId, participant);
        const thread = await loadConversationThread(conversationId);
        if (!cancelled) {
          setMessages(thread);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getApiErrorMessage(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [conversationId, user]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight;
    }
  }, [messages]);

  const send = async () => {
    const text = draft.trim();
    if (!text || !participantId || !conversationId) {
      return;
    }
    setSending(true);
    setError(null);
    setDraft('');
    const optimistic: AppointmentChatMessage = {
      id: `optimistic-${Date.now()}`,
      text,
      direction: 'outbound',
      createdAt: new Date().toISOString(),
      optimistic: true,
    };
    setMessages((current) => [...current, optimistic]);
    try {
      await sendConversationMessage(conversationId, participantId, text);
      const thread = await loadConversationThread(conversationId);
      setMessages(thread);
    } catch (err) {
      setMessages((current) => current.filter((message) => message.id !== optimistic.id));
      setDraft(text);
      setError(getApiErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  if (isLoading) {
    return (
      <Card withBorder radius="md" padding="lg" data-testid="encounter-conversation-panel">
        <Group justify="center" py="xl">
          <Loader size="sm" data-testid="encounter-conversation-loading" />
        </Group>
      </Card>
    );
  }

  if (!conversationId) {
    return (
      <Card withBorder radius="md" padding="lg" data-testid="encounter-conversation-panel">
        <Alert
          variant="light"
          color="gray"
          icon={<MessageSquare size={16} />}
          title="No conversation linked"
          data-testid="encounter-conversation-empty"
        >
          No conversation is linked to this encounter yet.
        </Alert>
      </Card>
    );
  }

  return (
    <Card withBorder radius="md" padding="lg" data-testid="encounter-conversation-panel">
      <Stack gap="sm">
        <Group justify="space-between" align="center">
          <Group gap="xs">
            <MessageSquare size={16} />
            <Text fw={600}>Conversation</Text>
          </Group>
          <Text size="xs" c="dimmed" style={{ wordBreak: 'break-all' }}>
            {conversationId}
          </Text>
        </Group>

        {error ? (
          <Alert color="red" icon={<AlertCircle size={16} />}>
            {error}
          </Alert>
        ) : null}

        <ScrollArea h={420} viewportRef={viewportRef} type="auto">
          {loading ? (
            <Group justify="center" py="xl">
              <Loader size="sm" data-testid="encounter-conversation-loading" />
            </Group>
          ) : messages.length === 0 ? (
            <Text
              size="sm"
              c="dimmed"
              ta="center"
              py="xl"
              data-testid="encounter-conversation-empty-messages"
            >
              No messages in this conversation yet.
            </Text>
          ) : (
            <Stack gap="xs" pr="xs" data-testid="encounter-conversation-messages">
              {messages.map((message) => {
                const own = message.direction === 'outbound';
                return (
                  <Group
                    key={message.id}
                    justify={own ? 'flex-end' : 'flex-start'}
                    wrap="nowrap"
                    data-testid={`encounter-conversation-message-${message.id}`}
                  >
                    <Box
                      style={{
                        maxWidth: '82%',
                        borderRadius: 14,
                        padding: '8px 12px',
                        background: own ? 'var(--mantine-color-blue-6)' : 'var(--app-hover)',
                        color: own ? 'white' : 'var(--app-text)',
                        opacity: message.optimistic ? 0.75 : 1,
                      }}
                    >
                      {own ? (
                        <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
                          {message.text}
                        </Text>
                      ) : (
                        <Box fz="sm" style={{ color: 'inherit' }}>
                          <MarkdownText text={message.text} />
                        </Box>
                      )}
                      <Text
                        size="xs"
                        ta="right"
                        mt={2}
                        style={{ opacity: 0.7 }}
                        data-testid={`encounter-conversation-time-${message.id}`}
                      >
                        {new Date(message.createdAt).toLocaleTimeString()}
                      </Text>
                    </Box>
                  </Group>
                );
              })}
            </Stack>
          )}
        </ScrollArea>

        <Group align="flex-end" gap="xs" wrap="nowrap">
          <Textarea
            style={{ flex: 1 }}
            placeholder={participantId ? 'Type a message…' : 'Connecting…'}
            autosize
            minRows={1}
            maxRows={4}
            value={draft}
            disabled={!participantId || loading}
            data-testid="encounter-conversation-input"
            onChange={(event) => setDraft(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
          />
          <Button
            leftSection={<Send size={14} />}
            loading={sending}
            disabled={!participantId || !draft.trim() || loading}
            onClick={() => void send()}
            data-testid="encounter-conversation-send"
          >
            Send
          </Button>
        </Group>
      </Stack>
    </Card>
  );
}
