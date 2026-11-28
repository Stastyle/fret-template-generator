import { describe, it, expect, beforeAll } from 'vitest';
import Module, { type ManifoldToplevel } from 'manifold-3d';
import { buildOutline } from '../src/geometry/outline';

let wasm: ManifoldToplevel;
beforeAll(async () => {
  wasm = await Module();
  wasm.setup();
});

const S = 645.16;

describe('buildOutline', () => {
  it('has the right bounds', () => {
    const o = buildOutline(wasm, S, 24);
    const b = o.bounds();
    expect(b.min[0]).toBeCloseTo(0, 6);
    expect(b.min[1]).toBeCloseTo(0, 6);
    expect(b.max[0]).toBeCloseTo(593.87, 4);
    expect(b.max[1]).toBeCloseTo(80, 6);
    o.delete();
  });
  it('removes exactly 13 notches for 12 frets', () => {
    const L = 322.58 + 110;
    const notch = ((10 + 1.5 * Math.SQRT2) / 2) * (5 - 0.75 * Math.SQRT2);
    const expected = L * 80 - (4 - Math.PI) * 25 - 13 * notch;
    const o = buildOutline(wasm, S, 12);
    expect(o.area()).toBeCloseTo(expected, 0);
    expect(o.numContour()).toBe(1);
    o.delete();
  });
  it('merges overlapping notches into one contour', () => {
    const o = buildOutline(wasm, 300, 36);
    expect(o.numContour()).toBe(1);
    expect(o.isEmpty()).toBe(false);
    o.delete();
  });
});
