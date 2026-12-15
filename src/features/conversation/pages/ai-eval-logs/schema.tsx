import { ColumnDataType, ColumnTypeFilters } from '@/features/rxsoft/types';
import type { ModelConfig } from '@/features/shared/model-schema';
import { conversationApi } from '@/lib/conversation-api';
import { shortText } from '../../schemas/helpers';

const score = (value: unknown) => Number(value ?? 0).toFixed(3);

export const aiEvalLogsConfig: ModelConfig = {
  id: 'ai-eval-logs',
  apiProvider: conversationApi,
  title: 'AI Eval Logs',
  description:
    'Audit trail of instruction improvement runs — per-response and whole-path scores, dual promotion decisions, and per-example/per-dialogue detail.',
  endpoint: '/ai/eval-logs',
  columns: [
    {
      key: 'questionId',
      label: 'Question ID',
      render: (row) => shortText(row.questionId),
      filters: ColumnTypeFilters.STRING,
    },
    {
      key: 'currentScore',
      label: 'Response current',
      render: (row) => score(row.currentScore),
    },
    {
      key: 'candidateScore',
      label: 'Response candidate',
      render: (row) => score(row.candidateScore),
    },
    {
      key: 'marginDelta',
      label: 'Response margin',
      render: (row) => score(row.marginDelta),
    },
    {
      key: 'currentPathScore',
      label: 'Path current',
      render: (row) => score(row.currentPathScore),
    },
    {
      key: 'candidatePathScore',
      label: 'Path candidate',
      render: (row) => score(row.candidatePathScore),
    },
    {
      key: 'pathMarginDelta',
      label: 'Path margin',
      render: (row) => score(row.pathMarginDelta),
    },
    {
      key: 'goldSetSize',
      label: 'Gold set',
      render: (row) => `${Number(row.goldSetCorrect ?? 0)}/${Number(row.goldSetSize ?? 0)}`,
    },
    {
      key: 'accuracy',
      label: 'Accuracy',
      render: (row) => {
        const size = Number(row.goldSetSize ?? 0);
        if (!size) {
          return '—';
        }
        return score(Number(row.goldSetCorrect ?? 0) / size);
      },
    },
    {
      key: 'promoted',
      label: 'Dual gate',
      render: (row) =>
        row.promoted ? '✅ Promoted' : `❌ Rejected${row.pathPromoted ? ' (path ✓)' : ''}`,
    },
    {
      key: 'triggeredBy',
      label: 'Triggered By',
    },
    {
      key: 'createdAt',
      label: 'Created',
      dataType: ColumnDataType.DATE,
      sortable: true,
    },
  ],
  view: {
    endpoint: '/ai/eval-logs/:id',
    title: 'Eval Run Detail',
    fieldGroups: [
      {
        title: 'Scores',
        fields: [
          { key: 'questionId', label: 'Question ID' },
          { key: 'triggeredBy', label: 'Triggered by' },
          {
            key: 'currentScore',
            label: 'Response current',
            render: (value) => score(value),
          },
          {
            key: 'candidateScore',
            label: 'Response candidate',
            render: (value) => score(value),
          },
          { key: 'marginDelta', label: 'Response margin', render: (value) => score(value) },
          {
            key: 'currentPathScore',
            label: 'Path current',
            render: (value) => score(value),
          },
          {
            key: 'candidatePathScore',
            label: 'Path candidate',
            render: (value) => score(value),
          },
          { key: 'pathMarginDelta', label: 'Path margin', render: (value) => score(value) },
          {
            key: 'promoted',
            label: 'Dual gate',
            render: (value) => (value ? '✅ Promoted' : '❌ Rejected'),
          },
          {
            key: 'pathPromoted',
            label: 'Path gate',
            render: (value) => (value ? 'pass' : 'fail'),
          },
          { key: 'goldSetSize', label: 'Gold set size' },
          { key: 'goldSetCorrect', label: 'Gold set correct' },
          { key: 'candidateContent', label: 'Candidate content' },
        ],
      },
    ],
    lists: [
      {
        key: 'goldSetResults',
        title: 'Per-example results',
        columns: [
          { key: 'turnType', label: 'Turn type' },
          { key: 'subDialogueId', label: 'Sub-dialogue' },
          { key: 'input', label: 'Input' },
          { key: 'expectedOutput', label: 'Expected' },
          { key: 'predictedOutput', label: 'Predicted' },
          {
            key: 'correct',
            label: 'Correct',
            render: (value) => (value ? '✅' : '❌'),
          },
        ],
      },
      {
        key: 'pathResults',
        title: 'Per-dialogue path results',
        columns: [
          { key: 'subDialogueId', label: 'Sub-dialogue' },
          { key: 'turns', label: 'Turns' },
          { key: 'currentScore', label: 'Current', render: (value) => score(value) },
          { key: 'candidateScore', label: 'Candidate', render: (value) => score(value) },
          {
            key: 'expectedResolved',
            label: 'Expected resolved',
            render: (value) => (value ? 'yes' : 'no'),
          },
          {
            key: 'candidateResolved',
            label: 'Candidate resolved',
            render: (value) => (value ? 'yes' : 'no'),
          },
          { key: 'candidateTurnsToResolution', label: 'Candidate turns' },
          {
            key: 'candidateToolCallCorrectness',
            label: 'Tool correctness',
            render: (value) => score(value),
          },
          { key: 'candidateUserCorrections', label: 'Corrections' },
          { key: 'candidateRetries', label: 'Retries' },
        ],
      },
    ],
  },
};
