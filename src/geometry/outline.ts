import type { CrossSection, ManifoldToplevel } from 'manifold-3d';
import { HOLE_DIAMETER, HOLE_OFFSET, NOTCH_WIDTH, WIDTH, notchCenterX, templateLength } from './frets';

const CORNER_RADIUS = 5;
const CORNER_SEGMENTS = 128;
/** Half the width of the notch's flat bottom: the bottom is 1.5·√2 wide. */
const NOTCH_BOTTOM_HALF = 0.75 * Math.SQRT2;
/** 45° walls, so the depth equals the horizontal run of each wall. */
const NOTCH_DEPTH = NOTCH_WIDTH / 2 - NOTCH_BOTTOM_HALF;

/**
 * Plan-view outline of the template: a rounded rectangle with one trapezoid
 * notch per fret cut into the Y = 0 edge and a round hanging hole in the head.
 * Notches that overlap simply merge.
 * The caller owns the returned cross-section and must delete it.
 */
export function buildOutline(wasm: ManifoldToplevel, scaleMm: number, frets: number): CrossSection {
  const { CrossSection } = wasm;
  const length = templateLength(scaleMm, frets);
  const r = CORNER_RADIUS;

  const circle = CrossSection.circle(r, CORNER_SEGMENTS);
  const corners = [
    circle.translate([r, r]),
    circle.translate([length - r, r]),
    circle.translate([r, WIDTH - r]),
    circle.translate([length - r, WIDTH - r]),
  ];
  const body = CrossSection.hull(corners);

  const half = NOTCH_WIDTH / 2;
  const trapezoids: [number, number][][] = [];
  for (let n = 0; n <= frets; n++) {
    const c = notchCenterX(scaleMm, n);
    // Extended below the edge to Y = -1 so no edge coincides with the body's.
    trapezoids.push([
      [c - half, -1],
      [c + half, -1],
      [c + half, 0],
      [c + NOTCH_BOTTOM_HALF, NOTCH_DEPTH],
      [c - NOTCH_BOTTOM_HALF, NOTCH_DEPTH],
      [c - half, 0],
    ]);
  }
  const notches = CrossSection.union(trapezoids);
  const disc = CrossSection.circle(HOLE_DIAMETER / 2, CORNER_SEGMENTS);
  const hole = disc.translate([HOLE_OFFSET, WIDTH / 2]);
  const cuts = notches.add(hole);
  const outline = body.subtract(cuts);

  for (const o of [circle, ...corners, body, notches, disc, hole, cuts]) o.delete();
  return outline;
}
