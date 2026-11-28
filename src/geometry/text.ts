import type { Font, PathCommand } from 'opentype.js';

export type Polygon = [number, number][];

/** Where to put the text: centred in X, and either centred in Y or sitting on a line. */
export type Anchor = { centerX: number } & ({ centerY: number } | { bottomY: number });

const CURVE_STEPS = 8;

/**
 * Path commands for `text` set on one line. Glyphs are placed one by one by
 * advance width: opentype.js's own string layout throws on Roboto's
 * substitution tables, and digits need no shaping.
 */
function glyphCommands(font: Font, text: string, size: number): PathCommand[] {
  const scale = size / font.unitsPerEm;
  const commands: PathCommand[] = [];
  let x = 0;
  for (const ch of text) {
    const glyph = font.charToGlyph(ch);
    commands.push(...glyph.getPath(x, 0, size).commands);
    x += (glyph.advanceWidth ?? 0) * scale;
  }
  return commands;
}

/**
 * Outlines of `text` as closed polygons in millimetres, Y up.
 * The font size is chosen so flat-topped digits (1, 4, 5, 7) are exactly
 * `digitHeightMm` tall; round digits overshoot slightly, as in any typeface.
 * Contours are returned as-is; fill them with the even-odd rule so the
 * counters of 0, 4, 6, 8, 9 stay open whatever the font's winding.
 */
export function textPolygons(font: Font, text: string, digitHeightMm: number, anchor: Anchor): Polygon[] {
  const flat = font.charToGlyph('7').getMetrics();
  const size = (digitHeightMm * font.unitsPerEm) / (flat.yMax - flat.yMin);

  const polygons: Polygon[] = [];
  let current: Polygon = [];
  let x0 = 0;
  let y0 = 0;
  const close = () => {
    if (current.length >= 3) polygons.push(current);
    current = [];
  };

  // opentype paths are Y-down; negate Y as points are emitted.
  for (const cmd of glyphCommands(font, text, size)) {
    switch (cmd.type) {
      case 'M':
        close();
        current.push([cmd.x, -cmd.y]);
        break;
      case 'L':
        current.push([cmd.x, -cmd.y]);
        break;
      case 'Q':
        for (let i = 1; i <= CURVE_STEPS; i++) {
          const t = i / CURVE_STEPS;
          const u = 1 - t;
          current.push([
            u * u * x0 + 2 * u * t * cmd.x1 + t * t * cmd.x,
            -(u * u * y0 + 2 * u * t * cmd.y1 + t * t * cmd.y),
          ]);
        }
        break;
      case 'C':
        for (let i = 1; i <= CURVE_STEPS; i++) {
          const t = i / CURVE_STEPS;
          const u = 1 - t;
          current.push([
            u * u * u * x0 + 3 * u * u * t * cmd.x1 + 3 * u * t * t * cmd.x2 + t * t * t * cmd.x,
            -(u * u * u * y0 + 3 * u * u * t * cmd.y1 + 3 * u * t * t * cmd.y2 + t * t * t * cmd.y),
          ]);
        }
        break;
      case 'Z':
        close();
        break;
    }
    if (cmd.type !== 'Z') {
      x0 = cmd.x;
      y0 = cmd.y;
    }
  }
  close();
  if (polygons.length === 0) return [];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const poly of polygons) {
    for (const [x, y] of poly) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  const dx = anchor.centerX - (minX + maxX) / 2;
  const dy = 'centerY' in anchor ? anchor.centerY - (minY + maxY) / 2 : anchor.bottomY - minY;
  return polygons.map((poly) => poly.map(([x, y]) => [x + dx, y + dy] as [number, number]));
}
