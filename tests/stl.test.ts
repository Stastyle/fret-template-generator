import { it, expect } from 'vitest';
import { meshToBinaryStl } from '../src/geometry/stl';

it('writes a binary STL', () => {
  const mesh = {
    positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]),
    indices: new Uint32Array([0, 2, 1, 0, 1, 3, 1, 2, 3, 0, 3, 2]),
  };
  const buf = meshToBinaryStl(mesh);
  const dv = new DataView(buf);
  expect(buf.byteLength).toBe(84 + 50 * 4);
  expect(dv.getUint32(80, true)).toBe(4);
  // Normal of the first triangle (0, 2, 1) points down.
  expect([dv.getFloat32(84, true), dv.getFloat32(88, true), dv.getFloat32(92, true)]).toEqual([0, 0, -1]);
  // The second vertex of that triangle is index 2 → (0, 1, 0).
  expect(dv.getFloat32(84 + 12 + 12, true)).toBe(0);
  expect(dv.getFloat32(84 + 12 + 16, true)).toBe(1);
});
