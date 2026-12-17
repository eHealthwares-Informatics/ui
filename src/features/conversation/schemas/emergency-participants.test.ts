import { describe, expect, it } from 'vitest';
import { PROJECTION_ROLE_OPTIONS } from './constants';
import {
  emergencyParticipantIdsFromField,
  emergencyParticipantOptions,
  withEmergencyParticipantIds,
} from './helpers';

describe('PHARMACIST role option (#117)', () => {
  it('includes PHARMACIST in the projection role options (no CHEMIST role)', () => {
    const values = PROJECTION_ROLE_OPTIONS.map((option) => option.value);
    expect(values).toContain('PHARMACIST');
    expect(values).not.toContain('CHEMIST');
  });
});

describe('emergency participant helpers (#117)', () => {
  const id = (n: number) => n.toString(16).padStart(24, '0');

  it('maps stored metadata ids to options and ignores invalid entries', () => {
    expect(
      emergencyParticipantOptions({
        emergencyParticipantIds: [id(1), '', 42, id(2)],
      })
    ).toEqual([
      { value: id(1), label: id(1) },
      { value: id(2), label: id(2) },
    ]);
    expect(emergencyParticipantOptions({})).toEqual([]);
  });

  it('accepts Option objects or plain ids and dedupes', () => {
    expect(
      emergencyParticipantIdsFromField([{ value: id(1), label: 'A' }, id(1), id(2), null])
    ).toEqual([id(1), id(2)]);
    expect(emergencyParticipantIdsFromField(undefined)).toEqual([]);
  });

  it('writes, replaces and clears metadata.emergencyParticipantIds', () => {
    expect(withEmergencyParticipantIds({ a: 1 }, [{ value: id(1) }])).toEqual({
      a: 1,
      emergencyParticipantIds: [id(1)],
    });
    expect(withEmergencyParticipantIds({ a: 1, emergencyParticipantIds: [id(1)] }, [])).toEqual({
      a: 1,
    });
  });
});
