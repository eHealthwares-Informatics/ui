import { describe, expect, it } from 'vitest';
import { channelsConfig } from './schema';

/**
 * Regression: the channels edit modal rendered Code blank and never PATCHed it
 * because `buildFormState`/`defaultState` omitted `code` even though the field
 * and both payload builders included it.
 */
describe('channelsConfig header actions', () => {
  it('exposes the refresh cache action', () => {
    expect(typeof channelsConfig.renderHeaderActions).toBe('function');
  });
});

describe('channelsConfig code round-trip', () => {
  const row = {
    id: '6ad73869f4f59298cbd7d73c',
    name: 'Healthstack WhatsApp',
    type: 'WHATSAPP',
    code: 'HEALTHSTACK_WHATSAPP',
    provider: 'Meta',
    isActive: true,
    metadata: {},
    config: {},
  };

  it('seeds the edit form with the existing code', () => {
    const state = channelsConfig.buildFormState!(row);
    expect(state.code).toBe('HEALTHSTACK_WHATSAPP');
  });

  it('includes code in the default create state', () => {
    expect(channelsConfig.defaultState).toMatchObject({ code: '' });
  });

  it('includes code in the create payload', () => {
    const payload = channelsConfig.buildCreatePayload!({
      ...row,
      type: { value: 'WHATSAPP', label: 'WHATSAPP' },
    });
    expect(payload).toMatchObject({ code: 'HEALTHSTACK_WHATSAPP' });
  });

  it('includes code in the update payload', () => {
    const payload = channelsConfig.buildUpdatePayload!({
      ...row,
      type: { value: 'WHATSAPP', label: 'WHATSAPP' },
    });
    expect(payload).toMatchObject({ code: 'HEALTHSTACK_WHATSAPP' });
  });
});

describe('channelsConfig emergency participants (#117)', () => {
  const participantA = '6ad73869f4f59298cbd7d001';
  const participantB = '6ad73869f4f59298cbd7d002';

  const fields = (channelsConfig.createFieldGroups ?? []).flatMap(
    (group: any) => group.fields ?? []
  );

  it('exposes the emergency participant multi-select over /participants', () => {
    const field = fields.find((f: any) => f.name === 'emergencyParticipantIds');
    expect(field).toMatchObject({
      type: 'multi-async-select',
      searchParam: expect.objectContaining({
        endpoint: '/participants',
        valueKey: 'id',
      }),
    });
  });

  it('loads stored metadata.emergencyParticipantIds into the form', () => {
    const state = channelsConfig.buildFormState!({
      id: 'c-1',
      name: 'WhatsApp',
      metadata: { emergencyParticipantIds: [participantA, participantB] },
    });
    expect(state.emergencyParticipantIds).toEqual([
      { value: participantA, label: participantA },
      { value: participantB, label: participantB },
    ]);
  });

  it('writes selected participants into metadata on create while keeping other metadata', () => {
    const payload = channelsConfig.buildCreatePayload!({
      name: 'WhatsApp',
      type: { value: 'WHATSAPP', label: 'WHATSAPP' },
      metadata: { region: 'Lagos' },
      emergencyParticipantIds: [
        { value: participantA, label: participantA },
        { value: participantA, label: participantA },
      ],
    }) as Record<string, any>;

    expect(payload.metadata).toEqual({
      region: 'Lagos',
      emergencyParticipantIds: [participantA],
    });
  });

  it('updates and clears the emergency list on PATCH', () => {
    const updated = channelsConfig.buildUpdatePayload!({
      emergencyParticipantIds: [{ value: participantB, label: participantB }],
      metadata: { region: 'Lagos', emergencyParticipantIds: [participantA] },
    }) as Record<string, any>;
    expect(updated.metadata).toEqual({
      region: 'Lagos',
      emergencyParticipantIds: [participantB],
    });

    const cleared = channelsConfig.buildUpdatePayload!({
      emergencyParticipantIds: [],
      metadata: { region: 'Lagos', emergencyParticipantIds: [participantA] },
    }) as Record<string, any>;
    expect(cleared.metadata).toEqual({ region: 'Lagos' });
  });
});
