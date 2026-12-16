/**
 * Helpers for the per-question `aiConfig` editor.
 *
 * The backend stores `aiConfig` as a free-form Mixed object (see
 * conversation/src/shared/domain/ai-question-config.ts). The UI edits the
 * model selection as structured fields while keeping the rest of the object
 * intact, and offers a raw JSON mode for everything else.
 */

export type AiRouting = 'direct' | 'openrouter';

export type AiDirectProvider =
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'deepseek'
  | 'grok'
  | 'microsoft';

export type AIModelSelector =
  | { routing: 'direct'; provider: AiDirectProvider; model: string }
  | { routing: 'openrouter'; model: string };

export type AIQuestionConfig = Record<string, unknown> & {
  model?: AIModelSelector;
  fallbackModel?: AIModelSelector;
  /** Optional decision model used when an option answer fails validation. */
  decisionModel?: AIModelSelector;
  /** Minimum confidence (0–1) to accept a decision-model choice. */
  decisionConfidenceThreshold?: number;
};

export const AI_DIRECT_PROVIDERS: AiDirectProvider[] = [
  'openai',
  'anthropic',
  'gemini',
  'deepseek',
  'grok',
  'microsoft',
];

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/**
 * Reads a stored selector. Returns `undefined` for missing/legacy values so the
 * caller can show an empty selector instead of inventing data.
 */
export function normalizeSelector(value: unknown): AIModelSelector | undefined {
  if (!isPlainObject(value)) {
    return undefined;
  }
  const routing = value.routing;
  const model = typeof value.model === 'string' ? value.model : '';
  if (routing === 'openrouter') {
    return { routing: 'openrouter', model };
  }
  if (routing === 'direct') {
    const provider = AI_DIRECT_PROVIDERS.includes(value.provider as AiDirectProvider)
      ? (value.provider as AiDirectProvider)
      : 'openai';
    return { routing: 'direct', provider, model };
  }
  return undefined;
}

/** Builds the selector object stored on `aiConfig.model` / `fallbackModel`. */
export function buildSelector(
  routing: AiRouting,
  provider: AiDirectProvider,
  model: string
): AIModelSelector {
  return routing === 'openrouter'
    ? { routing: 'openrouter', model }
    : { routing: 'direct', provider, model };
}

/**
 * Immutably sets (or removes, for null/undefined/empty) one key of the config.
 * Unknown keys are always preserved so structured edits never drop data that is
 * only editable through JSON mode.
 */
export function setAiConfigField(
  base: unknown,
  key: string,
  value: unknown
): Record<string, unknown> {
  const next: Record<string, unknown> = isPlainObject(base) ? { ...base } : {};
  if (value === undefined || value === null || value === '') {
    delete next[key];
  } else {
    next[key] = value;
  }
  return next;
}

export function readAiConfig(value: unknown): Record<string, unknown> {
  return isPlainObject(value) ? value : {};
}

export type ParsedAiConfig =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; error: string };

/** Parses the whole config from JSON mode. Only a JSON object is accepted. */
export function parseAiConfigJson(text: string): ParsedAiConfig {
  if (!text.trim()) {
    return { ok: true, value: {} };
  }
  try {
    const parsed = JSON.parse(text);
    if (!isPlainObject(parsed)) {
      return { ok: false, error: 'AI config must be a JSON object' };
    }
    return { ok: true, value: parsed };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Invalid JSON',
    };
  }
}

export function stringifyAiConfig(value: unknown): string {
  return JSON.stringify(readAiConfig(value), null, 2);
}
