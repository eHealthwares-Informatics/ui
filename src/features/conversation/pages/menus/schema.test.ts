import { describe, expect, it } from 'vitest';
import { getDirtyFields } from '@/components/utils';
import { menusConfig } from './schema';

const ROW = {
  id: 'menu-1',
  code: 'CONVERSATIONS',
  command: 'conversations',
  name: 'Conversations',
  description: 'List the conversations I participate in',
  allowedRoles: ['doctor', 'nurse'],
  handlerKey: 'conversations',
  parentCode: 'MAIN_MENU',
  executionType: 'HANDLER',
  sortOrder: 10,
  isActive: true,
  version: 3,
  metadata: { source: 'manual' },
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('menusConfig', () => {
  it('starts new menu commands as active HANDLER entries', () => {
    expect((menusConfig.defaultState!.executionType as any).value).toBe('HANDLER');
    expect(menusConfig.defaultState!.allowedRoles).toEqual([]);
    expect(menusConfig.defaultState!.isActive).toBe(true);
  });

  it('rehydrates the definition and JSON sub-objects', () => {
    const state = menusConfig.buildFormState!(ROW);
    expect((state.executionType as any).value).toBe('HANDLER');
    expect(state.allowedRoles).toEqual(['doctor', 'nurse']);
    expect(state.metadata).toEqual({ source: 'manual' });
    expect(state.sortOrder).toBe(10);
    expect(state.version).toBe(3);
    expect(state.isActive).toBe(true);
  });

  it('builds a create payload from the form values', () => {
    const base = menusConfig.buildFormState!(ROW);
    const payload = menusConfig.buildCreatePayload!({
      ...base,
      code: '  PATIENTS  ',
      command: '  patients  ',
      handlerKey: '  patients  ',
    }) as Record<string, any>;

    expect(payload.code).toBe('PATIENTS');
    expect(payload.command).toBe('patients');
    expect(payload.handlerKey).toBe('patients');
    expect(payload.executionType).toBe('HANDLER');
    expect(payload.allowedRoles).toEqual(['doctor', 'nurse']);
    expect(payload.parentCode).toBe('MAIN_MENU');
    expect(payload.sortOrder).toBe(10);
    expect(payload.isActive).toBe(true);
  });

  it('sends only dirty definition fields on update', () => {
    const initial = menusConfig.buildFormState!(ROW);
    const current = {
      ...initial,
      description: 'Updated command help',
      allowedRoles: ['doctor'],
    };
    const dirty = getDirtyFields(current, initial);
    const payload = menusConfig.buildUpdatePayload!(dirty, ROW) as Record<string, any>;

    expect(payload.description).toBe('Updated command help');
    expect(payload.allowedRoles).toEqual(['doctor']);
    expect(payload.code).toBeUndefined();
    expect(payload.command).toBeUndefined();
    expect(payload.handlerKey).toBeUndefined();
  });
});
