import { describe, it, expect } from 'vitest';
import { textPolygons, type Polygon } from '../src/geometry/text';
import { loadFont } from './helpers/kernel';

const font = loadFont();

function bbox(ps: Polygon[]) {
  const pts = ps.flat();
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

describe('textPolygons', () => {
  it('makes digits the requested height, centred', () => {
    // Flat-topped digits are exactly the nominal height, as in the original model.
    const b = bbox(textPolygons(font, '7', 20, { centerX: 100, centerY: 40 }));
    expect(b.maxY - b.minY).toBeCloseTo(20, 2);
    expect((b.minX + b.maxX) / 2).toBeCloseTo(100, 6);
    expect((b.minY + b.maxY) / 2).toBeCloseTo(40, 6);
  });
  it('anchors by bottom edge', () => {
    const b = bbox(textPolygons(font, '12', 6, { centerX: 377.58, bottomY: 10 }));
    expect(b.minY).toBeCloseTo(10, 6);
    // "2" is round on top, so it overshoots the 6 mm flat height slightly.
    expect(b.maxY - b.minY).toBeGreaterThanOrEqual(6);
    expect(b.maxY - b.minY).toBeLessThan(6.15);
    expect((b.minX + b.maxX) / 2).toBeCloseTo(377.58, 6);
  });
  it('keeps inner contours', () => {
    expect(textPolygons(font, '0', 20, { centerX: 0, centerY: 0 }).length).toBe(2);
    expect(textPolygons(font, '25.4"', 20, { centerX: 0, centerY: 0 }).length).toBeGreaterThanOrEqual(6);
  });
  it('is upright', () => {
    // The flat top bar of a "7" is wider than its foot.
    const pts = textPolygons(font, '7', 20, { centerX: 0, centerY: 0 }).flat();
    const width = (a: [number, number][]) => Math.max(...a.map((p) => p[0])) - Math.min(...a.map((p) => p[0]));
    expect(width(pts.filter((p) => p[1] > 5))).toBeGreaterThan(width(pts.filter((p) => p[1] < -5)));
  });
  it('returns nothing for an empty string', () => {
    expect(textPolygons(font, '', 20, { centerX: 0, centerY: 0 })).toEqual([]);
  });
});
