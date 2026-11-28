import { describe, it, expect, beforeAll } from 'vitest';
import Module, { type ManifoldToplevel } from 'manifold-3d';
import { buildTemplate } from '../src/geometry/template';
import { loadFont } from './helpers/kernel';

let wasm: ManifoldToplevel;
const font = loadFont();
beforeAll(async () => {
  wasm = await Module();
  wasm.setup();
});

const ref = { scaleMm: 645.16, frets: 24, label: '25.4"' };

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
  });
  it('is watertight', () => {
    // Every undirected edge is shared by exactly two triangles.
    const { indices } = buildTemplate(wasm, font, ref).mesh;
    const count = new Map<string, number>();
    for (let i = 0; i < indices.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const a = indices[i + k];
        const b = indices[i + ((k + 1) % 3)];
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        count.set(key, (count.get(key) ?? 0) + 1);
      }
    }
    expect([...count.values()].every((v) => v === 2)).toBe(true);
  });
});
