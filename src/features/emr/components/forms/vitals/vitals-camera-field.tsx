import {
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  NumberInput,
  Paper,
  Progress,
  Select,
  Stack,
  Text,
} from '@mantine/core';
import { AlertCircle, Camera, HeartPulse, Square } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormFieldSchema } from '../../../lib/emr-types';
import { Heartbeat, type RppgWaveform } from './heartbeat';
import {
  heartbeatAssetUrl,
  loadOpenCv,
  OPENCV_EXPECTED_BYTES,
  type OpenCvLoadProgress,
} from './load-opencv';

type Phase = 'idle' | 'loading' | 'starting' | 'running' | 'error';

function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const TARGET_FPS = 30;
/** Seconds of face signal heartbeat-js needs before its first estimate. */
const WINDOW_SECONDS = 6;
const RPPG_INTERVAL_MS = 250;
const DEFAULT_DURATION_SECONDS = 15;
const MIN_BPM = 30;
const MAX_BPM = 240;
const DEFAULT_CAMERA_VALUE = '__default_camera__';

type CameraOption = { value: string; label: string };

async function listVideoInputs(): Promise<CameraOption[]> {
  const mediaDevices = navigator.mediaDevices;
  if (!mediaDevices?.enumerateDevices) {
    return [];
  }
  try {
    const devices = await mediaDevices.enumerateDevices();
    return devices
      .filter((device) => device.kind === 'videoinput' && device.deviceId)
      .map((device, index) => ({
        value: device.deviceId,
        label: device.label || `Camera ${index + 1}`,
      }));
  } catch {
    return [];
  }
}

function durationFor(field: FormFieldSchema): number {
  const configured = field.vitals?.durationSeconds ?? DEFAULT_DURATION_SECONDS;
  if (!Number.isFinite(configured)) {
    return DEFAULT_DURATION_SECONDS;
  }
  return Math.min(60, Math.max(WINDOW_SECONDS, Math.round(configured)));
}

function cameraErrorMessage(error: unknown): string {
  const name = (error as { name?: string } | null)?.name;
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera permission was denied. Allow camera access in your browser and try again.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found on this device.';
    case 'NotReadableError':
      return 'The camera is already in use by another application.';
    default:
      break;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Could not start the camera.';
}

/**
 * Interval camera vitals control: measures heart rate from facial colour
 * changes (rPPG) using heartbeat-js and writes the stable reading to the
 * form field as a number. The number stays editable for manual entry.
 */
export function VitalsCameraField({
  field,
  value,
  onChange,
  onFieldChange,
  availableFieldKeys,
}: {
  field: FormFieldSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  onFieldChange?: (key: string, value: unknown) => void;
  availableFieldKeys?: ReadonlySet<string>;
}) {
  const duration = durationFor(field);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [bpm, setBpm] = useState<number | null>(null);
  const [respRate, setRespRate] = useState<number | null>(null);
  const [hrvMs, setHrvMs] = useState<number | null>(null);
  const [waveformSamples, setWaveformSamples] = useState(0);
  const [faceDetected, setFaceDetected] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [engineProgress, setEngineProgress] = useState<OpenCvLoadProgress | null>(null);
  const [cameras, setCameras] = useState<CameraOption[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heartbeatRef = useRef<Heartbeat | null>(null);
  const timerRef = useRef<number | null>(null);
  const runIdRef = useRef(0);
  const recentRef = useRef<number[]>([]);
  const rrRecentRef = useRef<number[]>([]);
  const hrvRecentRef = useRef<number[]>([]);
  const lastCommittedRrRef = useRef<number | null>(null);
  const lastCommittedHrvRef = useRef<number | null>(null);
  const lastWaveformRef = useRef<RppgWaveform | null>(null);
  const lastWaveformWriteRef = useRef(0);
  const flushWaveformRef = useRef<() => void>(() => undefined);
  const bpmRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  const onFieldChangeRef = useRef(onFieldChange);
  const availableFieldKeysRef = useRef(availableFieldKeys);
  const lastCommittedRef = useRef<number | null>(
    typeof value === 'number' && Number.isFinite(value) ? value : null
  );
  useEffect(() => {
    onChangeRef.current = onChange;
    onFieldChangeRef.current = onFieldChange;
    availableFieldKeysRef.current = availableFieldKeys;
  });

  useEffect(() => {
    lastCommittedRef.current = typeof value === 'number' && Number.isFinite(value) ? value : null;
  }, [value]);

  /** Stop timers/camera and invalidate any in-flight async start. */
  const teardown = useCallback(() => {
    runIdRef.current += 1;
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const heartbeat = heartbeatRef.current;
    heartbeatRef.current = null;
    heartbeat?.stop();
    bpmRef.current = null;
    recentRef.current = [];
    rrRecentRef.current = [];
    hrvRecentRef.current = [];
    lastWaveformRef.current = null;
    lastWaveformWriteRef.current = 0;
    flushWaveformRef.current = () => undefined;
  }, []);

  useEffect(() => teardown, [teardown]);

  // Populate the camera picker and keep it current as devices are plugged in.
  useEffect(() => {
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.enumerateDevices) {
      return;
    }
    let active = true;
    const refresh = () => {
      void listVideoInputs().then((list) => {
        if (active) {
          setCameras(list);
        }
      });
    };
    refresh();
    try {
      mediaDevices.addEventListener('devicechange', refresh);
    } catch {
      // Older browsers don't support devicechange.
    }
    return () => {
      active = false;
      try {
        mediaDevices.removeEventListener('devicechange', refresh);
      } catch {
        // Ignore.
      }
    };
  }, []);

  const handleStop = () => {
    flushWaveformRef.current();
    teardown();
    setPhase('idle');
    setFaceDetected(false);
    setEngineProgress(null);
  };

  const startMeasurement = async (cameraId: string) => {
    teardown();
    const runId = runIdRef.current;
    setError(null);
    setBpm(null);
    setRespRate(null);
    setHrvMs(null);
    setWaveformSamples(0);
    setFaceDetected(false);
    setElapsed(0);
    setEngineProgress(null);
    lastCommittedRrRef.current = null;
    lastCommittedHrvRef.current = null;
    lastWaveformRef.current = null;
    lastWaveformWriteRef.current = 0;

    const writeTarget = (key: string | undefined, next: unknown) => {
      if (!key) {
        return;
      }
      const keys = availableFieldKeysRef.current;
      if (keys && !keys.has(key)) {
        return;
      }
      onFieldChangeRef.current?.(key, next);
    };
    const respiratoryTarget = field.vitals?.targets?.respiratoryRate;
    const hrvTarget = field.vitals?.targets?.hrv;
    const waveformTarget = field.vitals?.targets?.waveform;
    const flushWaveform = () => {
      const latest = lastWaveformRef.current;
      if (!latest) {
        return;
      }
      lastWaveformWriteRef.current = Date.now();
      writeTarget(waveformTarget, latest);
    };
    flushWaveformRef.current = flushWaveform;

    if (!navigator.mediaDevices?.getUserMedia) {
      setPhase('error');
      setError('Camera access is not available in this browser or context.');
      return;
    }

    setPhase('loading');
    try {
      await loadOpenCv((progress) => {
        if (runIdRef.current === runId) {
          setEngineProgress(progress);
        }
      });
      if (runIdRef.current !== runId) {
        return;
      }
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) {
        throw new Error('Camera preview is not available.');
      }

      setPhase('starting');
      const heartbeat = new Heartbeat(
        video,
        canvas,
        heartbeatAssetUrl('haarcascade_frontalface_alt.xml'),
        {
          targetFps: TARGET_FPS,
          windowSize: WINDOW_SECONDS,
          rppgInterval: RPPG_INTERVAL_MS,
          deviceId: cameraId || null,
          onFace: (detected) => {
            if (runIdRef.current === runId) {
              setFaceDetected(detected);
            }
          },
          onBpm: (raw) => {
            if (runIdRef.current !== runId) {
              return;
            }
            if (!Number.isFinite(raw) || raw < MIN_BPM || raw > MAX_BPM) {
              return;
            }
            const rounded = Math.round(raw);
            bpmRef.current = rounded;
            setBpm(rounded);

            // Commit a stable median (last ~2s within 10 bpm spread) so the
            // field does not flicker with every window update.
            const recent = [...recentRef.current, raw].slice(-8);
            recentRef.current = recent;
            if (recent.length < 3) {
              return;
            }
            const sorted = [...recent].sort((a, b) => a - b);
            const median = sorted[Math.floor(sorted.length / 2)];
            const spread = sorted[sorted.length - 1] - sorted[0];
            if (spread <= 10) {
              const next = Math.round(median);
              if (next !== lastCommittedRef.current) {
                lastCommittedRef.current = next;
                onChangeRef.current(next);
              }
            }
          },
          onRespiratoryRate: (raw) => {
            if (runIdRef.current !== runId) {
              return;
            }
            if (!Number.isFinite(raw) || raw < 6 || raw > 36) {
              return;
            }
            const rounded = Math.round(raw);
            setRespRate(rounded);
            const recent = [...rrRecentRef.current, raw].slice(-4);
            rrRecentRef.current = recent;
            if (recent.length < 3) {
              return;
            }
            const sorted = [...recent].sort((a, b) => a - b);
            const median = sorted[Math.floor(sorted.length / 2)];
            const spread = sorted[sorted.length - 1] - sorted[0];
            if (spread <= 4) {
              const next = Math.round(median);
              if (next !== lastCommittedRrRef.current) {
                lastCommittedRrRef.current = next;
                writeTarget(respiratoryTarget, next);
              }
            }
          },
          onHrv: (estimate) => {
            if (runIdRef.current !== runId) {
              return;
            }
            const raw = estimate.rmssdMs;
            if (!Number.isFinite(raw) || raw < 3 || raw > 200) {
              return;
            }
            setHrvMs(Math.round(raw));
            const recent = [...hrvRecentRef.current, raw].slice(-8);
            hrvRecentRef.current = recent;
            if (recent.length < 4) {
              return;
            }
            const sorted = [...recent].sort((a, b) => a - b);
            const median = sorted[Math.floor(sorted.length / 2)];
            const spread = sorted[sorted.length - 1] - sorted[0];
            if (spread <= Math.max(15, median * 0.35)) {
              const next = Math.round(median);
              if (next !== lastCommittedHrvRef.current) {
                lastCommittedHrvRef.current = next;
                writeTarget(hrvTarget, next);
              }
            }
          },
          onWaveform: (waveform) => {
            if (runIdRef.current !== runId) {
              return;
            }
            lastWaveformRef.current = waveform;
            setWaveformSamples(waveform.samples.length);
            const now = Date.now();
            if (now - lastWaveformWriteRef.current >= 1000) {
              lastWaveformWriteRef.current = now;
              writeTarget(waveformTarget, waveform);
            }
          },
        }
      );
      heartbeatRef.current = heartbeat;
      await heartbeat.init();
      if (runIdRef.current !== runId || heartbeatRef.current !== heartbeat) {
        heartbeat.stop();
        return;
      }

      const activeCameraId = heartbeat.getActiveDeviceId();
      if (activeCameraId) {
        setSelectedCameraId(activeCameraId);
      }
      // Labels are only available after camera permission is granted.
      void listVideoInputs().then((list) => {
        if (runIdRef.current === runId && list.length > 0) {
          setCameras(list);
        }
      });

      setPhase('running');
      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        if (runIdRef.current !== runId) {
          return;
        }
        const seconds = (Date.now() - startedAt) / 1000;
        setElapsed(Math.min(seconds, duration));
        if (seconds >= duration) {
          const hasReading = bpmRef.current !== null || heartbeat.getLastBpm() !== null;
          flushWaveform();
          teardown();
          setFaceDetected(false);
          if (hasReading) {
            setPhase('idle');
          } else {
            setPhase('error');
            setError(
              'No stable heart rate was detected. Make sure your face is well lit and still, then try again.'
            );
          }
        }
      }, 250);
    } catch (err) {
      if (runIdRef.current !== runId) {
        return;
      }
      const active = heartbeatRef.current;
      heartbeatRef.current = null;
      active?.stop();
      setFaceDetected(false);
      setPhase('error');
      setError(cameraErrorMessage(err));
    }
  };

  const busy = phase === 'loading' || phase === 'starting' || phase === 'running';

  const handleStart = () => {
    if (busy) {
      return;
    }
    void startMeasurement(selectedCameraId);
  };

  const handleCameraChange = (value: string | null) => {
    const next = !value || value === DEFAULT_CAMERA_VALUE ? '' : value;
    setSelectedCameraId(next);
    if (phase === 'running' || phase === 'starting') {
      void startMeasurement(next);
    }
  };

  const cameraSelectData = [
    { value: DEFAULT_CAMERA_VALUE, label: 'Default camera (auto)' },
    ...cameras,
  ];
  const numericValue = typeof value === 'number' && Number.isFinite(value) ? value : '';
  const progress = phase === 'running' ? Math.min(100, Math.round((elapsed / duration) * 100)) : 0;
  const engineLoaded = phase !== 'loading';

  const loadPercent = engineProgress?.percent ?? 0;
  let statusText: string;
  if (phase === 'idle') {
    statusText = bpm
      ? `Last camera reading: ${bpm} bpm`
      : 'Measure heart rate from the camera, or type the reading manually.';
  } else if (phase === 'loading') {
    if (engineProgress?.stage === 'initializing' || engineProgress?.stage === 'ready') {
      statusText = 'Initializing the camera vitals engine…';
    } else if (engineProgress && engineProgress.loadedBytes > 0) {
      statusText = `Downloading camera vitals engine… ${loadPercent}% (${formatMegabytes(
        engineProgress.loadedBytes
      )} / ${formatMegabytes(engineProgress.totalBytes)})`;
    } else {
      statusText = 'Preparing the one-time camera vitals engine download…';
    }
  } else if (phase === 'starting') {
    statusText = 'Starting the camera…';
  } else if (phase === 'error') {
    statusText = error ?? 'Camera measurement failed.';
  } else if (!faceDetected) {
    statusText = 'No face detected — centre your face in the frame with even lighting.';
  } else if (bpm === null) {
    statusText = `Keep still and look at the camera — measuring pulse (${Math.ceil(Math.max(0, WINDOW_SECONDS - elapsed))}s)…`;
  } else {
    statusText = `Heart rate: ${bpm} bpm — keep still until capture completes.`;
  }

  return (
    <Stack gap="xs" data-testid="vitals-camera-field">
      <Group align="flex-end" gap="sm" wrap="wrap">
        <NumberInput
          label={field.label}
          required={field.required}
          placeholder={field.placeholder}
          min={MIN_BPM}
          max={MAX_BPM}
          value={numericValue}
          onChange={(next) => {
            const nextValue = next === '' ? undefined : Number(next);
            lastCommittedRef.current =
              typeof nextValue === 'number' && Number.isFinite(nextValue) ? nextValue : null;
            onChange(nextValue);
          }}
          data-testid="vitals-camera-input"
          style={{ flex: 1, minWidth: 200 }}
        />
        {phase === 'running' ? (
          <Button
            variant="light"
            color="red"
            leftSection={<Square size={14} />}
            onClick={handleStop}
            data-testid="vitals-camera-stop"
          >
            Stop camera
          </Button>
        ) : (
          <Button
            variant="light"
            leftSection={<Camera size={15} />}
            loading={phase === 'loading' || phase === 'starting'}
            disabled={busy}
            onClick={handleStart}
            data-testid="vitals-camera-start"
          >
            {bpm !== null || numericValue !== '' ? 'Measure again' : 'Measure from camera'}
          </Button>
        )}
      </Group>

      <Paper withBorder radius="md" p="sm" data-testid="vitals-camera-panel">
        <Stack gap="xs">
          <Group justify="space-between" gap="xs" wrap="wrap">
            <Group gap={6}>
              <HeartPulse size={16} />
              <Text size="sm" fw={600}>
                Camera vitals
              </Text>
            </Group>
            {phase === 'running' && (
              <Badge
                size="xs"
                variant="light"
                color={faceDetected ? 'teal' : 'orange'}
                data-testid="vitals-camera-face-state"
              >
                {faceDetected ? 'Face detected' : 'No face detected'}
              </Badge>
            )}
          </Group>

          <Select
            label="Camera"
            size="xs"
            data={cameraSelectData}
            value={selectedCameraId || DEFAULT_CAMERA_VALUE}
            onChange={handleCameraChange}
            disabled={phase === 'loading' || phase === 'starting'}
            searchable={cameras.length > 4}
            comboboxProps={{ withinPortal: true }}
            data-testid="vitals-camera-select"
            style={{ maxWidth: 360 }}
          />

          <div
            data-testid="vitals-camera-preview-frame"
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              maxWidth: 480,
              minHeight: phase === 'starting' || phase === 'running' ? undefined : 120,
              margin: '0 auto',
              overflow: 'hidden',
              borderRadius: 10,
              border: '1px solid var(--mantine-color-default-border)',
              background: '#000',
            }}
          >
            <video
              ref={videoRef}
              width={640}
              height={480}
              playsInline
              muted
              aria-hidden
              style={{ display: 'none' }}
            />
            <canvas
              ref={canvasRef}
              width={640}
              height={480}
              aria-label="Camera vitals preview"
              data-testid="vitals-camera-preview"
              style={{
                display: phase === 'starting' || phase === 'running' ? 'block' : 'none',
                width: '100%',
                height: 'auto',
              }}
            />
            {phase === 'starting' && (
              <Text
                size="xs"
                c="white"
                fw={500}
                style={{ position: 'absolute', pointerEvents: 'none' }}
              >
                Starting camera preview…
              </Text>
            )}
            {phase !== 'starting' && phase !== 'running' && (
              <Text size="xs" c="dimmed" ta="center" p="md">
                Camera preview will appear here after you press “Measure from camera”.
              </Text>
            )}
          </div>

          {phase === 'loading' && (
            <Stack gap={4} data-testid="vitals-camera-loading">
              <Progress
                value={
                  engineProgress?.stage === 'initializing' || engineProgress?.stage === 'ready'
                    ? 100
                    : loadPercent
                }
                size="sm"
                animated={engineProgress?.stage === 'initializing' || loadPercent < 100}
                data-testid="vitals-camera-load-progress"
              />
              <Group gap="xs" justify="space-between">
                <Group gap={6}>
                  <Loader size="xs" />
                  <Text size="xs" c="dimmed">
                    {engineProgress?.stage === 'initializing' || engineProgress?.stage === 'ready'
                      ? 'Initializing rPPG engine (WebAssembly)…'
                      : `One-time download: ${formatMegabytes(
                          engineProgress?.loadedBytes ?? 0
                        )} / ${formatMegabytes(
                          engineProgress?.totalBytes ?? OPENCV_EXPECTED_BYTES
                        )}`}
                  </Text>
                </Group>
                <Text size="xs" c="dimmed" fw={600}>
                  {engineProgress?.stage === 'initializing' || engineProgress?.stage === 'ready'
                    ? '100%'
                    : `${loadPercent}%`}
                </Text>
              </Group>
            </Stack>
          )}

          {phase === 'running' && (
            <>
              <Group gap="xs" align="baseline">
                <Text
                  size="xl"
                  fw={700}
                  c={bpm === null ? 'dimmed' : 'teal'}
                  data-testid="vitals-camera-bpm"
                >
                  {bpm === null ? '--' : bpm}
                </Text>
                <Text size="xs" c="dimmed">
                  bpm
                </Text>
                <Text size="xs" c="dimmed" ml="auto" data-testid="vitals-camera-elapsed">
                  {Math.floor(elapsed)}s / {duration}s
                </Text>
              </Group>
              <Progress value={progress} size="sm" animated={bpm === null} />
              <Group gap="xl" mt={4}>
                <div>
                  <Text size="xs" c="dimmed">
                    Respiratory rate
                  </Text>
                  <Text size="sm" fw={600} data-testid="vitals-camera-resp-rate">
                    {respRate === null ? '--' : `${respRate} /min`}
                  </Text>
                </div>
                <div>
                  <Text size="xs" c="dimmed">
                    HRV (RMSSD)
                  </Text>
                  <Text size="sm" fw={600} data-testid="vitals-camera-hrv">
                    {hrvMs === null ? '--' : `${hrvMs} ms`}
                  </Text>
                </div>
                <div>
                  <Text size="xs" c="dimmed">
                    Waveform
                  </Text>
                  <Text size="sm" fw={600} data-testid="vitals-camera-waveform-count">
                    {waveformSamples > 0 ? `${waveformSamples} samples` : '--'}
                  </Text>
                </div>
              </Group>
            </>
          )}

          {phase === 'error' ? (
            <Alert
              color="red"
              icon={<AlertCircle size={16} />}
              title="Camera vitals unavailable"
              data-testid="vitals-camera-error"
            >
              {statusText}
            </Alert>
          ) : (
            <Text
              component="output"
              size="xs"
              c={phase === 'running' && !faceDetected ? 'orange' : 'dimmed'}
              data-testid="vitals-camera-status"
            >
              {statusText}
            </Text>
          )}

          {engineLoaded && phase !== 'error' && phase !== 'running' && (
            <Text size="xs" c="dimmed">
              Estimates heart rate from tiny colour changes in your face. Longer captures also
              estimate respiratory rate (signal modulation) and HRV / RMSSD (pulse intervals). Keep
              still in good lighting. These are screening estimates, not a medical device — confirm
              readings before clinical use.
            </Text>
          )}
        </Stack>
      </Paper>
    </Stack>
  );
}
