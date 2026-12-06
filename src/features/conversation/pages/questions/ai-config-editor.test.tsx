import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent, within } from '@test-utils';
import { vi } from 'vitest';
import { AiConfigEditor } from './ai-config-editor';

vi.mock('@/lib/conversation-api', () => ({
  conversationApi: {
    get: vi.fn().mockResolvedValue({ data: { data: [] } }),
  },
}));

const CONFIG = {
  model: { routing: 'direct', provider: 'openai', model: 'gpt-4o' },
  fallbackModel: { routing: 'openrouter', model: 'anthropic/claude-3.5-sonnet' },
  maxTurns: 3,
  customUnknown: { keep: true },
};

function renderEditor(onChange: (value: Record<string, unknown>) => void = () => {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AiConfigEditor value={CONFIG} onChange={onChange} models={[]} showTools={false} />
    </QueryClientProvider>
  );
}

describe('AiConfigEditor', () => {
  it('renders primary and fallback models as separate structured selectors', () => {
    renderEditor();

    const primary = screen.getByTestId('ai-config-model');
    const fallback = screen.getByTestId('ai-config-fallback-model');

    expect(within(primary).getByTestId('ai-config-model-model')).toHaveValue('gpt-4o');
    expect(within(fallback).getByTestId('ai-config-fallback-model-model')).toHaveValue(
      'anthropic/claude-3.5-sonnet'
    );
    expect(within(primary).getByTestId('ai-config-model-provider')).toBeInTheDocument();
    // OpenRouter fallback has no provider select, only routing + model.
    expect(
      within(fallback).queryByTestId('ai-config-fallback-model-provider')
    ).not.toBeInTheDocument();
  });

  it('round-trips the whole config through JSON mode', async () => {
    renderEditor();

    await userEvent.click(screen.getByRole('radio', { name: 'JSON' }));

    const textarea = screen.getByTestId('ai-config-json-input') as HTMLTextAreaElement;
    expect(textarea.value).toContain('"fallbackModel"');
    expect(textarea.value).toContain('anthropic/claude-3.5-sonnet');
    expect(textarea.value).toContain('"customUnknown"');
  });

  it('keeps the last valid value and blocks returning to fields on invalid JSON', async () => {
    const onChange = vi.fn();
    renderEditor(onChange);

    await userEvent.click(screen.getByRole('radio', { name: 'JSON' }));

    const textarea = screen.getByTestId('ai-config-json-input');
    await userEvent.clear(textarea);
    await userEvent.type(textarea, '{{');

    expect(screen.getByTestId('ai-config-json-error')).toHaveTextContent(/unexpected|expected/i);
    // Invalid JSON never reaches the form state.
    expect(onChange).not.toHaveBeenCalledWith(expect.anything());
    expect(onChange).toHaveBeenCalledTimes(0);

    await userEvent.click(screen.getByRole('radio', { name: 'Fields' }));
    // Still in JSON mode because the text is invalid.
    expect(screen.getByTestId('ai-config-json-input')).toBeInTheDocument();
  });
});
