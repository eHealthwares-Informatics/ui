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

type ChatUser = {
  id: string;
  email?: string | null;
  phone?: string | null;
  firstName?: string | null;
  lastName?: string | null;
};

/**
 * Resolve (or lazily create) the conversation participant for a signed-in user.
 *
 * `GET /participants/by-user-id/:id` auto-creates, but its create path omits
 * externalId and fails validation for users that have no participant yet. Fall
 * back to creating one with `externalId = userId` so the lookup works next time.
 */
export async function ensureUserParticipant(user: ChatUser): Promise<string> {
  try {
    const response = await conversationApi.get(`/participants/by-user-id/${user.id}`);
    const participant = unwrap<{ id?: string }>(response.data);
    if (participant?.id) {
      return participant.id;
    }
  } catch {
    /* fall through to explicit create */
  }

  const body: Record<string, unknown> = {
    userId: user.id,
    externalId: user.id,
  };
  if (user.email) {
    body.email = user.email;
  }
  if (user.phone) {
    body.phone = user.phone;
  }
  if (user.firstName) {
    body.firstName = user.firstName;
  }
  if (user.lastName) {
    body.lastName = user.lastName;
  }

  try {
    const created = await conversationApi.post('/participants', body);
    const participant = unwrap<{ id?: string }>(created.data);
    const id = participant?.id;
    if (!id) {
      throw new Error('Could not resolve conversation participant for this user.');
    }
    return id;
  } catch (error) {
    // A legacy participant may already own `externalId = user.id` without the
    // userId back-reference; the create hits E11000. Re-read by-user-id and use
    // the participant the backend resolved/backfilled.
    try {
      const retry = await conversationApi.get(`/participants/by-user-id/${user.id}`);
      const participant = unwrap<{ id?: string }>(retry.data);
      if (participant?.id) {
        return participant.id;
      }
    } catch {
      /* surface the original create error below */
    }
    throw error;
  }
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
