import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';

/** Loads the same font file the site ships. */
export function loadFont(): opentype.Font {
  const path = fileURLToPath(
    new URL('../../node_modules/@fontsource/roboto/files/roboto-latin-500-normal.woff', import.meta.url),
  );
  const buf = readFileSync(path);
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}
