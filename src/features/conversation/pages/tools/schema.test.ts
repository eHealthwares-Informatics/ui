import { describe, expect, it } from 'vitest';
import { getDirtyFields } from '@/components/utils';
import { toolsConfig } from './schema';

const ROW = {
  id: 'tool-1',
  code: 'emr.current_diagnosis',
  name: 'Current diagnosis',
  description: 'Read the current diagnosis',
  instructions: 'Use when the doctor asks for a diagnosis.',
  tags: ['emr'],
  kind: 'HTTP',
  scope: 'conversation',
  sideEffect: 'read',
  request: {
    method: 'GET',
    url: 'https://emr.test/patients/{{state.patientId}}/diagnosis',
    parameters: [],
  },
  response: { successStatus: [200] },
  auth: { type: 'internalJwt' },
  limits: { timeoutMs: 15000 },
  metadata: { source: 'manual', sourceRef: 'emr' },
  version: 1,
  isActive: true,
};

describe('toolsConfig', () => {
  it('rehydrates the contract and JSON sub-objects', () => {
    const state = toolsConfig.buildFormState!(ROW);
    expect((state.kind as any).value).toBe('HTTP');
    expect((state.scope as any).value).toBe('conversation');
    expect(state.request).toEqual(ROW.request);
    expect(state.auth).toEqual(ROW.auth);
    expect(state.tags).toEqual(['emr']);
  });

  it('creates a read tool active and a write tool inactive', () => {
    const base = toolsConfig.buildFormState!(ROW);
    const read = toolsConfig.buildCreatePayload!(base) as Record<string, any>;
    expect(read.isActive).toBe(true);
    expect(read.kind).toBe('HTTP');
    expect(read.request).toEqual(ROW.request);

    const write = toolsConfig.buildCreatePayload!({
      ...base,
      sideEffect: { value: 'write', label: 'Write' },
    }) as Record<string, any>;
    expect(write.isActive).toBe(false);
    expect(write.sideEffect).toBe('write');
  });

  it('sends only dirty contract fields on update', () => {
    const initial = toolsConfig.buildFormState!(ROW);
    const current = {
      ...initial,
      instructions: 'Updated guidance',
      request: { ...(initial.request as Record<string, unknown>), params: undefined },
    };
    const dirty = getDirtyFields(current, initial);
    const payload = toolsConfig.buildUpdatePayload!(dirty, ROW) as Record<string, any>;

    expect(payload.instructions).toBe('Updated guidance');
    expect(payload.code).toBeUndefined();
    expect(payload.request).toBeDefined();
  });
});
