import { describe, expect, it } from 'vitest';
import { questionnairesConfig } from './schema';

describe('questionnairesConfig emergency participants (#117)', () => {
  const participantA = '6ad73869f4f59298cbd7d011';
  const participantB = '6ad73869f4f59298cbd7d012';

  const fields = (questionnairesConfig.createFieldGroups ?? []).flatMap(
    (group: any) => group.fields ?? []
  );

  it('exposes the emergency participant multi-select', () => {
    const field = fields.find((f: any) => f.name === 'emergencyParticipantIds');
    expect(field).toMatchObject({
      type: 'multi-async-select',
      searchParam: expect.objectContaining({ endpoint: '/participants' }),
    });
  });

  it('loads stored ids into the form and keeps them on create', () => {
    const row = {
      name: 'Emergency intake',
      code: 'EMERGENCY_RESPONSE',
      metadata: { emergencyParticipantIds: [participantA] },
    };
    const state = questionnairesConfig.buildFormState!(row);
    expect(state.emergencyParticipantIds).toEqual([{ value: participantA, label: participantA }]);

    const payload = questionnairesConfig.buildCreatePayload!({
      ...state,
      emergencyParticipantIds: [
        { value: participantA, label: participantA },
        { value: participantB, label: participantB },
      ],
    }) as Record<string, any>;
    expect(payload.metadata).toEqual({
      emergencyParticipantIds: [participantA, participantB],
    });
  });

  it('clears the emergency list on update while keeping other metadata', () => {
    const payload = questionnairesConfig.buildUpdatePayload!({
      emergencyParticipantIds: [],
      metadata: { purpose: 'emergency', emergencyParticipantIds: [participantA] },
    }) as Record<string, any>;
    expect(payload.metadata).toEqual({ purpose: 'emergency' });
  });
});
