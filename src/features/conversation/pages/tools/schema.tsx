import { ColumnDataType } from '@/features/rxsoft/types';
import type { ModelConfig } from '@/features/shared/model-schema';
import {
  bool,
  buildFields,
  jsonArray,
  jsonField,
  jsonObject,
  numberValue,
  option,
  optionValue,
  pickUpdatePayload,
  selectField,
  switchField,
  text,
  textField,
  withDefaultActions,
} from '../../schemas/helpers';
import { ToolsHeaderActions } from './header-actions';

const KIND_OPTIONS = [
  { value: 'HTTP', label: 'HTTP' },
  { value: 'POSTGRESQL', label: 'PostgreSQL' },
  { value: 'NATIVE', label: 'Native' },
];

const SCOPE_OPTIONS = [
  { value: 'any', label: 'Any' },
  { value: 'conversation', label: 'Conversation' },
  { value: 'participant', label: 'Participant' },
  { value: 'organisation', label: 'Organisation' },
];

const SIDE_EFFECT_OPTIONS = [
  { value: 'read', label: 'Read' },
  { value: 'write', label: 'Write (needs approval)' },
];

export const toolsConfig: ModelConfig = withDefaultActions({
  id: 'tools',
  title: 'Tools',
  description:
    'Declarative tool contracts shared by AI, workflow and question callers. Secrets are references only; write tools stay inactive until approved.',
  endpoint: '/tools',
  listParamStyle: 'plain',
  listParams: { includeInactive: true },
  defaultSort: { sortBy: 'code', sortOrder: 'asc' },
  columns: [
    { key: 'code', label: 'Code', sortable: true },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'kind', label: 'Kind', sortable: true },
    { key: 'scope', label: 'Scope', sortable: true },
    { key: 'sideEffect', label: 'Side effect', sortable: true },
    { key: 'version', label: 'Version', sortable: true },
    { key: 'isActive', label: 'Active', sortable: true },
    { key: 'updatedAt', label: 'Updated', dataType: ColumnDataType.DATE, sortable: true },
  ],
  createFieldGroups: [
    {
      title: 'Identity',
      fields: [
        textField('code', 'Code'),
        textField('name', 'Name'),
        { name: 'description', label: 'Description', type: 'textarea', col: 12 },
        { name: 'instructions', label: 'Instructions for the model', type: 'textarea', col: 12 },
        jsonField('tags', 'Tags (JSON array)'),
        selectField('kind', 'Kind', KIND_OPTIONS),
        selectField('scope', 'Scope', SCOPE_OPTIONS),
        selectField('sideEffect', 'Side effect', SIDE_EFFECT_OPTIONS),
        switchField('isActive', 'Active'),
        { ...textField('version', 'Version'), type: 'number' },
      ],
    },
    {
      title: 'Contract',
      description:
        'request: HTTP method/url, POSTGRESQL connectionRef/statement, or NATIVE implementation. response/auth/limits/metadata are JSON.',
      fields: [
        jsonField('request', 'Request'),
        jsonField('response', 'Response'),
        jsonField('auth', 'Auth (secretRef only)'),
        jsonField('limits', 'Limits'),
        jsonField('metadata', 'Metadata'),
      ],
    },
  ],
  renderHeaderActions: ({ refresh }) => <ToolsHeaderActions refresh={refresh} />,
  defaultState: {
    code: '',
    name: '',
    description: '',
    instructions: '',
    tags: [],
    kind: option('HTTP'),
    scope: option('conversation'),
    sideEffect: option('read'),
    request: { method: 'GET', url: '' },
    response: { successStatus: [200] },
    auth: { type: 'none' },
    limits: { timeoutMs: 15000 },
    metadata: { source: 'manual' },
    isActive: true,
    version: 1,
  },
  buildFormState: (row) => ({
    code: text(row.code),
    name: text(row.name),
    description: text(row.description),
    instructions: text(row.instructions),
    tags: jsonArray(row.tags),
    kind: option(row.kind || 'HTTP'),
    scope: option(row.scope || 'conversation'),
    sideEffect: option(row.sideEffect || 'read'),
    request: jsonObject(row.request),
    response: jsonObject(row.response),
    auth: jsonObject(row.auth),
    limits: jsonObject(row.limits),
    metadata: jsonObject(row.metadata),
    isActive: bool(row.isActive, true),
    version: numberValue(row.version, 1),
  }),
  buildCreatePayload: (values) => ({
    code: text(values.code).trim(),
    name: text(values.name).trim(),
    description: text(values.description) || undefined,
    instructions: text(values.instructions) || undefined,
    tags: jsonArray(values.tags),
    kind: optionValue(values.kind),
    scope: optionValue(values.scope),
    sideEffect: optionValue(values.sideEffect),
    request: jsonObject(values.request),
    response: jsonObject(values.response),
    auth: jsonObject(values.auth),
    limits: jsonObject(values.limits),
    metadata: jsonObject(values.metadata),
    // Writes always start inactive; activation is an explicit approval step.
    isActive: optionValue(values.sideEffect) === 'write' ? false : bool(values.isActive, true),
    version: numberValue(values.version, 1),
  }),
  buildUpdatePayload: (values) =>
    pickUpdatePayload(values, {
      name: (v) => text(v).trim(),
      description: (v) => text(v) || undefined,
      instructions: (v) => text(v) || undefined,
      tags: (v) => jsonArray(v),
      kind: (v) => optionValue(v),
      scope: (v) => optionValue(v),
      sideEffect: (v) => optionValue(v),
      request: (v) => jsonObject(v),
      response: (v) => jsonObject(v),
      auth: (v) => jsonObject(v),
      limits: (v) => jsonObject(v),
      metadata: (v) => jsonObject(v),
      isActive: (v) => bool(v, true),
      version: (v) => numberValue(v, 1),
    }),
});
