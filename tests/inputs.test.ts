import { describe, it, expect } from 'vitest';
import { parseInputs, convertScaleText } from '../src/inputs';

describe('parseInputs', () => {
  it('accepts inches', () => {
    expect(parseInputs('25.4', 'in', '24')).toEqual({
      ok: true,
      params: { scaleMm: 645.16, frets: 24, label: '25.4" - 24 Frets' },
      fileName: 'fret-template-25.4in-24frets.stl',
    });
  });
  it('accepts millimetres', () => {
    const r = parseInputs(' 648 ', 'mm', '22');
    expect(r).toMatchObject({
      ok: true,
      params: { scaleMm: 648, frets: 22, label: '648 mm - 22 Frets' },
      fileName: 'fret-template-648mm-22frets.stl',
    });
  });
  it('reads a decimal comma', () => {
    const r = parseInputs('25,5', 'in', '24');
    expect(r).toMatchObject({ ok: true, params: { label: '25.5" - 24 Frets' } });
    if (r.ok) expect(r.params.scaleMm).toBeCloseTo(647.7, 9);
  });
  it('accepts the range limits', () => {
    expect(parseInputs('300', 'mm', '12').ok).toBe(true);
    expect(parseInputs('1000', 'mm', '36').ok).toBe(true);
  });
  it.each(['', 'abc', '25.5.5', '1,000.5', '-25'])('rejects scale %j', (s) => {
    expect(parseInputs(s, 'in', '24').ok).toBe(false);
  });
  it('rejects out-of-range scale', () => {
    expect(parseInputs('299.9', 'mm', '24')).toEqual({
      ok: false,
      message: 'Scale length must be between 300 and 1000 mm (11.82 to 39.37 in)',
    });
    expect(parseInputs('40', 'in', '24').ok).toBe(false);
  });
  it.each(['', '11', '37', '24.5', 'x'])('rejects frets %j', (f) => {
    expect(parseInputs('25.5', 'in', f)).toEqual({
      ok: false,
      message: 'Fret count must be a whole number from 12 to 36',
    });
  });
});

describe('unit toggle round trip', () => {
  it.each(['300', '650', '1000'])('keeps %s mm valid and within 0.005 mm after switching to inches', (mm) => {
    const r = parseInputs(convertScaleText(mm, 'mm', 'in'), 'in', '24');
    expect(r.ok).toBe(true);
    if (r.ok) expect(Math.abs(r.params.scaleMm - Number(mm))).toBeLessThan(0.005);
  });
});

describe('convertScaleText', () => {
  it('converts both ways', () => {
    expect(convertScaleText('25.5', 'in', 'mm')).toBe('647.7');
    expect(convertScaleText('648', 'mm', 'in')).toBe('25.5118');
    expect(convertScaleText('650', 'mm', 'in')).toBe('25.5906');
    expect(convertScaleText('abc', 'in', 'mm')).toBe('abc');
    expect(convertScaleText('25.5', 'in', 'in')).toBe('25.5');
  });
});
