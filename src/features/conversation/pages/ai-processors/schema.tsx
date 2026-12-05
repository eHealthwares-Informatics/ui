import type { ModelConfig } from '@/features/shared/model-schema';
import {
  bool,
  buildFields,
  jsonObject,
  numberValue,
  option,
  optionValue,
  pickUpdatePayload,
  switchField,
  text,
  textField,
  withDefaultActions,
} from '../../schemas/helpers';
import { renderConfigJsonExtras } from '../questions/ai-config-editor';
import { ToolAccessPanel, type ToolSelectionValue } from './tool-access-panel';

const toCodeArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) =>
      typeof item === 'string' ? item : String((item as { value?: unknown })?.value ?? '')
    )
    .filter(Boolean);
};

const asSelection = (value: unknown): ToolSelectionValue =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as ToolSelectionValue) : {};

const buildToolSelection = (values: Record<string, unknown>) => {
  const selection = asSelection(values.toolSelection);
  const next: ToolSelectionValue = {};
  if (selection.mode) next.mode = selection.mode;
  if (selection.instructions?.trim()) next.instructions = selection.instructions.trim();
  if (typeof selection.maxDirectTools === 'number' && Number.isFinite(selection.maxDirectTools)) {
    next.maxDirectTools = selection.maxDirectTools;
  }
  if (selection.forceTool?.trim()) next.forceTool = selection.forceTool.trim();
  if (selection.excludeTools?.length) next.excludeTools = selection.excludeTools;
  return Object.keys(next).length > 0 ? next : undefined;
};

/** Processor create/edit extras: prompt config plus the first-class tool grant. */
function renderProcessorExtras({
  formState,
  updateField,
}: {
  formState: Record<string, unknown>;
  updateField: (name: string, value: unknown) => void;
}) {
  return (
    <>
      {renderConfigJsonExtras({ formState, updateField })}
      <ToolAccessPanel
        toolCodes={formState.toolCodes}
        toolSelection={formState.toolSelection}
        onToolCodesChange={(codes) => updateField('toolCodes', codes)}
        onToolSelectionChange={(selection) => updateField('toolSelection', selection)}
      />
    </>
  );
}

export const aiProcessorsConfig: ModelConfig = withDefaultActions({
  id: 'ai-processors',
  title: 'AI Processors',
  description:
    'The single reusable AI configuration entity (model + fallback + prompt + temperature + structured output). Questions reference a processor by id; editing a question only changes that reference.',
  endpoint: '/ai/processors',
  columns: [
    { key: 'key', label: 'Key', sortable: true },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'modelKey', label: 'Model' },
    { key: 'temperature', label: 'Temperature' },
    {
      key: 'toolCodes',
      label: 'Tools',
      render: (row: Record<string, unknown>) => {
        const codes = toCodeArray(row.toolCodes);
        if (codes.includes('*')) return 'All';
        return codes.length ? String(codes.length) : 'None';
      },
    },
    { key: 'isActive', label: 'Active', sortable: true },
  ],
  createFieldGroups: buildFields([
    textField('key', 'Key'),
    textField('name', 'Name'),
    {
      name: 'modelKey',
      label: 'Model',
      type: 'async-select',
      col: 6,
      searchParam: {
        endpoint: '/ai/models',
        queryParam: 'search',
        minChars: 0,
        valueKey: 'key',
        labelKey: 'label',
      },
    },
    { ...textField('temperature', 'Temperature'), type: 'number' },
    { name: 'systemPrompt', label: 'System Prompt', type: 'textarea', col: 12 },
    { ...textField('version', 'Version'), type: 'number' },
    switchField('isActive', 'Active'),
  ]),
  renderCreateExtras: renderProcessorExtras,
  defaultState: {
    key: '',
    name: '',
    modelKey: null,
    temperature: 0.7,
    systemPrompt: '',
    configJson: {},
    toolCodes: [],
    toolSelection: {},
    version: 1,
    isActive: true,
  },
  buildFormState: (row) => ({
    key: text(row.key),
    name: text(row.name),
    modelKey: row.modelKey ? option(row.modelKey, row.modelKey) : null,
    temperature: numberValue(row.temperature, 0.7),
    systemPrompt: text(row.systemPrompt),
    configJson: jsonObject(row.configJson),
    toolCodes: toCodeArray(row.toolCodes),
    toolSelection: jsonObject(row.toolSelection),
    version: numberValue(row.version, 1),
    isActive: bool(row.isActive, true),
  }),
  buildCreatePayload: (values) => ({
    key: text(values.key).trim(),
    name: text(values.name).trim(),
    modelKey: optionValue(values.modelKey),
    temperature: numberValue(values.temperature, 0.7),
    systemPrompt: text(values.systemPrompt) || undefined,
    configJson: jsonObject(values.configJson),
    toolCodes: toCodeArray(values.toolCodes),
    toolSelection: buildToolSelection(values),
    version: numberValue(values.version, 1),
    isActive: bool(values.isActive, true),
  }),
  buildUpdatePayload: (values) =>
    pickUpdatePayload(values, {
      name: (v) => text(v).trim(),
      modelKey: (v) => optionValue(v),
      temperature: (v) => numberValue(v, 0.7),
      systemPrompt: (v) => text(v) || undefined,
      configJson: (v) => jsonObject(v),
      toolCodes: (v) => toCodeArray(v),
      toolSelection: (v) => buildToolSelection(values),
      version: (v) => numberValue(v, 1),
      isActive: (v) => bool(v, true),
    }),
});
