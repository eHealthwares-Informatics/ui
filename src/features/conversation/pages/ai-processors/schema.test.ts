import { describe, expect, it } from 'vitest';
import { getDirtyFields } from '@/components/utils';
import { aiProcessorsConfig } from './schema';

const ROW = {
  id: 'proc-1',
  key: 'clinical_shared',
  name: 'Clinical shared',
  modelKey: 'openai_gpt4o',
  temperature: 0.5,
  systemPrompt: 'Entity prompt',
  configJson: {
    model: { routing: 'direct', provider: 'openai', model: 'gpt-4o' },
    fallbackModel: { routing: 'openrouter', model: 'anthropic/claude-3.5-sonnet' },
    maxTurns: 4,
    targetAttribute: 'answer',
  },
  toolCodes: ['EMR_CURRENT_DIAGNOSIS', 'exchange.history'],
  toolSelection: {
    mode: 'search',
    maxDirectTools: 10,
    excludeTools: ['EMR_PATIENT_BIODATA'],
    instructions: 'force:exchange.history',
  },
  version: 1,
  isActive: true,
};

describe('aiProcessorsConfig', () => {
  it('rehydrates the structured configJson bundle', () => {
    const state = aiProcessorsConfig.buildFormState!(ROW);
    expect(state.configJson).toEqual(ROW.configJson);
    expect((state.modelKey as any).value).toBe('openai_gpt4o');
  });

  it('sends the edited configJson bundle on update', () => {
    const initial = aiProcessorsConfig.buildFormState!(ROW);
    const current = {
      ...initial,
      configJson: {
        ...(initial.configJson as Record<string, unknown>),
        maxTurns: 2,
      },
    };
    const dirty = getDirtyFields(current, initial);
    const payload = aiProcessorsConfig.buildUpdatePayload!(dirty, ROW) as Record<string, any>;

    expect(payload.configJson).toBeDefined();
    expect(payload.configJson.maxTurns).toBe(2);
    expect(payload.configJson.targetAttribute).toBe('answer');
  });

  it('uses the structured editor as the create extras', () => {
    expect(aiProcessorsConfig.renderCreateExtras).toBeTypeOf('function');
  });

  it('round-trips the first-class tool grant and selection config', () => {
    const state = aiProcessorsConfig.buildFormState!(ROW);
    expect(state.toolCodes).toEqual(ROW.toolCodes);
    expect(state.toolSelection).toEqual(ROW.toolSelection);

    const created = aiProcessorsConfig.buildCreatePayload!(state) as Record<string, any>;
    expect(created.toolCodes).toEqual(ROW.toolCodes);
    expect(created.toolSelection).toEqual(ROW.toolSelection);
  });

  it('sends tool grant changes on update', () => {
    const initial = aiProcessorsConfig.buildFormState!(ROW);
    const current = {
      ...initial,
      toolCodes: ['*'],
      toolSelection: { mode: 'direct' },
    };
    const dirty = getDirtyFields(current, initial);
    const payload = aiProcessorsConfig.buildUpdatePayload!(dirty, ROW) as Record<string, any>;

    expect(payload.toolCodes).toEqual(['*']);
    expect(payload.toolSelection).toEqual({ mode: 'direct' });
  });
});
