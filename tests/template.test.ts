import { describe, it, expect, beforeAll } from 'vitest';
import Module, { type ManifoldToplevel } from 'manifold-3d';
import { buildTemplate, labelPolygons } from '../src/geometry/template';
import { loadFont } from './helpers/kernel';

let wasm: ManifoldToplevel;
const font = loadFont();
beforeAll(async () => {
  wasm = await Module();
  wasm.setup();
});

const ref = { scaleMm: 645.16, frets: 24, label: '25.4" - 24 Frets' };

/** True when every undirected edge is shared by exactly two triangles. */
function isWatertight(indices: Uint32Array): boolean {
  const count = new Map<string, number>();
  for (let i = 0; i < indices.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = indices[i + k];
      const b = indices[i + ((k + 1) % 3)];
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  }
  return [...count.values()].every((v) => v === 2);
}

function extent(polys: [number, number][][]) {
  const pts = polys.flat();
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

describe('buildTemplate', () => {
  it('builds the reference template', () => {
    const r = buildTemplate(wasm, font, ref);
    expect(r.lengthMm).toBeCloseTo(593.87, 6);
    expect(r.volumeMm3).toBeGreaterThan(593.87 * 80 * 5 * 0.95);
    expect(r.volumeMm3).toBeLessThan(593.87 * 80 * 5);
    expect(r.mesh.indices.length % 3).toBe(0);
    let minZ = Infinity;
    let maxZ = -Infinity;
    let maxX = -Infinity;
    for (let i = 0; i < r.mesh.positions.length; i += 3) {
      maxX = Math.max(maxX, r.mesh.positions[i]);
      minZ = Math.min(minZ, r.mesh.positions[i + 2]);
      maxZ = Math.max(maxZ, r.mesh.positions[i + 2]);
    }
    expect(minZ).toBeCloseTo(0, 5);
    expect(maxZ).toBeCloseTo(5, 5);
    expect(maxX).toBeCloseTo(593.87, 3);
  });
  it('recesses text exactly 1 mm', () => {
    const r = buildTemplate(wasm, font, ref);
    const zs = new Set<number>();
    for (let i = 2; i < r.mesh.positions.length; i += 3) zs.add(Math.round(r.mesh.positions[i] * 1000) / 1000);
    expect([...zs].sort((a, b) => a - b)).toEqual([0, 4, 5]);
  });
  it('engraves the scale label and the fret numbers', () => {
    const withLabel = buildTemplate(wasm, font, { scaleMm: 645.16, frets: 12, label: '25.4"' });
    const blank = buildTemplate(wasm, font, { scaleMm: 645.16, frets: 12, label: '' });
    const more = buildTemplate(wasm, font, { scaleMm: 645.16, frets: 24, label: '' });
    // The label removes material; so do the six fret numbers on a 12-fret template.
    expect(withLabel.volumeMm3).toBeLessThan(blank.volumeMm3 - 100);
    const outline12 = (322.58 + 110) * 80 * 5;
    expect(blank.volumeMm3).toBeLessThan(outline12 - 13 * 119 - 30);
    expect(more.mesh.indices.length).toBeGreaterThan(blank.mesh.indices.length);
  });
  it.each([
    [300, 36],
    [1000, 12],
    [300, 12],
    [1000, 36],
    [647.7, 24],
  ])('is a valid solid for %d mm / %d frets', (scaleMm, frets) => {
    const r = buildTemplate(wasm, font, { scaleMm, frets, label: `${scaleMm} mm` });
    expect(r.volumeMm3).toBeGreaterThan(0);
    expect(r.mesh.indices.length).toBeGreaterThan(0);
    expect(isWatertight(r.mesh.indices)).toBe(true);
  });
  it('sets the label 20 mm tall and centred when there is room', () => {
    const e = extent(labelPolygons(font, '25.4" - 24 Frets', 593.87));
    // Digits are 20 mm; the quote mark and the "F" rise slightly above them.
    expect(e.maxY - e.minY).toBeGreaterThanOrEqual(20);
    expect(e.maxY - e.minY).toBeLessThan(21.5);
    expect((e.minX + e.maxX) / 2).toBeCloseTo(593.87 / 2, 6);
    expect((e.minY + e.maxY) / 2).toBeCloseTo(40, 6);
  });
  it('shrinks the label to stay 50 mm clear of both ends on a short template', () => {
    const L = 260;
    const e = extent(labelPolygons(font, '11.811" - 12 Frets', L));
    expect(e.minX).toBeGreaterThanOrEqual(50 - 1e-6);
    expect(e.maxX).toBeLessThanOrEqual(L - 50 + 1e-6);
    expect(e.maxY - e.minY).toBeLessThan(20);
    expect((e.minY + e.maxY) / 2).toBeCloseTo(40, 6);
  });
  it('is watertight', () => {
    expect(isWatertight(buildTemplate(wasm, font, ref).mesh.indices)).toBe(true);
  });
});
