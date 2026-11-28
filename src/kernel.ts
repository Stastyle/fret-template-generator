import Module, { type ManifoldToplevel } from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import opentype, { type Font } from 'opentype.js';
import fontUrl from '@fontsource/roboto/files/roboto-latin-500-normal.woff?url';

/** Loads the geometry kernel and the engraving font. Call once. */
export async function loadKernel(): Promise<{ wasm: ManifoldToplevel; font: Font }> {
  const [wasm, fontData] = await Promise.all([
    Module({ locateFile: () => wasmUrl }),
    fetch(fontUrl).then((r) => {
      if (!r.ok) throw new Error(`Font request failed: ${r.status}`);
      return r.arrayBuffer();
    }),
  ]);
  wasm.setup();
  return { wasm, font: opentype.parse(fontData) };
}
