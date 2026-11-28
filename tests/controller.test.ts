import { describe, it, expect } from 'vitest';
import { createController } from '../src/controller';
import type { TemplateParams } from '../src/inputs';

const fake = (p: TemplateParams) => ({
  mesh: { positions: new Float32Array(9), indices: new Uint32Array(3) },
  lengthMm: p.scaleMm,
  volumeMm3: 1,
});

describe('createController', () => {
  it('is ready for valid input', () => {
    const s = createController(fake).update('25.4', 'in', '24');
    expect(s).toMatchObject({ status: 'ready', fileName: 'fret-template-25.4in-24frets.stl' });
  });
  it('keeps the last good result when input turns invalid', () => {
    const c = createController(fake);
    c.update('25.4', 'in', '24');
    const s = c.update('', 'in', '24');
    expect(s).toMatchObject({
      status: 'invalid',
      message: 'Enter a scale length, for example 25.5',
      last: { fileName: 'fret-template-25.4in-24frets.stl' },
    });
  });
  it('always reflects the latest input', () => {
    const c = createController(fake);
    c.update('25', 'in', '24');
    const s = c.update('27', 'in', '22');
    expect(s).toMatchObject({ status: 'ready', fileName: 'fret-template-27in-22frets.stl' });
    if (s.status === 'ready') expect(s.result.lengthMm).toBeCloseTo(685.8, 6);
  });
  it('reports a build failure without throwing', () => {
    const s = createController(() => {
      throw new Error('x');
    }).update('25.4', 'in', '24');
    expect(s).toEqual({
      status: 'invalid',
      message: 'Could not build this template. Try a different scale or fret count.',
    });
  });
});
