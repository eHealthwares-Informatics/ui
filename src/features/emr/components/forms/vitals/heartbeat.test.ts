import { describe, expect, it } from 'vitest';
import { estimateHrvFromPulse, estimateRespiratoryRate } from './heartbeat';

describe('estimateRespiratoryRate', () => {
  it('finds a slow breathing rhythm hidden under the heartbeat band', () => {
    const fps = 30;
    const seconds = 14;
    const signal: number[] = [];
    for (let i = 0; i < fps * seconds; i += 1) {
      const t = i / fps;
      signal.push(
        120 +
          0.6 * Math.sin(2 * Math.PI * 0.25 * t) + // 15 breaths/min
          0.2 * Math.sin(2 * Math.PI * 1.25 * t) + // 75 bpm pulse
          0.03 * t
      );
    }
    const rate = estimateRespiratoryRate(signal, fps);
    expect(rate).not.toBeNull();
    expect(rate as number).toBeGreaterThan(13);
    expect(rate as number).toBeLessThan(17);
  });

  it('returns null when there is not enough signal', () => {
    expect(estimateRespiratoryRate([1, 2, 3, 4, 5], 30)).toBeNull();
  });
});

describe('estimateHrvFromPulse', () => {
  it('estimates RMSSD from pulse-peak intervals', () => {
    const fps = 30;
    const length = fps * 8;
    const samples = new Array<number>(length).fill(0);
    const peakIndices = [10, 39, 69, 98, 129, 157, 188, 216, 245];
    for (const center of peakIndices) {
      for (let i = Math.max(0, center - 5); i <= Math.min(length - 1, center + 5); i += 1) {
        samples[i] += Math.exp(-((i - center) ** 2) / 4);
      }
    }
    const hrv = estimateHrvFromPulse(samples, fps);
    expect(hrv).not.toBeNull();
    expect(hrv?.rmssdMs).toBeGreaterThan(20);
    expect(hrv?.rmssdMs).toBeLessThan(250);
    expect(hrv?.sdnnMs).toBeGreaterThan(5);
  });

  it('returns null for flat or too-short signals', () => {
    expect(estimateHrvFromPulse(new Array(300).fill(1), 30)).toBeNull();
    expect(estimateHrvFromPulse([1, 2, 3], 30)).toBeNull();
  });
});
