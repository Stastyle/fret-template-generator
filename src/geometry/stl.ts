/** Triangle mesh: `positions` are xyz triples, `indices` are triangle vertex triples. */
export interface Mesh {
  positions: Float32Array;
  indices: Uint32Array;
}

const HEADER = 'Fret slotting template';

/** Serialises a mesh as binary STL (little-endian, millimetres). */
export function meshToBinaryStl(mesh: Mesh): ArrayBuffer {
  const { positions: p, indices } = mesh;
  const triangles = indices.length / 3;
  const buffer = new ArrayBuffer(84 + 50 * triangles);
  const view = new DataView(buffer);
  for (let i = 0; i < HEADER.length; i++) view.setUint8(i, HEADER.charCodeAt(i));
  view.setUint32(80, triangles, true);

  let offset = 84;
  for (let t = 0; t < triangles; t++) {
    const a = indices[3 * t] * 3;
    const b = indices[3 * t + 1] * 3;
    const c = indices[3 * t + 2] * 3;
    const ux = p[b] - p[a];
    const uy = p[b + 1] - p[a + 1];
    const uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a];
    const vy = p[c + 1] - p[a + 1];
    const vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    // "+ 0" turns -0 into 0 so axis-aligned faces get clean normals.
    view.setFloat32(offset, nx / len + 0, true);
    view.setFloat32(offset + 4, ny / len + 0, true);
    view.setFloat32(offset + 8, nz / len + 0, true);
    offset += 12;
    for (const v of [a, b, c]) {
      view.setFloat32(offset, p[v], true);
      view.setFloat32(offset + 4, p[v + 1], true);
      view.setFloat32(offset + 8, p[v + 2], true);
      offset += 12;
    }
    view.setUint16(offset, 0, true);
    offset += 2;
  }
  return buffer;
}
