import { Button } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { RefreshCcw } from 'lucide-react';
import { useState } from 'react';
import { conversationApi } from '@/lib/conversation-api';
import { getApiErrorMessage } from '@/lib/get-api-error-message';

/** Channels page header action: clear the backend channel cache and reload the list. */
export function ChannelsHeaderActions({ refresh }: { refresh: () => void }) {
  const [busy, setBusy] = useState(false);

  const refreshCache = async () => {
    setBusy(true);
    try {
      await conversationApi.post('/channels/clear-cache');
      notifications.show({ color: 'green', message: 'Channel cache refreshed' });
      refresh();
    } catch (error) {
      notifications.show({
        color: 'red',
        message: `Failed to refresh channel cache: ${getApiErrorMessage(error)}`,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      data-testid="channels-refresh-cache"
      size="xs"
      variant="light"
      leftSection={<RefreshCcw size={14} />}
      loading={busy}
      onClick={refreshCache}
    >
      Refresh cache
    </Button>
  );
}
