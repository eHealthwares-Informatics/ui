import {
  buildSelector,
  normalizeSelector,
  parseAiConfigJson,
  readAiConfig,
  setAiConfigField,
  stringifyAiConfig,
} from './ai-config';

describe('aiConfig helpers', () => {
  it('normalizes direct and openrouter selectors', () => {
    expect(
      normalizeSelector({ routing: 'direct', provider: 'anthropic', model: 'claude' })
    ).toEqual({ routing: 'direct', provider: 'anthropic', model: 'claude' });
    expect(normalizeSelector({ routing: 'openrouter', model: 'openai/gpt-4o' })).toEqual({
      routing: 'openrouter',
      model: 'openai/gpt-4o',
    });
    expect(normalizeSelector({ model: 'legacy-string' })).toBeUndefined();
    expect(normalizeSelector(null)).toBeUndefined();
  });

  it('supports direct microsoft decision model selectors', () => {
    expect(
      normalizeSelector({
        routing: 'direct',
        provider: 'microsoft',
        model: 'microsoft-decision-1.1',
      })
    ).toEqual({
      routing: 'direct',
      provider: 'microsoft',
      model: 'microsoft-decision-1.1',
    });
    expect(buildSelector('direct', 'microsoft', 'microsoft-decision-1.1')).toEqual({
      routing: 'direct',
      provider: 'microsoft',
      model: 'microsoft-decision-1.1',
    });
  });

  it('builds selectors only with the fields the routing owns', () => {
    expect(buildSelector('direct', 'gemini', 'gemini-1.5-pro')).toEqual({
      routing: 'direct',
      provider: 'gemini',
      model: 'gemini-1.5-pro',
    });
    expect(buildSelector('openrouter', 'openai', 'anthropic/claude-3.5-sonnet')).toEqual({
      routing: 'openrouter',
      model: 'anthropic/claude-3.5-sonnet',
    });
  });

  it('sets and deletes a field without dropping unrelated keys', () => {
    const base = {
      processorKey: 'p1',
      model: { routing: 'direct', provider: 'openai', model: 'a' },
    };
    const withTemp = setAiConfigField(base, 'temperature', 0.2);
    expect(withTemp).toEqual({ ...base, temperature: 0.2 });
    expect(base).not.toHaveProperty('temperature');

    expect(setAiConfigField(withTemp, 'temperature', '')).toEqual(base);
    expect(setAiConfigField(withTemp, 'temperature', undefined)).toEqual(base);
  });

  it('round-trips a config through JSON without losing keys', () => {
    const config = {
      model: { routing: 'direct', provider: 'openai', model: 'gpt-4o' },
      fallbackModel: { routing: 'openrouter', model: 'anthropic/claude-3.5-sonnet' },
      maxTurns: 3,
      rag: { enabled: true, topK: 5 },
      customUnknown: ['keep', 'me'],
    };

    const parsed = parseAiConfigJson(stringifyAiConfig(config));
    expect(parsed).toEqual({ ok: true, value: config });
  });

  it('rejects invalid JSON and non-object JSON', () => {
    const invalid = parseAiConfigJson('{ not json');
    expect(invalid.ok).toBe(false);
    expect(invalid).toHaveProperty('error');

    expect(parseAiConfigJson('[1,2,3]')).toEqual({
      ok: false,
      error: 'AI config must be a JSON object',
    });
    expect(parseAiConfigJson('')).toEqual({ ok: true, value: {} });
  });

  it('reads only plain objects as config', () => {
    expect(readAiConfig(undefined)).toEqual({});
    expect(readAiConfig([1, 2])).toEqual({});
    expect(readAiConfig({ a: 1 })).toEqual({ a: 1 });
  });
});
