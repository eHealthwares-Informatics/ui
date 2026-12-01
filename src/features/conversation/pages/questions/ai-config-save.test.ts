import { describe, expect, it } from 'vitest';
import { getDirtyFields } from '@/components/utils';
import { questionsConfig } from './schema';

const ROW = {
  id: 'q-1',
  index: 1,
  attribute: 'answer',
  text: 'What is your answer?',
  questionType: 'text',
  renderMode: 'input',
  processMode: 'none',
  isRequired: false,
  isActive: true,
  options: [],
  validationRules: [],
  metadata: {},
  aiConfig: {
    processorId: 'proc-1',
    maxTurns: 4,
  },
};

describe('questionsConfig aiConfig persistence', () => {
  it('keeps the AI Processor reference (processorId) after rehydration', () => {
    const state = questionsConfig.buildFormState!(ROW);
    expect((state.aiConfig as any).processorId).toBe('proc-1');
  });

  it('sends processorId and inline overrides on update', () => {
    const initial = questionsConfig.buildFormState!(ROW);
    const current = {
      ...initial,
      aiConfig: {
        ...(initial.aiConfig as Record<string, unknown>),
        processorId: 'proc-2',
        maxTurns: 2,
        temperature: 0.1,
      },
    };
    const dirty = getDirtyFields(current, initial);
    const payload = questionsConfig.buildUpdatePayload!(dirty, ROW) as Record<string, any>;

    expect(payload.aiConfig).toBeDefined();
    expect(payload.aiConfig.processorId).toBe('proc-2');
    expect(payload.aiConfig.maxTurns).toBe(2);
    expect(payload.aiConfig.temperature).toBe(0.1);
  });
});
