import { Text } from '@mantine/core';
import { ColumnDataType, ColumnTypeFilters } from '@/features/rxsoft/types';
import type { ModelConfig } from '@/features/shared/model-schema';
import { conversationApi } from '@/lib/conversation-api';

const truncate = (value: unknown, max = 70): string => {
  const text = String(value ?? '');
  return text.length <= max ? text : `${text.slice(0, max)}…`;
};

const preText = (value: unknown) => {
  if (value === null || value === undefined || value === '') {
    return (
      <Text size="xs" c="dimmed">
        —
      </Text>
    );
  }
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  return (
    <Text
      component="pre"
      size="xs"
      style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0 }}
    >
      {text}
    </Text>
  );
};

export const aiRequestLogsConfig: ModelConfig = {
  id: 'ai-request-logs',
  apiProvider: conversationApi,
  title: 'AI Request Logs',
  description:
    'Full request/response audit for AI calls — prompts, completions, tokens and errors.',
  endpoint: '/ai/request-logs',
  canDelete: false,
  copyRowIdOnSn: true,
  columns: [
    {
      key: 'model',
      label: 'Model',
      filters: ColumnTypeFilters.STRING,
      render: (row) => {
        const provider = String(row.provider ?? '').trim();
        const model = String(row.model ?? '').trim();
        if (provider && model) {
          return `${provider}/${model}`;
        }
        return model || provider || '—';
      },
    },
    { key: 'routing', label: 'Routing' },
    { key: 'callType', label: 'Call Type' },
    {
      key: 'outcome',
      label: 'Outcome',
      render: (row) => (
        <Text size="xs" fw={600} c={row.outcome === 'success' ? 'green.7' : 'red.7'}>
          {String(row.outcome ?? '—')}
        </Text>
      ),
    },
    {
      key: 'latencyMs',
      label: 'Latency',
      render: (row) => `${Number(row.latencyMs ?? 0)} ms`,
    },
    {
      key: 'userMessage',
      label: 'Request',
      render: (row) => truncate(row.userMessage),
    },
    {
      key: 'responseText',
      label: 'Response',
      render: (row) => truncate(row.responseText ?? row.error),
    },
    {
      key: 'processorKey',
      label: 'Processor',
      render: (row) => String(row.processorKey ?? row.processorId ?? '—'),
    },
    { key: 'source', label: 'Source' },
    {
      key: 'calledAt',
      label: 'Called',
      dataType: ColumnDataType.DATE,
      sortable: true,
    },
  ],
  view: {
    endpoint: '/ai/request-logs/:id',
    title: 'AI Request Log Details',
    fieldGroups: [
      {
        title: 'Request',
        fields: [
          { key: 'calledAt', label: 'Called' },
          { key: 'provider', label: 'Provider' },
          { key: 'model', label: 'Model' },
          { key: 'routing', label: 'Routing' },
          { key: 'callType', label: 'Call Type' },
          { key: 'source', label: 'Source' },
          { key: 'processorKey', label: 'Processor Key' },
          { key: 'processorId', label: 'Processor ID' },
          { key: 'conversationId', label: 'Conversation ID' },
          { key: 'questionId', label: 'Question ID' },
          {
            key: 'userMessage',
            label: 'User Message',
            col: 12,
            render: (value) => preText(value),
          },
          {
            key: 'systemPrompt',
            label: 'System Prompt',
            col: 12,
            render: (value) => preText(value),
          },
          {
            key: 'history',
            label: 'History',
            col: 12,
            render: (value) => preText(value),
          },
          { key: 'responseFormat', label: 'Response Format' },
          { key: 'temperature', label: 'Temperature' },
          { key: 'maxTokens', label: 'Max Tokens' },
        ],
      },
      {
        title: 'Response',
        fields: [
          {
            key: 'responseText',
            label: 'Response Message',
            col: 12,
            render: (value) => preText(value),
          },
          {
            key: 'error',
            label: 'Error',
            col: 12,
            render: (value) => preText(value),
          },
          { key: 'providerResponseId', label: 'Provider Response ID' },
          { key: 'promptTokens', label: 'Prompt Tokens' },
          { key: 'completionTokens', label: 'Completion Tokens' },
          { key: 'totalTokens', label: 'Total Tokens' },
          { key: 'latencyMs', label: 'Latency (ms)' },
          { key: 'outcome', label: 'Outcome' },
        ],
      },
    ],
  },
};
