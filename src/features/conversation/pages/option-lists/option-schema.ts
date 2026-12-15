import type { Field } from '@/features/rxsoft/types';
import type { ModelConfig } from '@/features/shared/model-schema';
import {
  asyncField,
  buildFields,
  jsonField,
  jsonObject,
  numberValue,
  option,
  optionValue,
  pickUpdatePayload,
  text,
  textField,
  withDefaultActions,
} from '../../schemas/helpers';

/** Picker over questions (shows the question text, stores the id). */
const questionPicker = (name: string, label: string): Field => ({
  name,
  label,
  type: 'async-select',
  col: 6,
  searchParam: {
    endpoint: '/questions',
    queryParam: 'search',
    minChars: 0,
    valueKey: 'id',
    labelKey: 'text',
  },
});

/** Stored id from a picker value (Option | string | null), trimmed. */
const idValue = (value: unknown): string | undefined => {
  const id = optionValue(value);
  const trimmed = id?.trim();
  return trimmed ? trimmed : undefined;
};

export const questionOptionsConfig: ModelConfig = withDefaultActions({
  id: 'question-options',
  title: 'Options',
  description: 'Define answer options for choice-type questions.',
  endpoint: '/option-lists',
  columns: [
    { key: 'key', label: 'Key' },
    { key: 'value', label: 'Value' },
    { key: 'label', label: 'Label' },
    { key: 'index', label: 'Order' },
  ],
  createFieldGroups: buildFields([
    textField('key', 'Key'),
    textField('value', 'Value'),
    textField('label', 'Label'),
    { ...textField('index', 'Order'), type: 'number' },
    questionPicker('jumpToQuestionId', 'Jump To Question'),
    questionPicker('backToQuestionId', 'Back To Question'),
    asyncField('childQuestionnaireId', 'Child Questionnaire', '/questionnaires'),
    jsonField('metadata', 'Metadata'),
  ]),
  defaultState: {
    key: '',
    value: '',
    label: '',
    index: 1,
    jumpToQuestionId: null,
    backToQuestionId: null,
    childQuestionnaireId: null,
    metadata: {},
  },
  buildFormState: (row) => ({
    key: text(row.key),
    value: text(row.value),
    label: text(row.label),
    index: numberValue(row.index, 1),
    jumpToQuestionId: option(row.jumpToQuestionId),
    backToQuestionId: option(row.backToQuestionId),
    childQuestionnaireId: option(row.childQuestionnaireId),
    metadata: jsonObject(row.metadata),
  }),
  buildCreatePayload: (values) => ({
    key: text(values.key).trim(),
    value: text(values.value).trim(),
    label: text(values.label).trim(),
    index: numberValue(values.index, 1),
    jumpToQuestionId: idValue(values.jumpToQuestionId),
    backToQuestionId: idValue(values.backToQuestionId),
    childQuestionnaireId: idValue(values.childQuestionnaireId),
    metadata: jsonObject(values.metadata),
  }),
  buildUpdatePayload: (values) =>
    pickUpdatePayload(values, {
      key: (v) => text(v).trim(),
      value: (v) => text(v).trim(),
      label: (v) => text(v).trim(),
      index: (v) => numberValue(v, 1),
      jumpToQuestionId: (v) => idValue(v),
      backToQuestionId: (v) => idValue(v),
      childQuestionnaireId: (v) => idValue(v),
      metadata: (v) => jsonObject(v),
    }),
});
