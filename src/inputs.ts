/** Parsing and validation of the raw form values. */

export type Unit = 'in' | 'mm';

export interface TemplateParams {
  scaleMm: number;
  frets: number;
  /** Text engraved in the middle of the template, e.g. `25.4" - 24 Frets`. */
  label: string;
}

export type ParseResult =
  | { ok: true; params: TemplateParams; fileName: string }
  | { ok: false; message: string };

export const SCALE_MIN_MM = 300;
export const SCALE_MAX_MM = 1000;
export const FRETS_MIN = 12;
export const FRETS_MAX = 36;
const MM_PER_INCH = 25.4;
/** Slack on the range limits so a value rounded by the unit toggle stays valid. */
const RANGE_SLACK_MM = 0.005;

const SCALE_NOT_A_NUMBER = 'Enter a scale length, for example 25.5';
const SCALE_OUT_OF_RANGE = 'Scale length must be between 300 and 1000 mm (11.82 to 39.37 in)';
const FRETS_INVALID = 'Fret count must be a whole number from 12 to 36';

/** Reads a positive decimal number; a single comma counts as the decimal point. */
function parseNumber(text: string): number | null {
  const t = text.trim();
  if (!/^(\d+([.,]\d*)?|[.,]\d+)$/.test(t)) return null;
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** Removes floating point noise below one nanometre. */
function clean(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

export function parseInputs(scaleText: string, unit: Unit, fretsText: string): ParseResult {
  const value = parseNumber(scaleText);
  if (value === null) return { ok: false, message: SCALE_NOT_A_NUMBER };

  const scaleMm = clean(unit === 'in' ? value * MM_PER_INCH : value);
  if (scaleMm < SCALE_MIN_MM - RANGE_SLACK_MM || scaleMm > SCALE_MAX_MM + RANGE_SLACK_MM) {
    return { ok: false, message: SCALE_OUT_OF_RANGE };
  }

  const f = fretsText.trim();
  const frets = /^\d+$/.test(f) ? Number(f) : NaN;
  if (!(frets >= FRETS_MIN && frets <= FRETS_MAX)) {
    return { ok: false, message: FRETS_INVALID };
  }

  const shown = String(value);
  return {
    ok: true,
    params: { scaleMm, frets, label: `${shown}${unit === 'in' ? '"' : ' mm'} - ${frets} Frets` },
    fileName: `fret-template-${shown}${unit}-${frets}frets.stl`,
  };
}

/**
 * Rewrites the scale field when the unit toggle changes. Inches keep four
 * decimals so the round trip stays within about a micrometre.
 */
export function convertScaleText(scaleText: string, from: Unit, to: Unit): string {
  if (from === to) return scaleText;
  const value = parseNumber(scaleText);
  if (value === null) return scaleText;
  const converted = to === 'mm' ? value * MM_PER_INCH : value / MM_PER_INCH;
  return String(Number(converted.toFixed(to === 'mm' ? 2 : 4)));
}
