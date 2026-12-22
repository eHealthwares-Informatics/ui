/*!
 * heartbeat-js — video-based pulse rate monitoring (remote photoplethysmography).
 *
 * Adapted from https://github.com/prouast/heartbeat-js (GPL-3.0) so the
 * detector can work with caller-owned video/canvas elements and report
 * readings through callbacks instead of console logging.
 */
const RESCAN_INTERVAL = 1000;
/** Retry face detection less often when no face is visible (avoids mobile/CPU lockups). */
const NO_FACE_SCAN_INTERVAL = 400;
/** Downscale frames before OpenCV processing; rPPG only needs colour averages. */
const MAX_ANALYSIS_WIDTH = 320;
const MAX_ANALYSIS_HEIGHT = 240;
const DEFAULT_FPS = 30;
const LOW_BPM = 42;
const HIGH_BPM = 240;
const SEC_PER_MIN = 60;
const MSEC_PER_SEC = 1000;
const RESPIRATION_WINDOW_SECONDS = 15;
const RESPIRATION_BUFFER_MS = 18_000;
const RESPIRATION_COMPUTE_INTERVAL_MS = 1000;

type Cv = any;

export type HeartbeatStatus = 'no-face' | 'measuring' | 'reading';

export type HrvEstimate = {
  rmssdMs: number;
  sdnnMs: number;
};

/** Downsampled rPPG trace suitable for storing in a form submission. */
export type RppgWaveform = {
  version: 1;
  source: 'rppg-green-filtered';
  /** Actual sample rate of the processed frames. */
  sampleRateHz: number;
  /** Time span of the waveform samples. */
  durationMs: number;
  capturedAt: string;
  /** Detrended, band-passed, normalized green pulse waveform. */
  samples: number[];
  /** Raw mean green intensity of the forehead ROI for the same frames. */
  rawGreen?: number[];
  heartRateBpm?: number;
};

export type HeartbeatCallbacks = {
  onBpm?: (bpm: number) => void;
  /** Estimated breathing rate (breaths per minute) from low-frequency rPPG modulation. */
  onRespiratoryRate?: (breathsPerMinute: number) => void;
  /** Estimated beat-to-beat HRV from the pulse waveform. */
  onHrv?: (hrv: HrvEstimate) => void;
  /** Latest processed pulse waveform snapshot for persistence/analysis. */
  onWaveform?: (waveform: RppgWaveform) => void;
  onFace?: (detected: boolean) => void;
  onStatus?: (status: HeartbeatStatus) => void;
};

/**
 * Estimate respiratory rate (breaths/min) from slow modulation of the green
 * ROI signal. The input is expected at a roughly uniform `sampleRate`.
 */
export function estimateRespiratoryRate(signal: number[], sampleRate: number): number | null {
  if (!Number.isFinite(sampleRate) || sampleRate < 5) {
    return null;
  }
  const minSamples = Math.round(sampleRate * 8);
  if (signal.length < minSamples) {
    return null;
  }
  const maxSamples = Math.round(sampleRate * RESPIRATION_WINDOW_SECONDS);
  const values = signal.length > maxSamples ? signal.slice(-maxSamples) : signal;
  const n = values.length;
  if (n < 8) {
    return null;
  }

  // Smooth ~0.75s to attenuate the cardiac band (>0.7 Hz) while keeping respiration.
  const smoothWindow = Math.max(3, Math.round(sampleRate * 0.75));
  const prefix = new Array<number>(n + 1).fill(0);
  for (let i = 0; i < n; i += 1) {
    prefix[i + 1] = prefix[i] + values[i];
  }
  const half = Math.floor(smoothWindow / 2);
  const smoothed = new Array<number>(n);
  for (let i = 0; i < n; i += 1) {
    const lo = Math.max(0, i - half);
    const hi = Math.min(n, i + half + 1);
    smoothed[i] = (prefix[hi] - prefix[lo]) / (hi - lo);
  }

  // Remove linear baseline drift, then apply a Hann window.
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i += 1) {
    sumX += i;
    sumY += smoothed[i];
    sumXY += i * smoothed[i];
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = (sumY - slope * sumX) / n;
  const hann = new Array<number>(n);
  for (let i = 0; i < n; i += 1) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / Math.max(1, n - 1));
    hann[i] = (smoothed[i] - (intercept + slope * i)) * w;
  }

  const minFrequency = 0.1; // 6 breaths/min
  const maxFrequency = 0.6; // 36 breaths/min
  const step = 0.005;
  let bestFrequency = 0;
  let bestAmplitude = 0;
  let amplitudeSum = 0;
  let count = 0;
  for (let frequency = minFrequency; frequency <= maxFrequency; frequency += step) {
    let re = 0;
    let im = 0;
    const omega = (2 * Math.PI * frequency) / sampleRate;
    for (let i = 0; i < n; i += 1) {
      const angle = omega * i;
      re += hann[i] * Math.cos(angle);
      im -= hann[i] * Math.sin(angle);
    }
    const amplitude = Math.hypot(re, im);
    if (amplitude > bestAmplitude) {
      bestAmplitude = amplitude;
      bestFrequency = frequency;
    }
    amplitudeSum += amplitude;
    count += 1;
  }
  if (count === 0) {
    return null;
  }
  const meanAmplitude = amplitudeSum / count;
  if (meanAmplitude <= 0 || bestAmplitude < meanAmplitude * 1.3) {
    return null;
  }
  const breathsPerMinute = bestFrequency * SEC_PER_MIN;
  if (breathsPerMinute < 6 || breathsPerMinute > 36) {
    return null;
  }
  return Math.round(breathsPerMinute * 10) / 10;
}

/** Estimate HRV (RMSSD/SDNN) from the filtered pulse waveform. */
export function estimateHrvFromPulse(samples: number[], fps: number): HrvEstimate | null {
  if (!Number.isFinite(fps) || fps < 5 || samples.length < fps * 4) {
    return null;
  }
  const n = samples.length;
  const smoothed = new Array<number>(n);
  for (let i = 0; i < n; i += 1) {
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(n - 1, i + 1)];
    smoothed[i] = (prev + samples[i] + next) / 3;
  }
  let mean = 0;
  for (const value of smoothed) {
    mean += value;
  }
  mean /= n;
  let variance = 0;
  for (const value of smoothed) {
    variance += (value - mean) ** 2;
  }
  const std = Math.sqrt(variance / n);
  if (!Number.isFinite(std) || std < 1e-5) {
    return null;
  }
  const z = smoothed.map((value) => (value - mean) / std);

  const candidates: number[] = [];
  for (let i = 1; i < n - 1; i += 1) {
    if (z[i] > z[i - 1] && z[i] >= z[i + 1] && z[i] > 0.2) {
      candidates.push(i);
    }
  }
  const minDistance = Math.max(1, Math.round(fps * 0.33));
  const peaks: number[] = [];
  for (const index of candidates) {
    if (peaks.length === 0) {
      peaks.push(index);
      continue;
    }
    const last = peaks[peaks.length - 1];
    if (index - last >= minDistance) {
      peaks.push(index);
    } else if (z[index] > z[last]) {
      peaks[last] = index;
    }
  }
  const intervals: number[] = [];
  for (let i = 1; i < peaks.length; i += 1) {
    const intervalMs = ((peaks[i] - peaks[i - 1]) / fps) * MSEC_PER_SEC;
    if (intervalMs >= 300 && intervalMs <= 1600) {
      intervals.push(intervalMs);
    }
  }
  if (intervals.length < 3) {
    return null;
  }
  const meanInterval = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
  let intervalVariance = 0;
  for (const value of intervals) {
    intervalVariance += (value - meanInterval) ** 2;
  }
  const sdnn = Math.sqrt(intervalVariance / Math.max(1, intervals.length - 1));
  let diffSquares = 0;
  for (let i = 1; i < intervals.length; i += 1) {
    diffSquares += (intervals[i] - intervals[i - 1]) ** 2;
  }
  const rmssd = Math.sqrt(diffSquares / (intervals.length - 1));
  if (
    !Number.isFinite(rmssd) ||
    !Number.isFinite(sdnn) ||
    rmssd < 3 ||
    rmssd > 200 ||
    sdnn < 1 ||
    sdnn > 200
  ) {
    return null;
  }
  return {
    rmssdMs: Math.round(rmssd * 10) / 10,
    sdnnMs: Math.round(sdnn * 10) / 10,
  };
}

export class Heartbeat {
  private readonly video: HTMLVideoElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly classifierPath: string;
  private readonly deviceId: string | null;
  private readonly targetFps: number;
  private readonly windowSize: number;
  private readonly rppgInterval: number;
  private readonly callbacks: HeartbeatCallbacks;

  private stream: MediaStream | null = null;
  private streamRequest: Promise<MediaStream> | null = null;
  private streaming = false;
  private stopped = false;
  private faceValid = false;
  private lastFaceReported: boolean | null = null;

  private frameRGB: Cv = null;
  private analysisRGB: Cv = null;
  private analysisWidth = 0;
  private analysisHeight = 0;
  private lastFrameGray: Cv = null;
  private frameGray: Cv = null;
  private overlayMask: Cv = null;
  private cap: Cv = null;
  private face: Cv = null;
  private classifier: Cv = null;

  private signal: number[][] = [];
  private timestamps: number[] = [];
  private rescan: boolean[] = [];
  private respirationSignal: number[] = [];
  private respirationTimestamps: number[] = [];

  private scanTimer: number | null = null;
  private rppgTimer: number | null = null;
  private lastScanTime = 0;
  private lastRespirationAt = 0;
  private startedAt = 0;
  private lastBpm: number | null = null;
  private lastReadingAt: number | null = null;
  private lastWaveform: RppgWaveform | null = null;

  constructor(
    video: HTMLVideoElement,
    canvas: HTMLCanvasElement,
    classifierPath: string,
    options: {
      targetFps?: number;
      windowSize?: number;
      rppgInterval?: number;
      deviceId?: string | null;
    } & HeartbeatCallbacks = {}
  ) {
    this.video = video;
    this.canvas = canvas;
    this.classifierPath = classifierPath;
    this.deviceId = options.deviceId ?? null;
    this.targetFps = options.targetFps ?? DEFAULT_FPS;
    this.windowSize = options.windowSize ?? 6;
    this.rppgInterval = options.rppgInterval ?? 250;
    this.callbacks = {
      onBpm: options.onBpm,
      onRespiratoryRate: options.onRespiratoryRate,
      onHrv: options.onHrv,
      onWaveform: options.onWaveform,
      onFace: options.onFace,
      onStatus: options.onStatus,
    };
  }

  /** Number of samples in the current analysis window (0–1). */
  getProgress(): number {
    const required = this.targetFps * this.windowSize;
    return Math.min(1, this.signal.length / required);
  }

  /** True while the analysis window is still filling. */
  isMeasuring(): boolean {
    return this.streaming && this.signal.length < this.targetFps * this.windowSize;
  }

  getLastBpm(): number | null {
    return this.lastBpm;
  }

  getLastReadingAt(): number | null {
    return this.lastReadingAt;
  }

  getLastWaveform(): RppgWaveform | null {
    return this.lastWaveform;
  }

  private reportFace(detected: boolean): void {
    if (this.lastFaceReported === detected) {
      return;
    }
    this.lastFaceReported = detected;
    this.callbacks.onFace?.(detected);
  }

  /** Active camera device id, useful for reflecting the chosen input in the UI. */
  getActiveDeviceId(): string | null {
    const track = this.stream?.getVideoTracks()[0];
    if (!track) {
      return null;
    }
    try {
      return track.getSettings().deviceId ?? null;
    } catch {
      return null;
    }
  }

  private requestCamera(): Promise<MediaStream> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('getUserMedia is not supported in this browser.');
    }
    const video: MediaTrackConstraints = {
      width: { ideal: 640 },
      height: { ideal: 480 },
      frameRate: { ideal: 30 },
    };
    if (this.deviceId) {
      video.deviceId = { exact: this.deviceId };
    } else {
      video.facingMode = 'user';
    }
    const request = navigator.mediaDevices.getUserMedia({ video, audio: false });
    if (!this.deviceId) {
      return request;
    }
    return request.catch((error: unknown) => {
      const name = (error as { name?: string } | null)?.name;
      // Selected camera may have disappeared (e.g. unplugged / phone flipped).
      if (
        name === 'OverconstrainedError' ||
        name === 'NotFoundError' ||
        name === 'NotReadableError'
      ) {
        return navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });
      }
      throw error;
    });
  }

  private async startStreaming(): Promise<void> {
    const request = this.requestCamera();
    this.streamRequest = request;
    let stream: MediaStream;
    try {
      stream = await request;
    } finally {
      if (this.streamRequest === request) {
        this.streamRequest = null;
      }
    }
    if (this.stopped) {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error('Camera measurement was cancelled.');
    }
    this.stream = stream;
    this.video.srcObject = stream;
    this.video.muted = true;
    this.video.playsInline = true;
    await this.video.play();

    if (this.video.readyState < 2) {
      await new Promise<void>((resolve) => {
        const done = () => {
          this.video.removeEventListener('loadeddata', done);
          resolve();
        };
        this.video.addEventListener('loadeddata', done);
      });
    }
    if (!this.video.videoWidth || !this.video.videoHeight) {
      throw new Error('The camera did not produce a video stream.');
    }
    this.streaming = true;
  }

  private async createFileFromUrl(path: string, url: string): Promise<void> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load ${url} (${response.status}).`);
    }
    const data = new Uint8Array(await response.arrayBuffer());
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    cv.FS_createDataFile('/', path, data, true, false, false);
  }

  /** Request the webcam and start measurement timers. */
  async init(): Promise<void> {
    if (this.streaming) {
      return;
    }
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    if (!cv?.Mat) {
      throw new Error('The camera vitals engine is not loaded.');
    }
    this.stopped = false;
    try {
      await this.startStreaming();
      if (this.stopped) {
        return;
      }
      const sourceWidth = this.video.videoWidth;
      const sourceHeight = this.video.videoHeight;
      const scale = Math.min(
        1,
        MAX_ANALYSIS_WIDTH / sourceWidth,
        MAX_ANALYSIS_HEIGHT / sourceHeight
      );
      const width = Math.max(1, Math.round(sourceWidth * scale));
      const height = Math.max(1, Math.round(sourceHeight * scale));
      this.analysisWidth = width;
      this.analysisHeight = height;
      this.video.width = sourceWidth;
      this.video.height = sourceHeight;
      this.canvas.width = width;
      this.canvas.height = height;

      this.frameRGB = new cv.Mat(sourceHeight, sourceWidth, cv.CV_8UC4);
      this.analysisRGB = new cv.Mat(height, width, cv.CV_8UC4);
      this.lastFrameGray = new cv.Mat(height, width, cv.CV_8UC1);
      this.frameGray = new cv.Mat(height, width, cv.CV_8UC1);
      this.overlayMask = new cv.Mat(height, width, cv.CV_8UC1);
      this.cap = new cv.VideoCapture(this.video);

      this.signal = [];
      this.timestamps = [];
      this.rescan = [];
      this.respirationSignal = [];
      this.respirationTimestamps = [];
      this.lastRespirationAt = 0;
      this.face = new cv.Rect();
      this.lastBpm = null;
      this.lastReadingAt = null;
      this.lastWaveform = null;
      this.lastFaceReported = null;
      this.startedAt = Date.now();

      this.classifier = new cv.CascadeClassifier();
      const faceCascadeFile = 'haarcascade_frontalface_alt.xml';
      if (!this.classifier.load(faceCascadeFile)) {
        await this.createFileFromUrl(faceCascadeFile, this.classifierPath);
        if (this.stopped) {
          return;
        }
        if (!this.classifier.load(faceCascadeFile)) {
          throw new Error('Could not load the face detector model.');
        }
      }

      this.scanTimer = window.setInterval(
        this.processFrame.bind(this),
        MSEC_PER_SEC / this.targetFps
      );
      this.rppgTimer = window.setInterval(this.rppg.bind(this), this.rppgInterval);
    } catch (error) {
      this.stop();
      throw error;
    }
  }

  private processFrame(): void {
    if (this.stopped || !this.frameRGB || !this.analysisRGB || this.frameRGB.empty()) {
      return;
    }
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    try {
      if (this.video.readyState < 2) {
        return;
      }
      if (!this.frameGray.empty()) {
        this.frameGray.copyTo(this.lastFrameGray);
      }
      this.cap.read(this.frameRGB);
      const time = Date.now();
      let rescanFlag = false;

      // Work on a small 320x240 (max) copy so face detection / rPPG cannot
      // lock up the main thread on high-resolution webcams or phones.
      if (this.frameRGB.cols !== this.analysisWidth || this.frameRGB.rows !== this.analysisHeight) {
        cv.resize(
          this.frameRGB,
          this.analysisRGB,
          new cv.Size(this.analysisWidth, this.analysisHeight),
          0,
          0,
          cv.INTER_AREA
        );
      } else {
        this.frameRGB.copyTo(this.analysisRGB);
      }
      cv.cvtColor(this.analysisRGB, this.frameGray, cv.COLOR_RGBA2GRAY);

      if (!this.faceValid) {
        if (time - this.lastScanTime >= NO_FACE_SCAN_INTERVAL) {
          this.lastScanTime = time;
          this.detectFace(this.frameGray);
        }
      } else if (time - this.lastScanTime >= RESCAN_INTERVAL) {
        this.lastScanTime = time;
        this.detectFace(this.frameGray);
        rescanFlag = true;
      }

      if (this.faceValid && !this.stopped) {
        const required = this.targetFps * this.windowSize;
        while (this.signal.length > required) {
          this.signal.shift();
          this.timestamps.shift();
          this.rescan.shift();
        }
        const mask = this.makeMask(this.frameGray, this.face);
        const means = cv.mean(this.analysisRGB, mask);
        mask.delete();
        this.signal.push(means.slice(0, 3));
        this.timestamps.push(time);
        this.rescan.push(rescanFlag);

        // Keep a longer green-channel series for slow respiratory modulation.
        this.respirationSignal.push(means[1]);
        this.respirationTimestamps.push(time);
        while (
          this.respirationTimestamps.length > 1 &&
          time - this.respirationTimestamps[0] > RESPIRATION_BUFFER_MS
        ) {
          this.respirationTimestamps.shift();
          this.respirationSignal.shift();
        }
      }

      if (this.face) {
        cv.rectangle(
          this.analysisRGB,
          new cv.Point(this.face.x, this.face.y),
          new cv.Point(this.face.x + this.face.width, this.face.y + this.face.height),
          [0, 255, 0, 255]
        );
      }
      this.analysisRGB.setTo([255, 0, 0, 255], this.overlayMask);
      cv.imshow(this.canvas, this.analysisRGB);
    } catch {
      // A frame can fail while the stream is shutting down; ignore it.
    }
  }

  private detectFace(gray: Cv): void {
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    if (!this.classifier || this.stopped) {
      return;
    }
    const faces = new cv.RectVector();
    try {
      this.classifier.detectMultiScale(gray, faces, 1.1, 3, 0);
      if (faces.size() > 0) {
        this.face = faces.get(0);
        this.faceValid = true;
        this.reportFace(true);
      } else {
        this.invalidateFace();
      }
    } finally {
      faces.delete();
    }
  }

  private makeMask(frameGray: Cv, face: Cv): Cv {
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    const result = cv.Mat.zeros(frameGray.rows, frameGray.cols, cv.CV_8UC1);
    const white = new cv.Scalar(255, 255, 255, 255);
    // Forehead ROI: subtle colour changes are easiest to see there.
    const pt1 = new cv.Point(
      Math.round(face.x + 0.3 * face.width),
      Math.round(face.y + 0.1 * face.height)
    );
    const pt2 = new cv.Point(
      Math.round(face.x + 0.7 * face.width),
      Math.round(face.y + 0.25 * face.height)
    );
    cv.rectangle(result, pt1, pt2, white, -1);
    return result;
  }

  private invalidateFace(): void {
    this.signal = [];
    this.timestamps = [];
    this.rescan = [];
    this.respirationSignal = [];
    this.respirationTimestamps = [];
    this.lastWaveform = null;
    if (this.overlayMask) {
      this.overlayMask.setTo([0, 0, 0, 0]);
    }
    if (this.face) {
      this.face = null;
    }
    this.faceValid = false;
    this.reportFace(false);
  }

  private getFps(timestamps: number[], timeBase = 1000): number {
    if (Array.isArray(timestamps) && timestamps.length) {
      if (timestamps.length === 1) {
        return DEFAULT_FPS;
      }
      const diff = timestamps[timestamps.length - 1] - timestamps[0];
      return diff > 0 ? (timestamps.length / diff) * timeBase : DEFAULT_FPS;
    }
    return DEFAULT_FPS;
  }

  private maybeComputeRespiratoryRate(): void {
    const now = Date.now();
    if (now - this.lastRespirationAt < RESPIRATION_COMPUTE_INTERVAL_MS) {
      return;
    }
    const timestamps = this.respirationTimestamps;
    if (timestamps.length < 2) {
      return;
    }
    const durationMs = timestamps[timestamps.length - 1] - timestamps[0];
    if (durationMs < 9_000) {
      return;
    }
    this.lastRespirationAt = now;
    const sampleRate = this.getFps(timestamps);
    const rate = estimateRespiratoryRate(this.respirationSignal, sampleRate);
    if (rate !== null) {
      this.callbacks.onRespiratoryRate?.(rate);
    }
  }

  private rppg(): void {
    if (this.stopped || !this.frameRGB) {
      return;
    }
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    this.maybeComputeRespiratoryRate();
    const fps = this.getFps(this.timestamps);
    const required = this.targetFps * this.windowSize;
    if (this.signal.length < required) {
      this.callbacks.onStatus?.('measuring');
      return;
    }
    try {
      let signal = cv.matFromArray(
        this.signal.length,
        1,
        cv.CV_32FC3,
        ([] as number[]).concat(...this.signal)
      );
      this.denoise(signal, this.rescan);
      this.standardize(signal);
      this.detrend(signal, fps);
      this.movingAverage(signal, 3, Math.max(Math.floor(fps / 6), 2));
      signal = this.selectGreen(signal);

      this.overlayMask.setTo([0, 0, 0, 0]);
      this.drawTime(signal);

      // HRV must be estimated on the filtered time-domain pulse before DFT.
      const pulseSamples =
        signal.rows > 0 ? Array.from(signal.data32F as Float32Array).slice(0, signal.rows) : [];
      const rawGreen = this.signal.map((sample) => Math.round(sample[1] * 100) / 100);
      const hrv = estimateHrvFromPulse(pulseSamples, fps);
      if (hrv !== null) {
        this.callbacks.onHrv?.(hrv);
      }

      this.timeToFrequency(signal, true);
      const low = Math.floor((signal.rows * LOW_BPM) / SEC_PER_MIN / fps);
      const high = Math.ceil((signal.rows * HIGH_BPM) / SEC_PER_MIN / fps);
      let bpmEstimate: number | null = null;
      if (!signal.empty() && high > low && high < signal.rows) {
        const bandMask = cv.matFromArray(
          signal.rows,
          1,
          cv.CV_8U,
          new Array(signal.rows).fill(0).fill(1, low, high + 1)
        );
        this.drawFrequency(signal, low, high, bandMask);
        const result = cv.minMaxLoc(signal, bandMask);
        bandMask.delete();
        const bpm = (result.maxLoc.y * fps * SEC_PER_MIN) / signal.rows;
        if (Number.isFinite(bpm) && bpm > 0) {
          bpmEstimate = bpm;
          this.lastBpm = bpm;
          this.lastReadingAt = Date.now();
          this.callbacks.onBpm?.(bpm);
          this.callbacks.onStatus?.('reading');
          this.drawBPM(bpm);
        }
      }
      if (pulseSamples.length > 0) {
        const durationMs =
          this.timestamps.length > 1
            ? Math.round(this.timestamps[this.timestamps.length - 1] - this.timestamps[0])
            : 0;
        const waveform: RppgWaveform = {
          version: 1,
          source: 'rppg-green-filtered',
          sampleRateHz: Math.round(fps * 100) / 100,
          durationMs,
          capturedAt: new Date().toISOString(),
          samples: pulseSamples.map((value) => Math.round(value * 10000) / 10000),
          ...(rawGreen.length === pulseSamples.length ? { rawGreen } : {}),
          ...(bpmEstimate !== null ? { heartRateBpm: Math.round(bpmEstimate * 10) / 10 } : {}),
        };
        this.lastWaveform = waveform;
        this.callbacks.onWaveform?.(waveform);
      }
      signal.delete();
    } catch {
      // Ignore transient OpenCV errors while the signal warms up.
    }
  }

  private denoise(signal: Cv, rescan: boolean[]): void {
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    const diff = new cv.Mat();
    cv.subtract(signal.rowRange(1, signal.rows), signal.rowRange(0, signal.rows - 1), diff);
    for (let i = 1; i < signal.rows; i += 1) {
      if (rescan[i] === true) {
        const adjV = new cv.MatVector();
        const adjR = cv.matFromArray(
          signal.rows,
          1,
          cv.CV_32FC1,
          new Array(signal.rows).fill(0).fill(diff.data32F[(i - 1) * 3], i, signal.rows)
        );
        const adjG = cv.matFromArray(
          signal.rows,
          1,
          cv.CV_32FC1,
          new Array(signal.rows).fill(0).fill(diff.data32F[(i - 1) * 3 + 1], i, signal.rows)
        );
        const adjB = cv.matFromArray(
          signal.rows,
          1,
          cv.CV_32FC1,
          new Array(signal.rows).fill(0).fill(diff.data32F[(i - 1) * 3 + 2], i, signal.rows)
        );
        adjV.push_back(adjR);
        adjV.push_back(adjG);
        adjV.push_back(adjB);
        const adj = new cv.Mat();
        cv.merge(adjV, adj);
        cv.subtract(signal, adj, signal);
        adjV.delete();
        adjR.delete();
        adjG.delete();
        adjB.delete();
        adj.delete();
      }
    }
    diff.delete();
  }

  private standardize(signal: Cv): void {
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    const mean = new cv.Mat();
    const stdDev = new cv.Mat();
    const t1 = new cv.Mat();
    cv.meanStdDev(signal, mean, stdDev, t1);
    const meansC3 = cv.matFromArray(1, 1, cv.CV_32FC3, [
      mean.data64F[0],
      mean.data64F[1],
      mean.data64F[2],
    ]);
    const stdDevC3 = cv.matFromArray(1, 1, cv.CV_32FC3, [
      stdDev.data64F[0],
      stdDev.data64F[1],
      stdDev.data64F[2],
    ]);
    const means = new cv.Mat(signal.rows, 1, cv.CV_32FC3);
    const stdDevs = new cv.Mat(signal.rows, 1, cv.CV_32FC3);
    cv.repeat(meansC3, signal.rows, 1, means);
    cv.repeat(stdDevC3, signal.rows, 1, stdDevs);
    cv.subtract(signal, means, signal, t1, -1);
    cv.divide(signal, stdDevs, signal, 1, -1);
    mean.delete();
    stdDev.delete();
    t1.delete();
    meansC3.delete();
    stdDevC3.delete();
    means.delete();
    stdDevs.delete();
  }

  private detrend(signal: Cv, lambda: number): void {
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    const h = cv.Mat.zeros(signal.rows - 2, signal.rows, cv.CV_32FC1);
    const i = cv.Mat.eye(signal.rows, signal.rows, cv.CV_32FC1);
    const t1 = cv.Mat.ones(signal.rows - 2, 1, cv.CV_32FC1);
    const t2 = cv.matFromArray(
      signal.rows - 2,
      1,
      cv.CV_32FC1,
      new Array(signal.rows - 2).fill(-2)
    );
    const t3 = new cv.Mat();
    t1.copyTo(h.diag(0));
    t2.copyTo(h.diag(1));
    t1.copyTo(h.diag(2));
    cv.gemm(h, h, lambda * lambda, t3, 0, h, cv.GEMM_1_T);
    cv.add(i, h, h, t3, -1);
    cv.invert(h, h, cv.DECOMP_LU);
    cv.subtract(i, h, h, t3, -1);
    const s = new cv.MatVector();
    cv.split(signal, s);
    cv.gemm(h, s.get(0), 1, t3, 0, s.get(0), 0);
    cv.gemm(h, s.get(1), 1, t3, 0, s.get(1), 0);
    cv.gemm(h, s.get(2), 1, t3, 0, s.get(2), 0);
    cv.merge(s, signal);
    h.delete();
    i.delete();
    t1.delete();
    t2.delete();
    t3.delete();
    s.delete();
  }

  private movingAverage(signal: Cv, n: number, kernelSize: number): void {
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    for (let i = 0; i < n; i += 1) {
      cv.blur(signal, signal, { height: kernelSize, width: 1 });
    }
  }

  private selectGreen(signal: Cv): Cv {
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    const rgb = new cv.MatVector();
    cv.split(signal, rgb);
    const result = rgb.get(1);
    rgb.delete();
    return result;
  }

  private timeToFrequency(signal: Cv, magnitude: boolean): void {
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    const planes = new cv.MatVector();
    planes.push_back(signal);
    planes.push_back(new cv.Mat.zeros(signal.rows, 1, cv.CV_32F));
    cv.merge(planes, signal);
    cv.dft(signal, signal, cv.DFT_COMPLEX_OUTPUT);
    if (magnitude) {
      cv.split(signal, planes);
      cv.magnitude(planes.get(0), planes.get(1), signal);
    }
  }

  private drawTime(signal: Cv): void {
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    if (!this.face) {
      return;
    }
    const displayHeight = this.face.height / 2.0;
    const displayWidth = this.face.width * 0.8;
    const result = cv.minMaxLoc(signal);
    const range = result.maxVal - result.minVal || 1;
    const heightMult = displayHeight / range;
    const widthMult = displayWidth / (signal.rows - 1);
    const drawAreaTlX = this.face.x + this.face.width + 10;
    const drawAreaTlY = this.face.y;
    let start = new cv.Point(
      drawAreaTlX,
      drawAreaTlY + (result.maxVal - signal.data32F[0]) * heightMult
    );
    for (let i = 1; i < signal.rows; i += 1) {
      const end = new cv.Point(
        drawAreaTlX + i * widthMult,
        drawAreaTlY + (result.maxVal - signal.data32F[i]) * heightMult
      );
      cv.line(this.overlayMask, start, end, [255, 255, 255, 255], 2, cv.LINE_4, 0);
      start = end;
    }
  }

  private drawFrequency(signal: Cv, low: number, high: number, bandMask: Cv): void {
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    if (!this.face) {
      return;
    }
    const displayHeight = this.face.height / 2.0;
    const displayWidth = this.face.width * 0.8;
    const result = cv.minMaxLoc(signal, bandMask);
    const range = result.maxVal - result.minVal || 1;
    const heightMult = displayHeight / range;
    const widthMult = displayWidth / (high - low || 1);
    const drawAreaTlX = this.face.x + this.face.width + 10;
    const drawAreaTlY = this.face.y + this.face.height / 2.0;
    let start = new cv.Point(
      drawAreaTlX,
      drawAreaTlY + (result.maxVal - signal.data32F[low]) * heightMult
    );
    for (let i = low + 1; i <= high; i += 1) {
      const end = new cv.Point(
        drawAreaTlX + (i - low) * widthMult,
        drawAreaTlY + (result.maxVal - signal.data32F[i]) * heightMult
      );
      cv.line(this.overlayMask, start, end, [255, 0, 0, 255], 2, cv.LINE_4, 0);
      start = end;
    }
  }

  private drawBPM(bpm: number): void {
    const cv: Cv = (window as unknown as { cv: Cv }).cv;
    if (!this.face) {
      return;
    }
    cv.putText(
      this.overlayMask,
      bpm.toFixed(0),
      new cv.Point(this.face.x, this.face.y - 10),
      cv.FONT_HERSHEY_PLAIN,
      1.5,
      [255, 0, 0, 255],
      2
    );
  }

  /** Stop the camera, timers and release OpenCV resources. Safe to call twice. */
  stop(): void {
    this.stopped = true;
    if (this.scanTimer !== null) {
      clearInterval(this.scanTimer);
      this.scanTimer = null;
    }
    if (this.rppgTimer !== null) {
      clearInterval(this.rppgTimer);
      this.rppgTimer = null;
    }
    if (this.streamRequest) {
      void this.streamRequest
        .then((stream) => stream.getTracks().forEach((track) => track.stop()))
        .catch(() => undefined);
      this.streamRequest = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.video) {
      try {
        this.video.pause();
      } catch {
        // Ignore pause errors on detached elements.
      }
      this.video.srcObject = null;
    }
    this.faceValid = false;
    this.streaming = false;
    this.signal = [];
    this.timestamps = [];
    this.rescan = [];
    this.respirationSignal = [];
    this.respirationTimestamps = [];
    this.lastWaveform = null;

    const deleteMat = (mat: Cv) => {
      if (!mat) {
        return;
      }
      try {
        mat.delete();
      } catch {
        // Already released or never initialised.
      }
    };
    deleteMat(this.frameRGB);
    deleteMat(this.analysisRGB);
    deleteMat(this.lastFrameGray);
    deleteMat(this.frameGray);
    deleteMat(this.overlayMask);
    this.frameRGB = null;
    this.analysisRGB = null;
    this.analysisWidth = 0;
    this.analysisHeight = 0;
    this.lastFrameGray = null;
    this.frameGray = null;
    this.overlayMask = null;
    if (this.cap) {
      try {
        this.cap.delete();
      } catch {
        // Some OpenCV builds do not expose delete on VideoCapture.
      }
      this.cap = null;
    }
    if (this.classifier) {
      try {
        this.classifier.delete();
      } catch {
        // Ignore.
      }
      this.classifier = null;
    }
    this.face = null;
    this.lastFaceReported = null;
    this.callbacks.onFace?.(false);
  }
}
