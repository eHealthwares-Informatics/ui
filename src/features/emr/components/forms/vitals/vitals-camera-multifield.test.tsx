import { fireEvent, render, screen, waitFor } from '@test-utils';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DynamicFormFields, type FormData } from '../../documentation/dynamic-form';

vi.mock('./load-opencv', () => ({
  OPENCV_EXPECTED_BYTES: 8_053_876,
  heartbeatAssetUrl: (file: string) => `/emr/heartbeat/${file}`,
  loadOpenCv: vi.fn(async () => ({ Mat: {} })),
}));

vi.mock('./heartbeat', () => {
  class HeartbeatMock {
    static instances: HeartbeatMock[] = [];
    options: {
      onBpm?: (bpm: number) => void;
      onRespiratoryRate?: (rate: number) => void;
      onHrv?: (hrv: { rmssdMs: number; sdnnMs: number }) => void;
      onWaveform?: (waveform: {
        version: number;
        source: string;
        sampleRateHz: number;
        durationMs: number;
        capturedAt: string;
        samples: number[];
      }) => void;
    };
    constructor(
      _video: unknown,
      _canvas: unknown,
      _classifier: string,
      options: HeartbeatMock['options']
    ) {
      this.options = options;
      HeartbeatMock.instances.push(this);
    }
    async init() {}
    stop() {}
    getActiveDeviceId() {
      return 'camera-1';
    }
    getLastBpm() {
      return 72;
    }
  }
  return { Heartbeat: HeartbeatMock };
});

import { Heartbeat } from './heartbeat';

const schema = {
  fields: [
    {
      key: 'heartRate',
      label: 'Heart Rate (bpm)',
      type: 'vitals-camera' as const,
      required: true,
      vitals: {
        durationSeconds: 25,
        targets: {
          respiratoryRate: 'respiratoryRate',
          hrv: 'hrv',
          waveform: 'rppgWaveform',
        },
      },
    },
    { key: 'respiratoryRate', label: 'Respiratory Rate (/min)', type: 'number' as const },
    { key: 'hrv', label: 'HRV (RMSSD ms)', type: 'number' as const },
    { key: 'rppgWaveform', label: 'rPPG waveform', type: 'rppg-waveform' as const },
  ],
};

function Harness({ onData }: { onData: (data: FormData) => void }) {
  const [data, setData] = useState<FormData>({});
  return (
    <DynamicFormFields
      schema={schema}
      value={data}
      onChange={(next) => {
        setData(next);
        onData(next);
      }}
    />
  );
}

describe('vitals-camera multi-field filling', () => {
  beforeEach(() => {
    (Heartbeat as unknown as { instances: unknown[] }).instances = [];
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn(async () => ({ getTracks: () => [] })),
        enumerateDevices: vi.fn(async () => []),
      },
    });
  });

  it('writes heart rate plus configured sibling respiratory-rate and HRV fields', async () => {
    let latest: FormData = {};
    render(<Harness onData={(next) => (latest = next)} />);
    fireEvent.click(screen.getByTestId('vitals-camera-start'));

    await waitFor(() =>
      expect((Heartbeat as unknown as { instances: unknown[] }).instances.length).toBeGreaterThan(0)
    );
    const instance = (
      Heartbeat as unknown as {
        instances: Array<{
          options: {
            onBpm: (bpm: number) => void;
            onRespiratoryRate: (rate: number) => void;
            onHrv: (hrv: { rmssdMs: number; sdnnMs: number }) => void;
            onWaveform: (waveform: {
              version: number;
              source: string;
              sampleRateHz: number;
              durationMs: number;
              capturedAt: string;
              samples: number[];
            }) => void;
          };
        }>;
      }
    ).instances[0];

    const waveform = {
      version: 1,
      source: 'rppg-green-filtered',
      sampleRateHz: 30,
      durationMs: 6000,
      capturedAt: '2026-12-22T00:00:00.000Z',
      samples: [0.1, -0.2, 0.3],
    };

    // These callbacks may fire in the same tick; sibling writes must merge.
    for (let i = 0; i < 3; i += 1) {
      instance.options.onBpm(72);
      instance.options.onRespiratoryRate(16);
    }
    for (let i = 0; i < 4; i += 1) {
      instance.options.onHrv({ rmssdMs: 42, sdnnMs: 50 });
    }
    instance.options.onWaveform(waveform);

    await waitFor(() => {
      expect(latest).toEqual({
        heartRate: 72,
        respiratoryRate: 16,
        hrv: 42,
        rppgWaveform: waveform,
      });
    });
  });
});
