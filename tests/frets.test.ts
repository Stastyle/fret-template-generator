import { describe, it, expect } from 'vitest';
import { fretDistance, notchCenterX, templateLength, markedFrets } from '../src/geometry/frets';

const S = 25.4 * 25.4; // 645.16, the owner's reference model

describe('fret maths', () => {
  it('matches the reference model', () => {
    expect(fretDistance(S, 0)).toBe(0);
    expect(fretDistance(S, 1)).toBeCloseTo(36.21, 3);
    expect(fretDistance(S, 12)).toBeCloseTo(322.58, 6);
    expect(fretDistance(S, 24)).toBeCloseTo(483.87, 6);
    expect(notchCenterX(S, 0)).toBe(55);
    expect(notchCenterX(S, 24)).toBeCloseTo(538.87, 6);
  });
  it('applies the 50 mm head and tail rule', () => {
    expect(templateLength(S, 24)).toBeCloseTo(593.87, 6);
    expect(templateLength(647.7, 24)).toBeCloseTo(595.775, 6);
  });
  it('lists only marked frets that exist', () => {
    expect(markedFrets(24)).toEqual([1, 3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);
    expect(markedFrets(22)).toEqual([1, 3, 5, 7, 9, 12, 15, 17, 19, 21]);
    expect(markedFrets(12)).toEqual([1, 3, 5, 7, 9, 12]);
    expect(markedFrets(36)).toEqual([1, 3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);
  });
});
