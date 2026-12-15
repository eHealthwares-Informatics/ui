import { questionsConfig } from '../questions/schema';
import { questionOptionsConfig } from './option-schema';

const allFields = (config: typeof questionOptionsConfig) =>
  (config.createFieldGroups ?? []).flatMap((group: any) => group.fields ?? []);

const fieldByName = (config: any, name: string) =>
  allFields(config).find((field: any) => field.name === name);

describe('option routing pickers (#249)', () => {
  it('uses async question pickers for jump/back targets and a questionnaire picker for the child target', () => {
    const jump = fieldByName(questionOptionsConfig, 'jumpToQuestionId');
    const back = fieldByName(questionOptionsConfig, 'backToQuestionId');
    const child = fieldByName(questionOptionsConfig, 'childQuestionnaireId');

    expect(jump).toMatchObject({
      type: 'async-select',
      searchParam: expect.objectContaining({
        endpoint: '/questions',
        valueKey: 'id',
        labelKey: 'text',
      }),
    });
    expect(back).toMatchObject({
      type: 'async-select',
      searchParam: expect.objectContaining({ endpoint: '/questions' }),
    });
    expect(child).toMatchObject({
      type: 'async-select',
      searchParam: expect.objectContaining({ endpoint: '/questionnaires' }),
    });
  });

  it('renders stored ids as picker values and shows a null empty state', () => {
    const state = questionOptionsConfig.buildFormState?.({
      key: '1',
      label: 'Health inquiry',
      value: 'health_inquiry',
      index: 1,
      childQuestionnaireId: 'qn-health',
    }) as Record<string, any>;

    expect(state.childQuestionnaireId).toEqual({
      value: 'qn-health',
      label: 'qn-health',
    });
    expect(state.jumpToQuestionId).toBeNull();
    expect(state.backToQuestionId).toBeNull();
  });

  it('saves picker values as ids and clears to undefined when the picker is empty', () => {
    const created = questionOptionsConfig.buildCreatePayload?.({
      key: '1',
      value: 'health_inquiry',
      label: 'Health inquiry',
      index: 1,
      jumpToQuestionId: { value: 'q-2', label: 'Next question' },
      backToQuestionId: null,
      childQuestionnaireId: { value: 'qn-health', label: 'Health inquiry' },
    }) as Record<string, any>;

    expect(created.jumpToQuestionId).toBe('q-2');
    expect(created.backToQuestionId).toBeUndefined();
    expect(created.childQuestionnaireId).toBe('qn-health');

    // Plain string ids are still accepted (option lists / API rows).
    const legacy = questionOptionsConfig.buildUpdatePayload?.({
      jumpToQuestionId: ' q-plain ',
      childQuestionnaireId: '',
    }) as Record<string, any>;
    expect(legacy.jumpToQuestionId).toBe('q-plain');
    expect(legacy.childQuestionnaireId).toBeUndefined();
  });

  it('exposes a question-level child questionnaire fallback picker', () => {
    const field = fieldByName(questionsConfig, 'childQuestionnaireId');
    expect(field).toMatchObject({
      type: 'async-select',
      searchParam: expect.objectContaining({ endpoint: '/questionnaires' }),
    });

    const created = questionsConfig.buildCreatePayload?.({
      questionnaireId: { value: 'qn-1', label: 'Front door' },
      index: 1,
      attribute: 'service',
      text: 'How can we help?',
      questionType: { value: 'single_choice', label: 'Single choice' },
      renderMode: { value: 'dropdown', label: 'Dropdown' },
      processMode: { value: 'option_processed', label: 'Option processed' },
      childQuestionnaireId: { value: 'qn-child', label: 'Child' },
    }) as Record<string, any>;
    expect(created.childQuestionnaireId).toBe('qn-child');

    const cleared = questionsConfig.buildUpdatePayload?.({
      childQuestionnaireId: null,
    }) as Record<string, any>;
    expect(cleared.childQuestionnaireId).toBeUndefined();
  });
});
