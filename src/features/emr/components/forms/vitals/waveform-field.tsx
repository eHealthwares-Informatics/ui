import { Badge, Group, Stack, Text } from '@mantine/core';
import type { FormFieldSchema } from '../../../lib/emr-types';

export type StoredRppgWaveform = {
  version?: number;
  source?: string;
  sampleRateHz?: number;
  durationMs?: number;
  capturedAt?: string;
  samples?: number[];
  rawGreen?: number[];
  heartRateBpm?: number;
};

export function parseStoredWaveform(value: unknown): StoredRppgWaveform | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  const record = value as StoredRppgWaveform;
  if (
    !Array.isArray(record.samples) ||
    record.samples.length === 0 ||
    !record.samples.every((sample) => typeof sample === 'number' && Number.isFinite(sample))
  ) {
    return null;
  }
  return record;
}

/** Short human-readable summary for submissions/PDFs. */
export function describeWaveform(value: unknown): string | null {
  const waveform = parseStoredWaveform(value);
  if (!waveform) {
    return null;
  }
  const samples = waveform.samples ?? [];
  const rate =
    typeof waveform.sampleRateHz === 'number' && waveform.sampleRateHz > 0
      ? `${waveform.sampleRateHz.toFixed(0)} Hz`
      : null;
  const duration =
    typeof waveform.durationMs === 'number' && waveform.durationMs > 0
      ? `${(waveform.durationMs / 1000).toFixed(1)} s`
      : null;
  return [samples.length ? `${samples.length} samples` : null, duration, rate]
    .filter(Boolean)
    .join(' · ');
}

function buildPolyline(samples: number[]): string {
  if (samples.length === 0) {
    return '';
  }
  let min = samples[0];
  let max = samples[0];
  for (const value of samples) {
    if (value < min) {
      min = value;
    }
    if (value > max) {
      max = value;
    }
  }
  const range = max - min || 1;
  const width = 240;
  const height = 48;
  const padding = 2;
  const step = samples.length > 1 ? (width - padding * 2) / (samples.length - 1) : 0;
  return samples
    .map((value, index) => {
      const x = (padding + index * step).toFixed(1);
      const y = (padding + (1 - (value - min) / range) * (height - padding * 2)).toFixed(1);
      return `${x},${y}`;
    })
    .join(' ');
}

/** Read-only display of an rPPG waveform persisted in a form submission. */
export function WaveformField({ field, value }: { field: FormFieldSchema; value: unknown }) {
  const waveform = parseStoredWaveform(value);
  if (!waveform) {
    return (
      <Stack gap={4} data-testid="rppg-waveform-field">
        <Text size="sm" fw={500}>
          {field.label}
        </Text>
        <Text size="xs" c="dimmed">
          No rPPG waveform captured yet.
        </Text>
      </Stack>
    );
  }
  const samples = waveform.samples ?? [];
  const summary = describeWaveform(waveform) ?? `${samples.length} samples`;
  return (
    <Stack gap={4} data-testid="rppg-waveform-field">
      <Group gap="xs" justify="space-between" wrap="wrap">
        <Text size="sm" fw={500}>
          {field.label}
        </Text>
        <Badge size="xs" variant="light" color="teal">
          {summary}
        </Badge>
      </Group>
      <svg
        viewBox="0 0 240 48"
        aria-label={`${field.label} waveform (${summary})`}
        data-testid="rppg-waveform-graph"
        style={{
          width: '100%',
          maxWidth: 420,
          height: 48,
          borderRadius: 6,
          background: 'var(--mantine-color-dark-8)',
        }}
      >
        <polyline
          points={buildPolyline(samples)}
          fill="none"
          stroke="var(--mantine-color-teal-4)"
          strokeWidth={1.2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <Text size="xs" c="dimmed">
        Filtered green pulse waveform
        {Array.isArray(waveform.rawGreen) && waveform.rawGreen.length > 0
          ? ' + raw forehead green channel'
          : ''}{' '}
        stored in submission data
        {typeof waveform.heartRateBpm === 'number'
          ? ` · ${waveform.heartRateBpm.toFixed(0)} bpm at capture`
          : ''}
        .
      </Text>
    </Stack>
  );
}
