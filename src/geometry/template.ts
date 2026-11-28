import type { ManifoldToplevel } from 'manifold-3d';
import type { Font } from 'opentype.js';
import type { TemplateParams } from '../inputs';
import { HEAD, TAIL, THICKNESS, WIDTH, markedFrets, notchCenterX, templateLength } from './frets';
import { buildOutline } from './outline';
import type { Mesh } from './stl';
import { textPolygons, type Polygon } from './text';

export interface TemplateResult {
  mesh: Mesh;
  lengthMm: number;
  volumeMm3: number;
}

const RECESS_DEPTH = 1;
const LABEL_HEIGHT = 20;
const FRET_NUMBER_HEIGHT = 6;
/** Distance from the notch edge to the bottom of the fret numbers. */
const FRET_NUMBER_OFFSET = 10;

/**
 * Outlines of the centred label. It is 20 mm tall when it fits; on a short
 * template it is scaled down so it stays clear of the 50 mm head (where the
 * hanging hole is) and the 50 mm tail.
 */
export function labelPolygons(font: Font, label: string, lengthMm: number): Polygon[] {
  const anchor = { centerX: lengthMm / 2, centerY: WIDTH / 2 };
  const full = textPolygons(font, label, LABEL_HEIGHT, anchor);
  let minX = Infinity;
  let maxX = -Infinity;
  for (const poly of full) {
    for (const [x] of poly) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
  }
  const room = lengthMm - HEAD - TAIL;
  const width = maxX - minX;
  if (full.length === 0 || width <= room) return full;
  return textPolygons(font, label, (LABEL_HEIGHT * room) / width, anchor);
}

/**
 * Builds the template solid: the notched outline extruded to full thickness,
 * with the label and the fret numbers recessed into the top face.
 * Lies flat on Z = 0 with the text face up.
 */
export function buildTemplate(wasm: ManifoldToplevel, font: Font, params: TemplateParams): TemplateResult {
  const { scaleMm, frets, label } = params;
  const lengthMm = templateLength(scaleMm, frets);

  const text: Polygon[] = labelPolygons(font, label, lengthMm);
  for (const n of markedFrets(frets)) {
    text.push(
      ...textPolygons(font, String(n), FRET_NUMBER_HEIGHT, {
        centerX: notchCenterX(scaleMm, n),
        bottomY: FRET_NUMBER_OFFSET,
      }),
    );
  }

  const owned: { delete(): void }[] = [];
  const keep = <T extends { delete(): void }>(o: T): T => {
    owned.push(o);
    return o;
  };
  try {
    const outline = keep(buildOutline(wasm, scaleMm, frets));
    let solid = keep(outline.extrude(THICKNESS));
    if (text.length > 0) {
      // Even-odd fill keeps the counters of 0, 4, 9 whatever the contour winding.
      const glyphs = keep(new wasm.CrossSection(text, 'EvenOdd'));
      // The cutter rises 1 mm above the top face so no faces are coplanar.
      const tall = keep(glyphs.extrude(RECESS_DEPTH + 1));
      const cutter = keep(tall.translate([0, 0, THICKNESS - RECESS_DEPTH]));
      solid = keep(solid.subtract(cutter));
    }

    const status = solid.status();
    if (status !== 'NoError' || solid.isEmpty()) {
      throw new Error(`Geometry failed: ${solid.isEmpty() ? 'empty result' : status}`);
    }

    const raw = solid.getMesh();
    const count = raw.vertProperties.length / raw.numProp;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[3 * i] = raw.vertProperties[i * raw.numProp];
      positions[3 * i + 1] = raw.vertProperties[i * raw.numProp + 1];
      positions[3 * i + 2] = raw.vertProperties[i * raw.numProp + 2];
    }
    return {
      mesh: { positions, indices: new Uint32Array(raw.triVerts) },
      lengthMm,
      volumeMm3: solid.volume(),
    };
  } finally {
    for (const o of owned) o.delete();
  }
}
