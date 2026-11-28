/** Fret maths for the slotting template. All lengths in millimetres. */

export const HEAD = 50;
export const TAIL = 50;
export const NOTCH_WIDTH = 10;
export const WIDTH = 80;
export const THICKNESS = 5;
/** Hanging hole in the head: centre distance from the head end, and diameter. */
export const HOLE_OFFSET = 30;
export const HOLE_DIAMETER = 10;

const MARKED = [1, 3, 5, 7, 9, 12, 15, 17, 19, 21, 24];

/** Distance from fret 0 (the nut) to fret n, equal temperament. */
export function fretDistance(scaleMm: number, n: number): number {
  return scaleMm * (1 - Math.pow(2, -n / 12));
}

/** X position of the centre of the notch for fret n. */
export function notchCenterX(scaleMm: number, n: number): number {
  return HEAD + NOTCH_WIDTH / 2 + fretDistance(scaleMm, n);
}

/** Overall template length: 50 mm before the first notch, 50 mm after the last. */
export function templateLength(scaleMm: number, frets: number): number {
  return HEAD + NOTCH_WIDTH + fretDistance(scaleMm, frets) + TAIL;
}

/** Frets that get an engraved number, limited to those that exist. */
export function markedFrets(frets: number): number[] {
  return MARKED.filter((n) => n <= frets);
}
