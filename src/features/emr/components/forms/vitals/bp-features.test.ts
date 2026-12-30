import { describe, expect, it } from 'vitest';
import {
  buildBpFeatureVector,
  calculateAge,
  encodeGender,
  extractMorphologicalFeatures,
} from './bp-features';

function syntheticPulse(fps = 30, seconds = 9, bpm = 72): number[] {
  const samples: number[] = [];
  const frequency = bpm / 60;
  for (let i = 0; i < fps * seconds; i += 1) {
    const t = i / fps;
    // Pulse-like shape with a dicrotic component.
    samples.push(
      Math.sin(2 * Math.PI * frequency * t) +
        0.25 * Math.sin(4 * Math.PI * frequency * t + 0.3) +
        0.05 * Math.sin(2 * Math.PI * 0.2 * t)
    );
  }
  return samples;
}

describe('BP feature extraction', () => {
  it('extracts 15 finite morphological features from a 9s 30Hz pulse', () => {
    const features = extractMorphologicalFeatures(syntheticPulse(), 30);
    expect(features).not.toBeNull();
    expect(features).toHaveLength(15);
    expect(features?.every((value) => Number.isFinite(value))).toBe(true);
    expect(features?.[0] as number).toBeGreaterThan(55);
    expect(features?.[0] as number).toBeLessThan(90);
  });

  it('builds the 20-element model input (5 demographics + 15 waveform)', () => {
    const vector = buildBpFeatureVector(
      { samples: syntheticPulse(), sampleRateHz: 30 },
      { age: 45, gender: 1, height: 175, weight: 72 }
    );
    expect(vector).not.toBeNull();
    expect(vector).toHaveLength(20);
    const head = Array.from(vector!.slice(0, 5));
    expect(head.slice(0, 4)).toEqual([45, 1, 175, 72]);
    expect(head[4]).toBeCloseTo(72 / 1.75 ** 2, 4);
  });

  it('derives age and sex from the patient profile', () => {
    expect(calculateAge('1980-06-15', new Date('2026-06-20'))).toBe(46);
    expect(calculateAge('1980-06-15', new Date('2026-06-10'))).toBe(45);
    expect(calculateAge(null)).toBeNull();
    expect(encodeGender('MALE')).toBe(1);
    expect(encodeGender('female')).toBe(0);
    expect(encodeGender(null)).toBeNull();
  });
});
