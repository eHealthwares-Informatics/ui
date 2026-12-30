import { fireEvent, render, screen, waitFor } from '@test-utils';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DynamicFormFields, type FormData } from '../../documentation/dynamic-form';

vi.mock('./load-opencv', () => ({
  OPENCV_EXPECTED_BYTES: 8_053_876,
  heartbeatAssetUrl: (file: string) => `/emr/heartbeat/${file}`,
  loadOpenCv: vi.fn(async () => ({ Mat: {} })),
}));

vi.mock('./bp-model', () => ({
  predictBloodPressure: vi.fn(async () => ({ sbp: 124, dbp: 78, features: [] })),
}));

vi.mock('./heartbeat', () => {
  class HeartbeatMock {
    static instances: HeartbeatMock[] = [];
    options: {
      onWaveform?: (waveform: Record<string, unknown>) => void;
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

import { predictBloodPressure } from './bp-model';
import { Heartbeat } from './heartbeat';

const schema = {
  fields: [
    {
      key: 'heartRate',
      label: 'Heart Rate (bpm)',
      type: 'vitals-camera' as const,
      required: true,
      vitals: {
        durationSeconds: 9,
        targets: {
          waveform: 'rppgWaveform',
          sbp: 'bloodPressureSystolic',
          dbp: 'bloodPressureDiastolic',
          equipmentUsed: 'equipmentUsed',
        },
      },
    },
    { key: 'height', label: 'Height (cm)', type: 'number' as const },
    { key: 'weight', label: 'Weight (kg)', type: 'number' as const },
    {
      key: 'bloodPressureSystolic',
      label: 'Blood Pressure Systolic (mmHg)',
      type: 'number' as const,
    },
    {
      key: 'bloodPressureDiastolic',
      label: 'Blood Pressure Diastolic (mmHg)',
      type: 'number' as const,
    },
    {
      key: 'equipmentUsed',
      label: 'Equipment Used',
      type: 'select' as const,
      options: ['harddata', 'softdata'],
    },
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
      runtime={{
        patient: {
          patientId: 'MRN-1',
          patientName: 'Test Patient',
          dateOfBirth: '1980-06-15',
          gender: 'MALE',
        },
      }}
    />
  );
}

describe('camera BP screening flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (Heartbeat as unknown as { instances: unknown[] }).instances = [];
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn(async () => ({ getTracks: () => [] })),
        enumerateDevices: vi.fn(async () => []),
      },
    });
  });

  it('predicts from waveform + profile/height/weight and applies BP after confirmation', async () => {
    let latest: FormData = {};
    render(<Harness onData={(next) => (latest = next)} />);

    const height = screen.getByLabelText(/Height \(cm\)/i);
    const weight = screen.getByLabelText(/Weight \(kg\)/i);
    fireEvent.change(height, { target: { value: '175' } });
    fireEvent.change(weight, { target: { value: '72' } });

    fireEvent.click(screen.getByTestId('vitals-camera-start'));
    await waitFor(() =>
      expect((Heartbeat as unknown as { instances: unknown[] }).instances.length).toBeGreaterThan(0)
    );
    const instance = (
      Heartbeat as unknown as {
        instances: Array<{ options: { onWaveform: (waveform: unknown) => void } }>;
      }
    ).instances[0];
    const samples = Array.from({ length: 270 }, (_, i) => Math.sin((2 * Math.PI * 1.2 * i) / 30));
    instance.options.onWaveform({
      version: 1,
      source: 'rppg-green-filtered',
      sampleRateHz: 30,
      durationMs: 9000,
      capturedAt: '2026-12-31T00:00:00.000Z',
      samples,
    });

    await waitFor(() => expect(predictBloodPressure).toHaveBeenCalledTimes(1));
    expect(predictBloodPressure).toHaveBeenCalledWith(
      expect.objectContaining({ samples, sampleRateHz: 30 }),
      { age: 46, gender: 1, height: 175, weight: 72 }
    );
    expect(await screen.findByTestId('vitals-camera-bp-value')).toHaveTextContent('124 / 78 mmHg');

    fireEvent.click(screen.getByTestId('vitals-camera-apply-bp'));
    await waitFor(() => {
      expect(latest).toMatchObject({
        bloodPressureSystolic: 124,
        bloodPressureDiastolic: 78,
        equipmentUsed: 'softdata',
      });
    });
  });
});
