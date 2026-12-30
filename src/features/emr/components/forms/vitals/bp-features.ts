/**
 * Morphological PPG feature extraction for the camera BP screening model.
 * Kept in lock-step with `scripts/train_bp_models.py` (125 Hz target, 15
 * waveform features + 5 demographics = 20 model inputs).
 */

export type BpDemographics = {
  age: number;
  gender: number; // 1 = male, 0 = female
  height: number; // cm
  weight: number; // kg
};

export type BpFeatureInput = {
  samples: number[];
  sampleRateHz: number;
  heartRateBpm?: number;
};

export const BP_FEATURE_COUNT = 15;
export const BP_INPUT_COUNT = 20;

const TARGET_FS = 125;

function meanStd(values: number[]): { mean: number; std: number } {
  if (values.length === 0) {
    return { mean: 0, std: 0 };
  }
  let mean = 0;
  for (const value of values) {
    mean += value;
  }
  mean /= values.length;
  let variance = 0;
  for (const value of values) {
    variance += (value - mean) ** 2;
  }
  return { mean, std: Math.sqrt(variance / values.length) };
}

/** Catmull-Rom cubic upsampling from camera frame rate to 125 Hz. */
export function cubicUpsample(samples: number[], fromFs: number, toFs: number): number[] {
  if (samples.length === 0) {
    return [];
  }
  if (!Number.isFinite(fromFs) || fromFs <= 0 || fromFs === toFs) {
    return [...samples];
  }
  const ratio = toFs / fromFs;
  const outLength = Math.max(1, Math.round(samples.length * ratio));
  const out = new Array<number>(outLength);
  const last = samples.length - 1;
  const cubic = (p0: number, p1: number, p2: number, p3: number, t: number): number => {
    const a = -0.5 * p0 + 1.5 * p1 - 1.5 * p2 + 0.5 * p3;
    const b = p0 - 2.5 * p1 + 2 * p2 - 0.5 * p3;
    const c = -0.5 * p0 + 0.5 * p2;
    return ((a * t + b) * t + c) * t + p1;
  };
  for (let i = 0; i < outLength; i += 1) {
    const position = i / ratio;
    const base = Math.floor(position);
    const t = position - base;
    const p0 = samples[Math.max(0, base - 1)];
    const p1 = samples[Math.max(0, Math.min(last, base))];
    const p2 = samples[Math.max(0, Math.min(last, base + 1))];
    const p3 = samples[Math.max(0, Math.min(last, base + 2))];
    out[i] = cubic(p0, p1, p2, p3, t);
  }
  return out;
}

export function movingAverage(values: number[], windowSize = 5): number[] {
  const half = Math.floor(windowSize / 2);
  const out = new Array<number>(values.length);
  for (let i = 0; i < values.length; i += 1) {
    const start = Math.max(0, i - half);
    const end = Math.min(values.length, i + half + 1);
    let sum = 0;
    for (let j = start; j < end; j += 1) {
      sum += values[j];
    }
    out[i] = sum / (end - start);
  }
  return out;
}

export function derivative(values: number[]): number[] {
  const out = new Array<number>(values.length).fill(0);
  if (values.length < 2) {
    return out;
  }
  for (let i = 1; i < values.length - 1; i += 1) {
    out[i] = (values[i + 1] - values[i - 1]) / 2;
  }
  out[0] = values[1] - values[0];
  out[out.length - 1] = values[values.length - 1] - values[values.length - 2];
  return out;
}

export function findPeaksJsMatch(values: number[], minDistance: number): number[] {
  const { mean, std } = meanStd(values);
  const threshold = mean + 0.3 * std;
  const candidates: number[] = [];
  for (let i = 1; i < values.length - 1; i += 1) {
    if (values[i] > threshold && values[i] > values[i - 1] && values[i] >= values[i + 1]) {
      candidates.push(i);
    }
  }
  const peaks: number[] = [];
  for (const index of candidates) {
    if (peaks.length === 0 || index - peaks[peaks.length - 1] >= minDistance) {
      peaks.push(index);
    } else if (values[index] > values[peaks[peaks.length - 1]]) {
      peaks[peaks.length - 1] = index;
    }
  }
  return peaks;
}

export function findMinIndex(values: number[], start: number, endInclusive: number): number {
  let best = Math.max(0, Math.min(values.length - 1, start));
  const end = Math.max(best, Math.min(values.length - 1, endInclusive));
  for (let i = best + 1; i <= end; i += 1) {
    if (values[i] < values[best]) {
      best = i;
    }
  }
  return best;
}

export function findMaxIndex(values: number[], start: number, endInclusive: number): number {
  let best = Math.max(0, Math.min(values.length - 1, start));
  const end = Math.max(best, Math.min(values.length - 1, endInclusive));
  for (let i = best + 1; i <= end; i += 1) {
    if (values[i] > values[best]) {
      best = i;
    }
  }
  return best;
}

export function computePulseWidth(
  values: number[],
  start: number,
  peak: number,
  end: number,
  threshold: number
): number {
  let left = peak;
  while (left > start && values[left] > threshold) {
    left -= 1;
  }
  let right = peak;
  while (right < end && values[right] > threshold) {
    right += 1;
  }
  return right - left;
}

/**
 * Extract the 15 morphological features from a 1D PPG waveform. Returns null
 * when the signal has too few clean beats.
 */
export function extractMorphologicalFeatures(rawSamples: number[], fps = 30): number[] | null {
  if (!rawSamples || rawSamples.length < 3) {
    return null;
  }
  const { mean, std } = meanStd(rawSamples);
  if (!Number.isFinite(std) || std < 1e-5) {
    return null;
  }
  const normalized = rawSamples.map((value) => (value - mean) / std);
  const upsampled = cubicUpsample(normalized, fps, TARGET_FS);
  const sig = (() => {
    const stats = meanStd(upsampled);
    if (!Number.isFinite(stats.std) || stats.std < 1e-5) {
      return upsampled.map(() => 0);
    }
    return upsampled.map((value) => (value - stats.mean) / stats.std);
  })();

  const smooth = movingAverage(sig, 5);
  const d1 = derivative(smooth);
  const d2 = derivative(d1);
  const peaks = findPeaksJsMatch(smooth, Math.floor(0.35 * TARGET_FS));
  if (peaks.length < 3) {
    return null;
  }

  const beatMetrics: number[][] = [];
  for (let i = 0; i < peaks.length - 1; i += 1) {
    const p1 = peaks[i];
    const p2 = peaks[i + 1];
    const beatPeriodSec = (p2 - p1) / TARGET_FS;
    if (beatPeriodSec < 0.33 || beatPeriodSec > 1.5) {
      continue;
    }
    const footStart = findMinIndex(smooth, Math.max(0, p1 - Math.floor(0.35 * TARGET_FS)), p1);
    const footEnd = findMinIndex(smooth, p1, p2);
    const footVal = smooth[footStart];
    const peakVal = smooth[p1];
    const pulseAmp = peakVal - footVal;
    if (pulseAmp <= 1e-5) {
      continue;
    }
    const systolicUpstroke = (p1 - footStart) / TARGET_FS;
    const diastolicDecay = (footEnd - p1) / TARGET_FS;
    const crestRatio = systolicUpstroke / beatPeriodSec;
    const pw25 =
      computePulseWidth(smooth, footStart, p1, footEnd, footVal + 0.25 * pulseAmp) / TARGET_FS;
    const pw50 =
      computePulseWidth(smooth, footStart, p1, footEnd, footVal + 0.5 * pulseAmp) / TARGET_FS;
    const pw66 =
      computePulseWidth(smooth, footStart, p1, footEnd, footVal + 0.66 * pulseAmp) / TARGET_FS;
    const pw75 =
      computePulseWidth(smooth, footStart, p1, footEnd, footVal + 0.75 * pulseAmp) / TARGET_FS;
    const notchStart = p1 + Math.floor(0.08 * TARGET_FS);
    const notchEnd = Math.min(footEnd, p1 + Math.floor(0.45 * TARGET_FS));
    const notchIdx = notchEnd > notchStart ? findMaxIndex(d2, notchStart, notchEnd) : notchStart;
    const notchAmpRatio = (smooth[notchIdx] - footVal) / pulseAmp;
    const notchToPeakTime = (notchIdx - p1) / TARGET_FS;

    const aIdx = findMaxIndex(d2, footStart, p1);
    const aVal = Math.abs(d2[aIdx]) > 1e-6 ? d2[aIdx] : 1e-6;
    const bEnd = Math.min(footEnd, aIdx + Math.floor(0.15 * TARGET_FS));
    const bIdx = findMinIndex(d2, aIdx, bEnd);
    const bRatio = d2[bIdx] / aVal;
    const cEnd = Math.min(footEnd, bIdx + Math.floor(0.15 * TARGET_FS));
    const cIdx = findMaxIndex(d2, bIdx, cEnd);
    const cRatio = d2[cIdx] / aVal;
    const dEnd = Math.min(footEnd, cIdx + Math.floor(0.15 * TARGET_FS));
    const dIdx = findMinIndex(d2, cIdx, dEnd);
    const dRatio = d2[dIdx] / aVal;
    let maxSlope = -Infinity;
    for (let j = footStart; j <= p1; j += 1) {
      if (d1[j] > maxSlope) {
        maxSlope = d1[j];
      }
    }
    const maxSlopeNorm = maxSlope / pulseAmp;
    beatMetrics.push([
      60 / beatPeriodSec,
      beatPeriodSec * 1000,
      systolicUpstroke,
      diastolicDecay,
      crestRatio,
      pw25,
      pw50,
      pw66,
      pw75,
      notchAmpRatio,
      notchToPeakTime,
      bRatio,
      cRatio,
      dRatio,
      maxSlopeNorm,
    ]);
  }
  if (beatMetrics.length < 2) {
    return null;
  }
  const result = new Array<number>(BP_FEATURE_COUNT).fill(0);
  for (let col = 0; col < BP_FEATURE_COUNT; col += 1) {
    let sum = 0;
    for (const row of beatMetrics) {
      sum += row[col];
    }
    result[col] = sum / beatMetrics.length;
  }
  // Column 1: replace mean beat period with SDNN (ms) across beats.
  const intervals = beatMetrics.map((row) => row[1]);
  const intervalStats = meanStd(intervals);
  result[1] = intervalStats.std;
  return result;
}

/** Build the 20-element vector expected by sbp_model.onnx / dbp_model.onnx. */
export function buildBpFeatureVector(
  waveform: BpFeatureInput,
  demographics: BpDemographics
): Float32Array | null {
  if (!Number.isFinite(waveform.sampleRateHz) || waveform.sampleRateHz <= 0) {
    return null;
  }
  if (
    !Number.isFinite(demographics.age) ||
    !Number.isFinite(demographics.height) ||
    !Number.isFinite(demographics.weight) ||
    demographics.age <= 0 ||
    demographics.height <= 0 ||
    demographics.weight <= 0
  ) {
    return null;
  }
  const morph = extractMorphologicalFeatures(waveform.samples, waveform.sampleRateHz);
  if (!morph || morph.some((value) => !Number.isFinite(value))) {
    return null;
  }
  const bmi = demographics.weight / (demographics.height / 100) ** 2;
  const vector = [
    demographics.age,
    demographics.gender,
    demographics.height,
    demographics.weight,
    bmi,
    ...morph,
  ];
  if (vector.length !== BP_INPUT_COUNT || vector.some((value) => !Number.isFinite(value))) {
    return null;
  }
  return Float32Array.from(vector);
}

/** Calculate age in years from YYYY-MM-DD (or ISO) date of birth. */
export function calculateAge(
  dateOfBirth: string | null | undefined,
  now = new Date()
): number | null {
  if (!dateOfBirth) {
    return null;
  }
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) {
    return null;
  }
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age > 0 && age < 130 ? age : null;
}

/** Encode patient profile gender to the training label (male = 1). */
export function encodeGender(gender: string | null | undefined): number | null {
  if (!gender) {
    return null;
  }
  const normalized = gender.trim().toUpperCase();
  if (['M', 'MALE', 'MAN', '1'].includes(normalized)) {
    return 1;
  }
  if (['F', 'FEMALE', 'WOMAN', '0'].includes(normalized)) {
    return 0;
  }
  return null;
}
