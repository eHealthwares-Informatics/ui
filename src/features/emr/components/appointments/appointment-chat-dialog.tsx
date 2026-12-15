import {
  Alert,
  Box,
  Button,
  Group,
  Loader,
  Modal,
  ScrollArea,
  Stack,
  Text,
  Textarea,
} from '@mantine/core';
import { AlertCircle, Send } from 'lucide-react';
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
 * Plain chat dialog for an appointment's existing conversation.
 *
 * Opening the dialog joins the signed-in user to the conversation projection
 * (USER role) before loading the thread; sending posts a message as that
 * participant. It is deliberately not the AI assistant flow.
 */
export function AppointmentChatDialog({
  conversationId,
  opened,
  onClose,
  title,
}: {
  conversationId: string;
  opened: boolean;
  onClose: () => void;
  title?: string;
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
    if (!opened || !user?.id || !conversationId) {
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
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
  }, [opened, user, conversationId]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight;
    }
  }, [messages]);

  const send = async () => {
    const text = draft.trim();
    if (!text || !participantId) {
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

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={title ?? 'Conversation'}
      size="lg"
      centered
      data-testid="appointment-chat-dialog"
    >
      <Stack gap="sm">
        {error ? (
          <Alert color="red" icon={<AlertCircle size={16} />}>
            {error}
          </Alert>
        ) : null}

        <ScrollArea h={360} viewportRef={viewportRef} type="auto">
          {loading ? (
            <Group justify="center" py="xl">
              <Loader size="sm" />
            </Group>
          ) : messages.length === 0 ? (
            <Text size="sm" c="dimmed" ta="center" py="xl">
              No messages yet. Send the first one below.
            </Text>
          ) : (
            <Stack gap="xs" pr="xs">
              {messages.map((message) => {
                const own = message.direction === 'outbound';
                return (
                  <Group key={message.id} justify={own ? 'flex-end' : 'flex-start'} wrap="nowrap">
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
                        data-testid={`appointment-chat-time-${message.id}`}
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
            data-testid="appointment-chat-input"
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
            data-testid="appointment-chat-send"
          >
            Send
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
