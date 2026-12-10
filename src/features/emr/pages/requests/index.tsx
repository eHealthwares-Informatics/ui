import { Group } from '@mantine/core';
import { useMemo } from 'react';
import { DataPageShell } from '@/components/page/data-page-shell';
import { RequestCreateActions } from '../../components/requests/request-create-actions';
import { RequestRowActions } from '../../components/requests/request-row-actions';
import { requestsConfig } from './schema';

export function RequestsPage() {
  const config = useMemo(
    () => ({
      ...requestsConfig,
      // Create lives in the header actions (New Request + per-type buttons).
      canCreate: false,
      renderHeaderActions: ({
        refresh,
      }: {
        rows: Record<string, unknown>[];
        refresh: () => void;
      }) => <RequestCreateActions refresh={refresh} />,
      columns: [
        ...requestsConfig.columns,
        {
          key: 'actions',
          label: '',
          render: (row: Record<string, unknown>) => (
            <Group gap={4} wrap="nowrap">
              <RequestRowActions row={row} />
            </Group>
          ),
        },
      ],
    }),
    []
  );

  return <DataPageShell config={config as typeof requestsConfig} />;
}
