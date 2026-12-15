'use client';

import { Select } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { conversationApi } from '@/lib/conversation-api';

export type AiQuestionOption = {
  id: string;
  attribute: string;
  text: string;
  questionType?: string;
  renderMode?: string;
  processMode?: string;
  processorKey?: string | null;
  questionnaireId?: string;
  questionnaireCode?: string | null;
  questionnaireName?: string | null;
};

function formatLabel(question: AiQuestionOption): string {
  const scope = [question.questionnaireCode, question.questionnaireName]
    .filter(Boolean)
    .join(' · ');
  const text = question.text.length > 90 ? `${question.text.slice(0, 90)}…` : question.text;
  return `${scope ? `${scope} — ` : ''}${question.attribute}: ${text}`;
}

export type AiQuestionSelectProps = {
  value: string;
  onChange: (questionId: string) => void;
  label?: string;
  placeholder?: string;
  testId?: string;
};

/** Searchable picker limited to AI questions (from GET /ai/questions). */
export function AiQuestionSelect({
  value,
  onChange,
  label = 'AI question',
  placeholder = 'Search by question, attribute, questionnaire or processor…',
  testId = 'ai-question-select',
}: AiQuestionSelectProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 250);
  const [selectedFallback, setSelectedFallback] = useState<{
    value: string;
    label: string;
  } | null>(null);

  const query = useQuery({
    queryKey: ['ai-question-options', debouncedSearch],
    queryFn: async () => {
      const { data } = await conversationApi.get<{ data: AiQuestionOption[] }>('/ai/questions', {
        params: {
          search: debouncedSearch.trim() || undefined,
          limit: 50,
        },
      });
      return data.data ?? [];
    },
    staleTime: 60_000,
  });

  const selectedFromData = value
    ? query.data?.find((question) => question.id === value)
    : undefined;
  const selected = selectedFromData
    ? { value: selectedFromData.id, label: formatLabel(selectedFromData) }
    : selectedFallback;
  const options = useMemo(() => {
    const list = (query.data ?? []).map((question) => ({
      value: question.id,
      label: formatLabel(question),
    }));
    if (selected && !list.some((option) => option.value === selected.value)) {
      list.unshift(selected);
    }
    return list;
  }, [query.data, selected]);

  const handleChange = (next: string | null) => {
    const match = options.find((option) => option.value === next) ?? null;
    setSelectedFallback(match);
    setSearch(match?.label ?? '');
    onChange(next ?? '');
  };

  return (
    <Select
      label={label}
      placeholder={placeholder}
      data-testid={testId}
      style={{ flex: 1, maxWidth: 680 }}
      data={options}
      value={value || null}
      onChange={handleChange}
      searchable
      clearable
      searchValue={search}
      onSearchChange={setSearch}
      nothingFoundMessage={query.isLoading ? 'Searching AI questions…' : 'No AI questions found'}
      filter={({ options: available }) => available}
      comboboxProps={{ withinPortal: true }}
    />
  );
}
