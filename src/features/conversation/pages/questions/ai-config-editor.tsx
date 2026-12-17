import {
  ActionIcon,
  Autocomplete,
  Button,
  Collapse,
  Divider,
  Grid,
  Group,
  NumberInput,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { JsonEditorField } from '@/components/form/json-editor-field';
import { getArrayPayload } from '@/components/utils';
import { conversationApi } from '@/lib/conversation-api';
import { ToolAccessPanel, type ToolSelectionValue } from '../ai-processors/tool-access-panel';
import {
  AI_DIRECT_PROVIDERS,
  buildSelector,
  normalizeSelector,
  readAiConfig,
  setAiConfigField,
  stringifyAiConfig,
  type AiDirectProvider,
  type AiRouting,
} from './ai-config';

type AiModelRow = {
  id?: string;
  key?: string;
  label?: string;
  provider?: string;
  model?: string;
  routing?: string;
};

type AiConfigEditorProps = {
  value: unknown;
  onChange: (value: Record<string, unknown>) => void;
  /** Test/story override. When omitted the models are fetched from /ai/models. */
  models?: AiModelRow[];
  /** Hide the built-in "AI Config" heading (when embedded in another panel). */
  hideHeading?: boolean;
  /** Show the legacy processorId / processorKey text inputs. */
  showProcessorFields?: boolean;
  /** Show the shared tool grant/narrowing panel. */
  showTools?: boolean;
};

const ROUTING_OPTIONS = [
  { value: 'direct', label: 'Direct' },
  { value: 'openrouter', label: 'OpenRouter' },
];

const CONTEXT_MODE_OPTIONS = [
  { value: 'question_scoped', label: 'Question scoped' },
  { value: 'conversation_record', label: 'Conversation record' },
  { value: 'full_transcript', label: 'Full transcript' },
];

const MAX_TURNS_OPTIONS = [
  { value: 'FAIL_QUESTION', label: 'Fail question' },
  { value: 'FORCE_NEXT', label: 'Force next' },
];

const asString = (value: unknown) => (typeof value === 'string' ? value : '');

const asNumber = (value: unknown): number | '' => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return '';
};

type ModelSelectorFieldProps = {
  label: string;
  description?: string;
  value: unknown;
  models: AiModelRow[];
  onChange: (value: Record<string, unknown> | undefined) => void;
  testId: string;
};

function ModelSelectorField({
  label,
  description,
  value,
  models,
  onChange,
  testId,
}: ModelSelectorFieldProps) {
  const selector = normalizeSelector(value);
  const routing: AiRouting = selector?.routing ?? 'direct';
  const provider: AiDirectProvider = selector?.routing === 'direct' ? selector.provider : 'openai';
  const model = selector?.model ?? '';

  const modelOptions = useMemo(() => {
    const matching = models.filter((row) =>
      routing === 'openrouter' ? row.routing === 'openrouter' : row.provider === provider
    );
    return [...new Set(matching.map((row) => row.model).filter((m): m is string => Boolean(m)))];
  }, [models, routing, provider]);

  const emit = (patch: { routing?: AiRouting; provider?: AiDirectProvider; model?: string }) => {
    const nextRouting = patch.routing ?? routing;
    const nextProvider = patch.provider ?? provider;
    const nextModel = patch.model ?? model;
    onChange(buildSelector(nextRouting, nextProvider, nextModel) as Record<string, unknown>);
  };

  return (
    <Stack gap={6} data-testid={testId}>
      <Group justify="space-between" gap="xs">
        <Text size="sm" fw={500}>
          {label}
        </Text>
        {selector && (
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            aria-label={`Clear ${label}`}
            onClick={() => onChange(undefined)}
          >
            <Trash2 size={14} />
          </ActionIcon>
        )}
      </Group>
      {description && (
        <Text size="xs" c="dimmed">
          {description}
        </Text>
      )}
      <Grid gap="xs">
        <Grid.Col span={6}>
          <Select
            label="Routing"
            data-testid={`${testId}-routing`}
            data={ROUTING_OPTIONS}
            value={routing}
            onChange={(next) => next && emit({ routing: next as AiRouting })}
            allowDeselect={false}
            comboboxProps={{ withinPortal: true }}
          />
        </Grid.Col>
        {routing === 'direct' && (
          <Grid.Col span={6}>
            <Select
              label="Provider"
              data-testid={`${testId}-provider`}
              data={AI_DIRECT_PROVIDERS.map((p) => ({ value: p, label: p }))}
              value={provider}
              onChange={(next) => next && emit({ provider: next as AiDirectProvider })}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
          </Grid.Col>
        )}
        <Grid.Col span={12}>
          <Autocomplete
            label="Model"
            data-testid={`${testId}-model`}
            placeholder={
              routing === 'openrouter'
                ? 'vendor/model, e.g. anthropic/claude-3.5-sonnet'
                : 'e.g. gpt-4o'
            }
            data={modelOptions}
            value={model}
            onChange={(next) => emit({ model: next })}
            comboboxProps={{ withinPortal: true }}
          />
        </Grid.Col>
      </Grid>
    </Stack>
  );
}

export function AiConfigEditor({
  value,
  onChange,
  models: modelsProp,
  hideHeading = false,
  showProcessorFields = true,
  showTools = true,
}: AiConfigEditorProps) {
  const config = readAiConfig(value);
  const [mode, setMode] = useState<'fields' | 'json'>('fields');
  const [jsonValid, setJsonValid] = useState(true);
  const [jsonError, setJsonError] = useState<string | undefined>(undefined);

  const modelsQuery = useQuery({
    queryKey: ['ai-models', 'options'],
    queryFn: async () => {
      const { data } = await conversationApi.get('/ai/models', { params: { limit: 500 } });
      return getArrayPayload(data) as AiModelRow[];
    },
    enabled: modelsProp === undefined,
    staleTime: 300_000,
  });

  const models = modelsProp ?? modelsQuery.data ?? [];

  const setField = (key: string, next: unknown) => {
    onChange(setAiConfigField(config, key, next));
  };

  const switchMode = (next: string) => {
    if (next === 'fields' && !jsonValid) {
      // Keep the user in JSON mode: leaving now would discard the text they
      // are editing and silently restore the last valid value.
      setJsonError(jsonError ?? 'Fix the JSON errors before returning to the fields editor.');
      return;
    }
    if (next === 'json') {
      setJsonValid(true);
      setJsonError(undefined);
    }
    setMode(next as 'fields' | 'json');
  };

  return (
    <Stack gap="md" data-testid="ai-config-editor">
      <Group justify={hideHeading ? 'flex-end' : 'space-between'} align="flex-end" gap="sm">
        {!hideHeading && (
          <div>
            <Text fw={600}>AI Processor configuration</Text>
            <Text size="xs" c="dimmed">
              Primary and fallback model, prompt, structured output and runtime settings. Unlisted
              keys stay intact and remain editable in JSON mode.
            </Text>
          </div>
        )}
        <SegmentedControl
          size="xs"
          value={mode}
          onChange={switchMode}
          data={[
            { value: 'fields', label: 'Fields' },
            { value: 'json', label: 'JSON' },
          ]}
          data-testid="ai-config-mode"
        />
      </Group>

      {mode === 'json' ? (
        <Stack gap="xs">
          <JsonEditorField
            data-testid="ai-config-json"
            value={config}
            minRows={16}
            onValidityChange={(valid, error) => {
              setJsonValid(valid);
              setJsonError(valid ? undefined : error);
            }}
            onChange={(next) => onChange(readAiConfig(next))}
          />
          {jsonError && (
            <Text size="xs" c="red" data-testid="ai-config-json-error">
              {jsonError}
            </Text>
          )}
        </Stack>
      ) : (
        <Stack gap="lg">
          <Grid gap="md">
            <Grid.Col span={{ base: 12, md: 6 }}>
              <ModelSelectorField
                label="Primary model"
                description="Overrides the questionnaire and global default."
                value={config.model}
                models={models}
                onChange={(next) => setField('model', next)}
                testId="ai-config-model"
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <ModelSelectorField
                label="Fallback model"
                description="Used when the primary provider fails after retries."
                value={config.fallbackModel}
                models={models}
                onChange={(next) => setField('fallbackModel', next)}
                testId="ai-config-fallback-model"
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <ModelSelectorField
                label="Decision model"
                description="Optional Decisions API model used to resolve an invalid option answer to a choice. Supports Microsoft, OpenAI, Google or any OpenRouter decision model."
                value={config.decisionModel}
                models={models}
                onChange={(next) => setField('decisionModel', next)}
                testId="ai-config-decision-model"
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <NumberInput
                label="Decision confidence threshold"
                description="Minimum confidence (0–1) required to accept a decision-model choice. Defaults to 0.5."
                min={0}
                max={1}
                step={0.05}
                data-testid="ai-config-decision-confidence-threshold"
                value={asNumber(config.decisionConfidenceThreshold)}
                onChange={(v) =>
                  setField('decisionConfidenceThreshold', v === '' ? undefined : Number(v))
                }
              />
            </Grid.Col>
          </Grid>

          <Divider label="Processor" labelPosition="left" />

          <Grid gap="md">
            {showProcessorFields && (
              <>
                <Grid.Col span={{ base: 12, md: 6 }}>
                  <TextInput
                    label="Processor ID"
                    value={asString(config.processorId)}
                    onChange={(e) => setField('processorId', e.currentTarget.value)}
                  />
                </Grid.Col>
                <Grid.Col span={{ base: 12, md: 6 }}>
                  <TextInput
                    label="Processor key"
                    value={asString(config.processorKey)}
                    onChange={(e) => setField('processorKey', e.currentTarget.value)}
                  />
                </Grid.Col>
              </>
            )}
            <Grid.Col span={12}>
              <Textarea
                label="Prompt template"
                description="Supports {{}} variable resolution."
                minRows={3}
                value={asString(config.promptTemplate)}
                onChange={(e) => setField('promptTemplate', e.currentTarget.value)}
              />
            </Grid.Col>
            <Grid.Col span={12}>
              <Textarea
                label="Instructions"
                description="Alias override for the processor's system prompt."
                minRows={2}
                value={asString(config.instructions)}
                onChange={(e) => setField('instructions', e.currentTarget.value)}
              />
            </Grid.Col>
          </Grid>

          <Divider label="Behaviour" labelPosition="left" />

          <Grid gap="md">
            <Grid.Col span={{ base: 12, md: 3 }}>
              <NumberInput
                label="Max turns"
                min={0}
                value={asNumber(config.maxTurns)}
                onChange={(v) => setField('maxTurns', v === '' ? undefined : Number(v))}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 3 }}>
              <Select
                label="On max turns"
                data={MAX_TURNS_OPTIONS}
                value={asString(config.onMaxTurnsExceeded) || null}
                onChange={(v) => setField('onMaxTurnsExceeded', v)}
                clearable
                comboboxProps={{ withinPortal: true }}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 3 }}>
              <NumberInput
                label="Temperature"
                min={0}
                max={2}
                step={0.1}
                value={asNumber(config.temperature)}
                onChange={(v) => setField('temperature', v === '' ? undefined : Number(v))}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 3 }}>
              <NumberInput
                label="Confidence threshold"
                min={0}
                max={1}
                step={0.05}
                value={asNumber(config.confidenceThreshold)}
                onChange={(v) => setField('confidenceThreshold', v === '' ? undefined : Number(v))}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 3 }}>
              <NumberInput
                label="Max tokens"
                min={0}
                value={asNumber(config.maxTokens)}
                onChange={(v) => setField('maxTokens', v === '' ? undefined : Number(v))}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <Select
                label="Context mode"
                data={CONTEXT_MODE_OPTIONS}
                value={asString(config.contextMode) || null}
                onChange={(v) => setField('contextMode', v)}
                clearable
                comboboxProps={{ withinPortal: true }}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 3 }}>
              <Switch
                label="Generate opening message"
                mt="xl"
                checked={Boolean(config.generateOpeningMessage)}
                onChange={(e) => setField('generateOpeningMessage', e.currentTarget.checked)}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <Switch
                label="Use AI validation fallback"
                description="Route answers that fail validation through this processor (or the questionnaire moderator) until the extracted value fits the rules."
                mt="xl"
                data-testid="ai-config-validation-fallback"
                checked={config.validationFallback === true}
                onChange={(e) => setField('validationFallback', e.currentTarget.checked)}
              />
            </Grid.Col>
            {config.validationFallback === true && (
              <Grid.Col span={12}>
                <Textarea
                  label="Validation fallback instructions"
                  description="Optional extra guidance appended to the validation-fallback prompt."
                  minRows={2}
                  data-testid="ai-config-validation-fallback-instructions"
                  value={asString(config.validationFallbackInstructions)}
                  onChange={(e) =>
                    setField('validationFallbackInstructions', e.currentTarget.value)
                  }
                />
              </Grid.Col>
            )}
          </Grid>

          <JsonEditorField
            data-testid="ai-config-target-schema"
            label="Target schema (optional JSON)"
            value={config.targetSchema}
            minRows={5}
            helpText="When set, the AI is asked to return JSON conforming to this schema."
            onChange={(next) => setField('targetSchema', next)}
          />

          {showTools && (
            <ToolAccessPanel
              toolCodes={config.toolCodes}
              toolSelection={config.toolSelection}
              onToolCodesChange={(codes) => setField('toolCodes', codes)}
              onToolSelectionChange={(selection: ToolSelectionValue | undefined) =>
                setField('toolSelection', selection)
              }
            />
          )}

          <Text size="xs" c="dimmed">
            Other aiConfig keys (contextAttributes, rag, …) are preserved unchanged. Switch to JSON
            to edit them.
          </Text>
        </Stack>
      )}

      {mode === 'json' && !jsonValid && (
        <Button size="xs" variant="subtle" color="red" onClick={() => switchMode('fields')}>
          Return to fields
        </Button>
      )}
    </Stack>
  );
}

type AiProcessorRow = {
  id?: string;
  key?: string;
  name?: string;
};

/**
 * Question AI Processor editor: pick a reusable AI Processor by name/key, then
 * optionally open the collapsible inline overrides (the structured field editor
 * + JSON mode). Inline values override the processor; the processor overrides
 * global defaults. Editing a question normally means changing this reference,
 * never editing the processor inline.
 */
export function QuestionAiConfigExtras({
  formState,
  updateField,
}: {
  formState: Record<string, unknown>;
  updateField: (name: string, value: unknown) => void;
}) {
  const config = readAiConfig(formState.aiConfig);
  const [overridesOpen, setOverridesOpen] = useState(false);

  const processorsQuery = useQuery({
    queryKey: ['ai-processors', 'options'],
    queryFn: async () => {
      const { data } = await conversationApi.get('/ai/processors', {
        params: { limit: 500 },
      });
      return getArrayPayload(data) as AiProcessorRow[];
    },
    staleTime: 300_000,
  });

  const options = (processorsQuery.data ?? []).map((row) => ({
    value: String(row.id),
    label: row.name ? `${row.name} (${row.key})` : String(row.key ?? row.id),
  }));

  // `configId` is a legacy alias from an earlier iteration; prefer processorId.
  const selectedProcessorId = config.processorId
    ? String(config.processorId)
    : config.configId
      ? String(config.configId)
      : null;

  const setConfig = (next: Record<string, unknown>) => updateField('aiConfig', next);

  const selectProcessor = (value: string | null) => {
    const next: Record<string, unknown> = { ...config };
    delete next.configId;
    if (!value) {
      delete next.processorId;
    } else {
      next.processorId = value;
    }
    setConfig(next);
  };

  return (
    <Stack gap="md" data-testid="question-ai-config">
      <Select
        label="AI Processor"
        description="The reusable AI configuration this question uses. Editing a question only changes this reference; inline overrides below take precedence."
        data-testid="question-ai-config-picker"
        data={options}
        value={selectedProcessorId}
        searchable
        clearable
        placeholder={processorsQuery.isLoading ? 'Loading…' : 'Select an AI Processor'}
        nothingFoundMessage="No AI Processors yet"
        onChange={selectProcessor}
        comboboxProps={{ withinPortal: true }}
      />

      <Button
        size="xs"
        variant="subtle"
        onClick={() => setOverridesOpen((open) => !open)}
        data-testid="question-ai-config-overrides-toggle"
      >
        {overridesOpen ? 'Hide inline overrides' : 'Show inline overrides'}
      </Button>
      <Collapse expanded={overridesOpen} data-testid="question-ai-config-overrides">
        <AiConfigEditor
          value={config}
          onChange={setConfig}
          hideHeading
          showProcessorFields={false}
        />
      </Collapse>
    </Stack>
  );
}

/** Adapter used by the Questions form (`renderCreateExtras`). */
export function renderQuestionAiConfigExtras({
  formState,
  updateField,
}: {
  formState: Record<string, unknown>;
  updateField: (name: string, value: unknown) => void;
}) {
  return <QuestionAiConfigExtras formState={formState} updateField={updateField} />;
}

/** Adapter for the AI Processors page — edits the `configJson` bundle. */
export function renderConfigJsonExtras({
  formState,
  updateField,
}: {
  formState: Record<string, unknown>;
  updateField: (name: string, value: unknown) => void;
}) {
  return (
    <AiConfigEditor
      value={formState.configJson}
      onChange={(next) => updateField('configJson', next)}
      showProcessorFields={false}
      showTools={false}
    />
  );
}

/** Exported for tests: the raw JSON preview of a config value. */
export const previewAiConfigJson = (value: unknown) => stringifyAiConfig(value);
