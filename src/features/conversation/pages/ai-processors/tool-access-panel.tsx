import {
  Divider,
  Grid,
  MultiSelect,
  NumberInput,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { listToolOptions } from '../tools/api';

export type ToolSelectionValue = {
  mode?: 'direct' | 'model' | 'search';
  instructions?: string;
  maxDirectTools?: number;
  forceTool?: string;
  excludeTools?: string[];
};

type ToolRow = {
  code?: string;
  name?: string;
  kind?: string;
  scope?: string;
  sideEffect?: string;
  isActive?: boolean;
};

const WILDCARD = { value: '*', label: 'All active tools (except organisation-scoped)' };

const asStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) =>
      typeof item === 'string' ? item : String((item as { value?: unknown })?.value ?? '')
    )
    .filter(Boolean);
};

const asSelection = (value: unknown): ToolSelectionValue =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as ToolSelectionValue) : {};

function compactSelection(value: ToolSelectionValue): ToolSelectionValue | undefined {
  const next: ToolSelectionValue = {};
  if (value.mode) next.mode = value.mode;
  if (value.instructions?.trim()) next.instructions = value.instructions.trim();
  if (typeof value.maxDirectTools === 'number' && Number.isFinite(value.maxDirectTools)) {
    next.maxDirectTools = value.maxDirectTools;
  }
  if (value.forceTool?.trim()) next.forceTool = value.forceTool.trim();
  if (value.excludeTools?.length) next.excludeTools = value.excludeTools;
  return Object.keys(next).length > 0 ? next : undefined;
}

/**
 * Shared tool-grant editor (#73–#79). Used by the AI Processor form for the
 * first-class grant and by the question AI config for narrowing.
 */
export function ToolAccessPanel({
  toolCodes,
  toolSelection,
  onToolCodesChange,
  onToolSelectionChange,
}: {
  toolCodes?: unknown;
  toolSelection?: unknown;
  onToolCodesChange: (codes: string[]) => void;
  onToolSelectionChange: (selection: ToolSelectionValue | undefined) => void;
}) {
  const codes = asStringArray(toolCodes);
  const selection = asSelection(toolSelection);

  const toolsQuery = useQuery({
    queryKey: ['tools', 'options'],
    queryFn: async () => {
      const rows = await listToolOptions();
      return rows as ToolRow[];
    },
    staleTime: 60_000,
  });

  const toolOptions = (toolsQuery.data ?? [])
    .filter((tool) => tool.code)
    .map((tool) => ({
      value: String(tool.code),
      label: [
        String(tool.code),
        tool.name,
        tool.kind ? `[${tool.kind}${tool.scope ? `/${tool.scope}` : ''}]` : undefined,
      ]
        .filter(Boolean)
        .join(' — '),
    }));

  const updateSelection = (patch: Partial<ToolSelectionValue>) => {
    onToolSelectionChange(compactSelection({ ...selection, ...patch }));
  };

  return (
    <Stack gap="md">
      <Divider label="Tools" labelPosition="left" />
      <MultiSelect
        data-testid="tool-access-codes"
        label="Granted tools"
        description="The processor grant. A question may only narrow this list. Wildcards never include organisation-scoped tools."
        data={[WILDCARD, ...toolOptions]}
        value={codes}
        onChange={onToolCodesChange}
        searchable
        clearable
        placeholder="No tools granted"
        nothingFoundMessage={toolsQuery.isLoading ? 'Loading tools…' : 'No tools found'}
      />

      <Grid gap="md">
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Select
            data-testid="tool-access-mode"
            label="Selection mode"
            description="direct for small catalogs; search/model for large catalogs."
            data={[
              { value: 'direct', label: 'Direct (expose all)' },
              { value: 'model', label: 'Model (pick best match)' },
              { value: 'search', label: 'Search (large catalog)' },
            ]}
            value={selection.mode ?? null}
            onChange={(value) =>
              updateSelection({ mode: (value as ToolSelectionValue['mode']) ?? undefined })
            }
            clearable
            comboboxProps={{ withinPortal: true }}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <NumberInput
            data-testid="tool-access-max-direct"
            label="Max direct tools"
            description="Switch to routing above this count. Default 20."
            min={1}
            value={selection.maxDirectTools ?? ''}
            onChange={(value) =>
              updateSelection({
                maxDirectTools: value === '' ? undefined : Number(value),
              })
            }
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <TextInput
            data-testid="tool-access-force"
            label="Force tool code"
            description="Optional. Overrides selection for this config."
            value={selection.forceTool ?? ''}
            onChange={(event) => updateSelection({ forceTool: event.currentTarget.value })}
          />
        </Grid.Col>
        <Grid.Col span={12}>
          <MultiSelect
            data-testid="tool-access-excluded"
            label="Excluded tools"
            description="Remove these tools from the grant for this config."
            data={toolOptions}
            value={asStringArray(selection.excludeTools)}
            onChange={(value) => updateSelection({ excludeTools: value })}
            searchable
            clearable
          />
        </Grid.Col>
        <Grid.Col span={12}>
          <Textarea
            data-testid="tool-access-instructions"
            label="Selection instructions"
            description="Free-form guidance. Supports force:<tool> and exclude:<tool> directives."
            minRows={2}
            value={selection.instructions ?? ''}
            onChange={(event) => updateSelection({ instructions: event.currentTarget.value })}
          />
        </Grid.Col>
      </Grid>

      <Text size="xs" c="dimmed">
        Tools run through the shared ToolExecutor. Read tools are default; write tools stay inactive
        until explicitly approved.
      </Text>
    </Stack>
  );
}
