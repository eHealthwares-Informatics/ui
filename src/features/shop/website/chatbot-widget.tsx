import {
  ActionIcon,
  Avatar,
  Box,
  Button,
  Chip,
  FileButton,
  Group,
  Text,
  TextInput,
  Stack,
} from '@mantine/core';
import { MessageSquare, X, Send, Bot, Pencil, Paperclip, FileText } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MarkdownText } from '@/components/markdown-text';
import { CallControlButton } from '@/components/rtc/call-button';
import { TypingBubble } from '@/components/typing-dots';
import { useAuthStore } from './auth-store';
import { ChatPhoneGate } from './chat-phone-gate';
import {
  useShopChatThread,
  useShopParticipant,
  getStoredPhone,
  storePhone,
  type ChatMessage,
  type ChatMessageAttachment,
} from './chatbot-service';
import { useChatbotStore } from './chatbot-store';
import { QUESTIONNAIRE_CODES } from './hl7-prescription';
import { green, ink, muted, line, soft } from './layout';

interface ChoiceOption {
  value: string;
  label: string;
}

interface ChoiceMessage {
  title: string;
  options: ChoiceOption[];
}

function fileToDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Render an attachment inside a bubble: inline image preview or a file chip. */
function MessageAttachments({
  attachments,
  isUser,
}: {
  attachments: ChatMessageAttachment[];
  isUser: boolean;
}) {
  if (!attachments?.length) {
    return null;
  }
  return (
    <Stack gap={6} mb={msgSpacing(attachments, isUser)}>
      {attachments.map((att, i) => {
        const src = att.url ?? att.data;
        const isImage =
          att.mimeType?.startsWith('image/') ||
          (!att.mimeType && att.data?.startsWith('data:image'));
        if (src && isImage) {
          return (
            <Box
              key={i}
              component="img"
              src={src}
              alt={att.fileName ?? 'attachment'}
              style={{
                maxWidth: '100%',
                maxHeight: 180,
                borderRadius: 8,
                display: 'block',
                objectFit: 'cover',
              }}
            />
          );
        }
        return src ? (
          <Button
            key={i}
            data-testid={`chatbot-attachment-download-${i}`}
            component="a"
            href={src}
            target="_blank"
            rel="noreferrer"
            leftSection={<FileText size={14} />}
            size="compact-sm"
            variant={isUser ? 'white' : 'light'}
            color={isUser ? 'green' : 'dark'}
            radius="md"
          >
            {att.fileName ?? 'Download attachment'}
          </Button>
        ) : (
          <Chip key={i} size="sm" value="" disabled>
            <FileText size={12} /> {att.fileName ?? 'attachment'}
          </Chip>
        );
      })}
    </Stack>
  );
}

function msgSpacing(attachments: ChatMessageAttachment[], isUser: boolean): string {
  return attachments.length ? (isUser ? '0.25rem' : '0.25rem') : '0';
}

function parseChoiceMessage(text: string): ChoiceMessage | null {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return null;
  }

  const title = lines[0];
  const optionLines = lines.slice(1).filter((l) => l.includes(':'));
  if (optionLines.length === 0) {
    return null;
  }

  const options: ChoiceOption[] = [];
  for (const line of optionLines) {
    const clean = line.replace(/\u200B/g, '').trim();
    const idx = clean.indexOf(':');
    if (idx === -1) {
      continue;
    }
    const value = clean.slice(0, idx).trim();
    const label = clean.slice(idx + 1).trim();
    if (!value || !label) {
      continue;
    }
    options.push({ value, label });
  }

  return options.length > 0 ? { title, options } : null;
}

interface ChatIdentity {
  phone: string;
  guest: boolean;
}

export function ChatbotWidget() {
  const { open, initialMessage, questionnaireCode, close } = useChatbotStore();
  const authPhone = useAuthStore((state) => state.user?.phone);
  const [draft, setDraft] = useState('');
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const viewport = useRef<HTMLDivElement>(null);
  const [initialSent, setInitialSent] = useState(false);
  const [changingNumber, setChangingNumber] = useState(false);
  const [identity, setIdentity] = useState<ChatIdentity | null>(() => {
    if (authPhone) {
      return { phone: authPhone, guest: false };
    }
    const stored = getStoredPhone();
    return stored ? { phone: stored, guest: true } : null;
  });

  const participantQuery = useShopParticipant(identity?.phone);

  const session = useShopChatThread({
    senderPhone: identity?.phone ?? '',
    guest: identity?.guest ?? true,
    enabled: Boolean(open && identity),
    participantId: participantQuery.data?.id,
  });
  const { messages, connected, sending, send, typing, isLoading, ended } = session;

  useEffect(() => {
    if (open && identity && initialMessage && !initialSent) {
      setInitialSent(true);
      void send(initialMessage, questionnaireCode);
    }
    if (!open) {
      setInitialSent(false);
      setDraft('');
      setChangingNumber(false);
    }
  }, [open, identity, initialMessage, initialSent, questionnaireCode, send]);

  useEffect(() => {
    if (viewport.current) {
      viewport.current.scrollTop = viewport.current.scrollHeight;
    }
  }, [messages, typing, isLoading]);

  const handleSend = () => {
    const text = draft.trim();
    if (!text && pendingFiles.length === 0) {
      return;
    }
    void (async () => {
      const attachments: ChatMessageAttachment[] = [];
      for (const file of pendingFiles) {
        try {
          attachments.push({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            size: file.size,
            data: await fileToDataUri(file),
          });
        } catch {
          // Skip unreadable files rather than failing the whole send.
        }
      }
      await session.send(text, undefined, attachments.length ? attachments : undefined);
    })();
    setDraft('');
    setPendingFiles([]);
  };

  const handleIdentity = (result: { phone: string; guest: boolean }) => {
    storePhone(result.phone);
    setIdentity(result);
    setChangingNumber(false);
  };

  if (!open) {
    return (
      <ActionIcon
        variant="filled"
        radius="xl"
        size={56}
        style={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          zIndex: 9999,
          background: green,
          boxShadow: '0 8px 28px rgba(22, 163, 74, 0.35)',
          cursor: 'pointer',
        }}
        onClick={() => useChatbotStore.getState().openWith('', QUESTIONNAIRE_CODES.GENERAL_INQUIRY)}
      >
        <MessageSquare size={24} />
      </ActionIcon>
    );
  }

  const showGate = !identity || changingNumber;

  return (
    <Box
      style={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        zIndex: 9999,
        width: 380,
        maxHeight: 580,
        borderRadius: 20,
        background: '#FFFFFF',
        boxShadow: '0 24px 72px rgba(15, 23, 42, 0.18)',
        border: `1px solid ${line}`,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <Group
        p="md"
        style={{
          borderBottom: `1px solid ${line}`,
          background: green,
          flexShrink: 0,
        }}
        justify="space-between"
      >
        <Group gap={10}>
          <Avatar
            size={34}
            radius="xl"
            color="white"
            style={{ background: 'rgba(255,255,255,0.2)' }}
          >
            <Bot size={18} color="white" />
          </Avatar>
          <Box>
            <Text size="sm" fw={700} c="white">
              Damorex Assistant
            </Text>
            <Text size="xs" c="rgba(255,255,255,0.72)">
              {showGate ? 'Verify to chat' : connected ? 'Online' : 'Connecting...'}
            </Text>
          </Box>
        </Group>
        <ActionIcon
          variant="subtle"
          c="white"
          onClick={close}
          style={{ '&:hover': { background: 'rgba(255,255,255,0.15)' } }}
        >
          <X size={18} />
        </ActionIcon>
      </Group>

      {showGate ? (
        <Box p="md" style={{ overflowY: 'auto' }}>
          <ChatPhoneGate
            compact
            onDone={(result) => {
              if (!result.guest) {
                handleIdentity(result);
                return;
              }
              handleIdentity(result);
            }}
          />
          {changingNumber && identity && (
            <Button
              data-testid="chatbot-keep-phone"
              variant="subtle"
              color="gray"
              size="xs"
              mt="sm"
              fullWidth
              onClick={() => setChangingNumber(false)}
            >
              Keep {identity.phone}
            </Button>
          )}
        </Box>
      ) : (
        <>
          <Box
            ref={viewport}
            p="sm"
            style={{
              flex: 1,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              minHeight: 300,
            }}
          >
            {messages.length === 0 && (
              <Text c={muted} size="sm" ta="center" py="xl">
                How can we help you today?
              </Text>
            )}
            {(() => {
              const lastUserIdx = messages.reduce(
                (last: number, m: ChatMessage, i: number) => (m.role === 'user' ? i : last),
                -1
              );
              return messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const choice = !isUser ? parseChoiceMessage(msg.text) : null;
                const answered = idx <= lastUserIdx;

                if (choice) {
                  return (
                    <Box key={msg.id} style={{ alignSelf: 'flex-start', width: '100%' }}>
                      <Text size="sm" fw={600} c={ink} mb={6}>
                        {choice.title}
                      </Text>
                      <Stack gap={6}>
                        {choice.options.map((opt) => (
                          <Button
                            key={opt.value}
                            data-testid={`chatbot-choice-${opt.value}`}
                            variant="outline"
                            size="sm"
                            radius="md"
                            fullWidth
                            disabled={answered}
                            style={{
                              borderColor: answered ? muted : green,
                              color: answered ? muted : green,
                              fontWeight: 500,
                              cursor: answered ? 'default' : 'pointer',
                              opacity: answered ? 0.5 : 1,
                            }}
                            onClick={() => {
                              if (!answered) {
                                void send(opt.value);
                              }
                            }}
                          >
                            {opt.label}
                          </Button>
                        ))}
                      </Stack>
                      <Text size="xs" c={muted} ta="right" mt={4} pr={2}>
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    </Box>
                  );
                }

                return (
                  <Box
                    key={msg.id}
                    p="xs"
                    style={{
                      alignSelf: isUser ? 'flex-end' : 'flex-start',
                      maxWidth: '80%',
                      background: isUser ? green : soft,
                      color: isUser ? 'white' : ink,
                      borderRadius: 12,
                      borderBottomRightRadius: isUser ? 4 : 12,
                      borderBottomLeftRadius: isUser ? 12 : 4,
                      opacity: msg.optimistic ? 0.72 : 1,
                    }}
                  >
                    <MessageAttachments attachments={msg.attachments ?? []} isUser={isUser} />
                    <Box
                      fz="sm"
                      style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: 'inherit' }}
                    >
                      {isUser ? msg.text : <MarkdownText text={msg.text} />}
                    </Box>
                    {msg.control && (
                      <CallControlButton
                        control={msg.control}
                        phone={identity?.phone}
                        guest={identity?.guest}
                      />
                    )}
                    <Text size="xs" c={isUser ? 'rgba(255,255,255,0.6)' : muted} ta="right" mt={4}>
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </Box>
                );
              });
            })()}
            {(typing || isLoading) && <TypingBubble background={soft} color={green} />}
          </Box>

          {ended && (
            <Box px="sm" py={6} style={{ background: soft, flexShrink: 0 }}>
              <Text size="xs" c={muted} ta="center">
                Conversation ended — send a message to start a new one.
              </Text>
            </Box>
          )}

          <Group
            p="sm"
            gap={8}
            style={{
              borderTop: `1px solid ${line}`,
              flexShrink: 0,
            }}
          >
            <FileButton
              onChange={(file) => {
                if (file) {
                  setPendingFiles((prev) => [...prev, file].slice(0, 3));
                }
              }}
              accept="image/*,application/pdf"
            >
              {(props) => (
                <ActionIcon
                  {...props}
                  variant="subtle"
                  color="gray"
                  size={36}
                  aria-label="Attach a file"
                >
                  <Paperclip size={16} />
                </ActionIcon>
              )}
            </FileButton>
            <TextInput
              data-testid="chatbot-message-input"
              placeholder="Type a message..."
              value={draft}
              onChange={(e) => setDraft(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              style={{ flex: 1 }}
              radius="xl"
              size="sm"
            />
            <ActionIcon
              variant="filled"
              radius="xl"
              color="green"
              size={36}
              onClick={handleSend}
              disabled={(!draft.trim() && pendingFiles.length === 0) || sending}
            >
              <Send size={16} />
            </ActionIcon>
          </Group>

          {pendingFiles.length > 0 && (
            <Group px="sm" pb={6} gap={6} style={{ flexShrink: 0 }}>
              {pendingFiles.map((file, i) => (
                <Chip
                  key={`${file.name}-${i}`}
                  size="sm"
                  value={String(i)}
                  checked
                  onChange={() => setPendingFiles((prev) => prev.filter((_, idx) => idx !== i))}
                >
                  <FileText size={12} /> {file.name}
                </Chip>
              ))}
            </Group>
          )}

          {identity && (
            <Group px="sm" pb={8} gap={4} justify="space-between" style={{ flexShrink: 0 }}>
              <Text size="10px" c={muted}>
                {identity.guest ? 'Guest' : 'Verified'} · {identity.phone}
              </Text>
              <ActionIcon
                size="xs"
                variant="subtle"
                color="gray"
                aria-label="Change number"
                onClick={() => setChangingNumber(true)}
              >
                <Pencil size={12} />
              </ActionIcon>
            </Group>
          )}
        </>
      )}
    </Box>
  );
}
