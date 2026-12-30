import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DispatchEnabledSwitch } from './schema';

const { patchMock } = vi.hoisted(() => ({ patchMock: vi.fn() }));

vi.mock('@/lib/conversation-api', () => ({
  conversationApi: { patch: patchMock, get: vi.fn() },
}));

function renderSwitch(row: Record<string, unknown>) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <DispatchEnabledSwitch row={row} />
    </QueryClientProvider>
  );
}

const input = () => screen.getByTestId('dispatch-enabled-d1') as HTMLInputElement;

describe('DispatchEnabledSwitch', () => {
  beforeEach(() => {
    patchMock.mockReset();
    patchMock.mockResolvedValue({ data: {} });
  });

  it('toggles the row off immediately and PATCHes the dispatch', async () => {
    renderSwitch({ id: 'd1', enabled: true, organizationId: 'org1' });

    expect(input().checked).toBe(true);

    fireEvent.click(input());

    // Optimistic: the control reflects the new state before the refetch.
    expect(input().checked).toBe(false);
    expect(screen.getByText('Disabled')).toBeInTheDocument();

    await waitFor(() =>
      expect(patchMock).toHaveBeenCalledWith(
        '/notification-dispatches/d1',
        { enabled: false, organizationId: 'org1' },
        { params: { organizationId: 'org1' } }
      )
    );
  });

  it('toggles a disabled row back on', async () => {
    renderSwitch({ id: 'd1', enabled: false, organizationId: null });

    expect(input().checked).toBe(false);

    fireEvent.click(input());

    expect(input().checked).toBe(true);
    await waitFor(() =>
      expect(patchMock).toHaveBeenCalledWith(
        '/notification-dispatches/d1',
        { enabled: true, organizationId: null },
        undefined
      )
    );
  });

  it('reverts the switch when the PATCH fails', async () => {
    patchMock.mockRejectedValue(new Error('nope'));
    renderSwitch({ id: 'd1', enabled: true, organizationId: 'org1' });

    fireEvent.click(input());
    expect(input().checked).toBe(false);

    await waitFor(() => expect(input().checked).toBe(true));
    expect(screen.getByText('Enabled')).toBeInTheDocument();
  });
});
