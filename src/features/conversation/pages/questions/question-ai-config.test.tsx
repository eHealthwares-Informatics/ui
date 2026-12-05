import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent, waitFor } from '@test-utils';
import { vi } from 'vitest';
import { conversationApi } from '@/lib/conversation-api';
import { QuestionAiConfigExtras } from './ai-config-editor';

vi.mock('@/lib/conversation-api', () => ({
  conversationApi: { get: vi.fn() },
}));

function renderExtras(formState: Record<string, unknown>, updateField = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <QuestionAiConfigExtras formState={formState} updateField={updateField} />
    </QueryClientProvider>
  );
  return updateField;
}

describe('QuestionAiConfigExtras', () => {
  beforeEach(() => {
    (conversationApi.get as any).mockResolvedValue({
      data: { data: [{ id: 'cfg-1', key: 'shared', name: 'Shared config' }] },
    });
  });

  it('renders the picker and expands inline overrides', async () => {
    renderExtras({ aiConfig: {} });

    await waitFor(() =>
      expect(screen.getByTestId('question-ai-config-picker')).toBeInTheDocument()
    );

    expect(screen.getByTestId('question-ai-config-overrides-toggle')).toBeInTheDocument();
    await userEvent.click(screen.getByTestId('question-ai-config-overrides-toggle'));
    expect(screen.getByTestId('ai-config-editor')).toBeInTheDocument();
  }, 15000);

  it('stores the selected AI Processor id on aiConfig.processorId', async () => {
    const updateField = renderExtras({ aiConfig: {} });

    await waitFor(() =>
      expect(screen.getByTestId('question-ai-config-picker')).toBeInTheDocument()
    );

    await userEvent.click(screen.getByTestId('question-ai-config-picker'));
    const option = await screen.findByText('Shared config (shared)');
    await userEvent.click(option);

    expect(updateField).toHaveBeenCalledWith(
      'aiConfig',
      expect.objectContaining({ processorId: 'cfg-1' })
    );
  }, 15000);
});
