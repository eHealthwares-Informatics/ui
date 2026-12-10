import { conversationApi } from '@/lib/conversation-api';

export type AppointmentChatMessage = {
  id: string;
  text: string;
  direction: 'inbound' | 'outbound';
  createdAt: string;
  optimistic?: boolean;
};

type RawExchange = {
  id?: string;
  text?: string;
  direction?: 'inbound' | 'outbound';
  createdAt?: string;
};

function unwrap<T>(payload: unknown): T | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }
  const wrapped = payload as { data?: T };
  return (wrapped.data ?? payload) as T;
}

/** Resolve (or lazily create) the conversation participant for a signed-in user. */
export async function ensureUserParticipant(userId: string): Promise<string> {
  const response = await conversationApi.get(`/participants/by-user-id/${userId}`);
  const participant = unwrap<{ id?: string }>(response.data);
  const id = participant?.id;
  if (!id) {
    throw new Error('Could not resolve conversation participant for this user.');
  }
  return id;
}

/** Add the user to the conversation so they can read and write messages. */
export async function ensureUserProjection(
  conversationId: string,
  participantId: string
): Promise<void> {
  await conversationApi.post(`/conversations/${conversationId}/projections`, {
    participantId,
    role: 'USER',
  });
}

export async function loadConversationThread(
  conversationId: string
): Promise<AppointmentChatMessage[]> {
  const response = await conversationApi.get('/exchanges', {
    params: { conversationId, limit: 50 },
  });
  const body = response.data as { items?: RawExchange[]; data?: RawExchange[] } | RawExchange[];
  const items = Array.isArray(body) ? body : (body?.items ?? body?.data ?? []);
  return items
    .filter((item) => item?.text && !String(item.text).startsWith('PATIENT_ENQUIRY='))
    .map(
      (item, index): AppointmentChatMessage => ({
        id: String(item.id ?? `${item.createdAt ?? index}-${index}`),
        text: String(item.text),
        direction: item.direction === 'outbound' ? 'outbound' : 'inbound',
        createdAt: String(item.createdAt ?? new Date().toISOString()),
      })
    )
    .sort(
      (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
    );
}

export async function sendConversationMessage(
  conversationId: string,
  participantId: string,
  text: string
): Promise<void> {
  await conversationApi.post(`/conversations/${conversationId}/messages`, {
    senderId: participantId,
    text,
  });
}
