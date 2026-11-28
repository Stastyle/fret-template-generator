# Fret Slotting Template Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static web page where a visitor enters a scale length and fret count, sees a 3D preview of the fret slotting template, and downloads it as an STL.

**Architecture:** A pure geometry module (inputs → 2D cross-sections → solid → triangle mesh) built on the `manifold-3d` WASM kernel, with text outlines from `opentype.js`. A thin UI layer validates inputs, calls the geometry module, shows the mesh with `three`, and serialises it to binary STL. No server.

**Tech Stack:** Vite, TypeScript, Vitest, `manifold-3d`, `opentype.js`, `three`, `@fontsource/roboto` (font file only), GitHub Actions → GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-11-28-fret-template-generator-design.md`

## Global Constraints

- All geometry in millimetres. Inches convert with exactly 25.4.
- Coordinate frame: X along the length `0…L`, Y across the width `0…80` with the **notch edge at Y = 0**, Z thickness `0…5`, text face at Z = 5.
- Fret distance: `d(n) = S × (1 − 2^(−n/12))`. Notch centre of fret n at `X = 55 + d(n)`.
- Length `L = d(N) + 110`. Width 80. Thickness 5. Corner fillets R5 in plan.
- Notch: trapezoid through full thickness, 10 wide at Y = 0, 45° walls, flat bottom `1.5·√2` wide at `Y = 5 − 0.75·√2` (3.93934).
- Text recess depth 1 mm. Scale label digits 20 mm tall, fret-number digits 6 mm tall.
- Marked frets: 1, 3, 5, 7, 9, 12, 15, 17, 19, 21, 24.
- Scale range 300–1000 mm inclusive. Fret count integer 12–36 inclusive. Defaults 25.5 in, 24 frets.
- Overlapping notches and overlapping text recesses never produce an error.
- Site language English. Links: `https://makerworld.com/en/models/3620916-guitar-fret-slotting-miter-box-fretboard-jig` and `https://zackytech.com`.
- Vite `base: './'` so the build works under any GitHub Pages path.
- Every `manifold-3d` object created must be `.delete()`d when no longer needed. Before using a `manifold-3d` or `opentype.js` call, check its signature in the installed package's `.d.ts`; do not rely on memory.

## Review Focus

1. Decimal comma (`25,5`) → treated as `25.5`, not rejected or read as 25. (Task 2)
2. Empty, non-numeric, negative, or fractional-fret input → inline message, download disabled, last good preview stays, nothing throws. (Tasks 2, 6)
3. Extreme corner 300 mm / 36 frets (heavy notch overlap, fret numbers colliding) → still one valid solid. (Task 5)
4. Fast typing → the preview and the downloaded file always correspond to the latest valid input, never a stale one. (Task 6)
5. WebGL unavailable → preview area shows a message, download still works. (Task 6)

---

## File Structure

| File | Responsibility |
|---|---|
| `src/geometry/frets.ts` | Fret maths, length rule, marked-fret list. No dependencies. |
| `src/inputs.ts` | Parse and validate raw form values, unit conversion, label and file-name strings. |
| `src/geometry/outline.ts` | 2D body outline with notches as a Manifold `CrossSection`. |
| `src/geometry/text.ts` | Text string → 2D polygons at a given digit height and position. |
| `src/geometry/template.ts` | Assemble the solid and return a triangle mesh. |
| `src/geometry/stl.ts` | Mesh → binary STL. |
| `src/kernel.ts` | Load `manifold-3d` and the font once in the browser. |
| `src/preview.ts` | three.js viewer. |
| `src/main.ts`, `index.html`, `src/style.css` | Page, wiring, styling. |
| `tests/*.test.ts` | Vitest, Node environment. |
| `.github/workflows/deploy.yml` | Build, test, publish to Pages. |

Shared types (defined in the task that first produces them):

```ts
export type Unit = 'in' | 'mm';
export interface TemplateParams { scaleMm: number; frets: number; label: string }
export interface Mesh { positions: Float32Array; indices: Uint32Array } // xyz triples, triangle index triples
export type Polygon = [number, number][];
```

---

### Task 1: Project scaffold and fret maths

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `src/geometry/frets.ts`
- Test: `tests/frets.test.ts`

**Interfaces:**
- Produces:
  - `fretDistance(scaleMm: number, n: number): number`
  - `notchCenterX(scaleMm: number, n: number): number` — `55 + fretDistance`
  - `templateLength(scaleMm: number, frets: number): number` — `fretDistance(scaleMm, frets) + 110`
  - `markedFrets(frets: number): number[]`
  - constants `HEAD = 50`, `TAIL = 50`, `NOTCH_WIDTH = 10`, `WIDTH = 80`, `THICKNESS = 5`

- [ ] **Step 1: Scaffold.** `git init`. Create a Vite vanilla-TS project by hand (no generator prompts): `package.json` with scripts `dev`, `build` (`tsc --noEmit && vite build`), `test` (`vitest run`); dependencies `three`, `manifold-3d`, `opentype.js`, `@fontsource/roboto`; devDependencies `vite`, `typescript`, `vitest`, `@types/three`, `@types/opentype.js`. `vite.config.ts` sets `base: './'` and `test.environment: 'node'`. `.gitignore`: `node_modules`, `dist`. Run `npm install`.

- [ ] **Step 2: Write the failing tests**

```ts
import { describe, it, expect } from 'vitest';
import { fretDistance, notchCenterX, templateLength, markedFrets } from '../src/geometry/frets';

const S = 25.4 * 25.4; // 645.16, the owner's reference model

describe('fret maths', () => {
  it('matches the reference model', () => {
    expect(fretDistance(S, 0)).toBe(0);
    expect(fretDistance(S, 1)).toBeCloseTo(36.21, 3);
    expect(fretDistance(S, 12)).toBeCloseTo(322.58, 6);
    expect(fretDistance(S, 24)).toBeCloseTo(483.87, 6);
    expect(notchCenterX(S, 0)).toBe(55);
    expect(notchCenterX(S, 24)).toBeCloseTo(538.87, 6);
  });
  it('applies the 50 mm head and tail rule', () => {
    expect(templateLength(S, 24)).toBeCloseTo(593.87, 6);
    expect(templateLength(647.7, 24)).toBeCloseTo(595.775, 6);
  });
  it('lists only marked frets that exist', () => {
    expect(markedFrets(24)).toEqual([1, 3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);
    expect(markedFrets(22)).toEqual([1, 3, 5, 7, 9, 12, 15, 17, 19, 21]);
    expect(markedFrets(12)).toEqual([1, 3, 5, 7, 9, 12]);
    expect(markedFrets(36)).toEqual([1, 3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);
  });
});
```

- [ ] **Step 3: Run** `npm test` — expected: FAIL, module not found.
- [ ] **Step 4: Implement `src/geometry/frets.ts`** with the signatures and constants above.
- [ ] **Step 5: Run** `npm test` — expected: PASS.
- [ ] **Step 6: Commit** — `git add -A && git commit -m "feat: scaffold project and fret maths"`

---

### Task 2: Input parsing and validation

**Files:**
- Create: `src/inputs.ts`
- Test: `tests/inputs.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `type Unit = 'in' | 'mm'`, `interface TemplateParams { scaleMm: number; frets: number; label: string }`
  - `type ParseResult = { ok: true; params: TemplateParams; fileName: string } | { ok: false; message: string }`
  - `parseInputs(scaleText: string, unit: Unit, fretsText: string): ParseResult`
  - `convertScaleText(scaleText: string, from: Unit, to: Unit): string` — for the unit toggle; returns the input unchanged if it is not a number; rounds to 3 decimals for inches and 2 for mm, trailing zeros removed.
  - constants `SCALE_MIN_MM = 300`, `SCALE_MAX_MM = 1000`, `FRETS_MIN = 12`, `FRETS_MAX = 36`

Rules: trim whitespace; a single `,` is read as a decimal point; anything else non-numeric is invalid. Label is the normalised number followed by `"` for inches or ` mm` for millimetres. File name is `fret-template-<number><in|mm>-<N>frets.stl`.

Exact messages:
- scale not a number: `Enter a scale length, for example 25.5`
- scale out of range: `Scale length must be between 300 and 1000 mm (11.81 to 39.37 in)`
- frets not an integer in range: `Fret count must be a whole number from 12 to 36`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, it, expect } from 'vitest';
import { parseInputs, convertScaleText } from '../src/inputs';

describe('parseInputs', () => {
  it('accepts inches', () => {
    expect(parseInputs('25.4', 'in', '24')).toEqual({
      ok: true,
      params: { scaleMm: 645.16, frets: 24, label: '25.4"' },
      fileName: 'fret-template-25.4in-24frets.stl',
    });
  });
  it('accepts millimetres', () => {
    const r = parseInputs(' 648 ', 'mm', '22');
    expect(r).toMatchObject({ ok: true, params: { scaleMm: 648, frets: 22, label: '648 mm' }, fileName: 'fret-template-648mm-22frets.stl' });
  });
  it('reads a decimal comma', () => {
    const r = parseInputs('25,5', 'in', '24');
    expect(r).toMatchObject({ ok: true, params: { label: '25.5"' } });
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
    expect(parseInputs('299.9', 'mm', '24')).toEqual({ ok: false, message: 'Scale length must be between 300 and 1000 mm (11.81 to 39.37 in)' });
    expect(parseInputs('40', 'in', '24').ok).toBe(false);
  });
  it.each(['', '11', '37', '24.5', 'x'])('rejects frets %j', (f) => {
    expect(parseInputs('25.5', 'in', f)).toEqual({ ok: false, message: 'Fret count must be a whole number from 12 to 36' });
  });
});

describe('convertScaleText', () => {
  it('converts both ways', () => {
    expect(convertScaleText('25.5', 'in', 'mm')).toBe('647.7');
    expect(convertScaleText('648', 'mm', 'in')).toBe('25.512');
    expect(convertScaleText('abc', 'in', 'mm')).toBe('abc');
    expect(convertScaleText('25.5', 'in', 'in')).toBe('25.5');
  });
});
```

- [ ] **Step 2: Run** `npm test` — expected: FAIL.
- [ ] **Step 3: Implement `src/inputs.ts`.**
- [ ] **Step 4: Run** `npm test` — expected: PASS.
- [ ] **Step 5: Commit** — `git commit -am "feat: input parsing and validation"` (after `git add`).

---

### Task 3: Body outline with notches

**Files:**
- Create: `src/geometry/outline.ts`
- Test: `tests/outline.test.ts`

**Interfaces:**
- Consumes: `notchCenterX`, `templateLength`, `WIDTH` from Task 1.
- Produces: `buildOutline(wasm: ManifoldToplevel, scaleMm: number, frets: number): CrossSection` — caller owns and deletes the result. `ManifoldToplevel` and `CrossSection` are the types exported by `manifold-3d`.

Approach: body = convex hull of four R5 circles (at least 64 segments each) centred at `(5,5)`, `(L−5,5)`, `(5,75)`, `(L−5,75)`. Notches = union of one trapezoid per fret `0…frets` with vertices `(c−5, −1)`, `(c+5, −1)`, `(c+5, 0)`, `(c+h, D)`, `(c−h, D)`, `(c−5, 0)` where `h = 0.75·√2`, `D = 5 − h`; the extension to `Y = −1` avoids a coincident edge. Result = body minus notches. Overlapping trapezoids merge through the union.

- [ ] **Step 1: Write the failing tests.** Load the kernel in `beforeAll` with `const wasm = await Module(); wasm.setup();`.

```ts
const S = 645.16;
it('has the right bounds', () => {
  const o = buildOutline(wasm, S, 24); const b = o.bounds();
  expect(b.min[0]).toBeCloseTo(0, 6); expect(b.min[1]).toBeCloseTo(0, 6);
  expect(b.max[0]).toBeCloseTo(593.87, 4); expect(b.max[1]).toBeCloseTo(80, 6);
  o.delete();
});
it('removes exactly 13 notches for 12 frets', () => {
  const L = 322.58 + 110;
  const notch = ((10 + 1.5 * Math.SQRT2) / 2) * (5 - 0.75 * Math.SQRT2);
  const expected = L * 80 - (4 - Math.PI) * 25 - 13 * notch;
  const o = buildOutline(wasm, S, 12);
  expect(o.area()).toBeCloseTo(expected, 0);
  expect(o.numContour()).toBe(1);
  o.delete();
});
it('merges overlapping notches into one contour', () => {
  const o = buildOutline(wasm, 300, 36);
  expect(o.numContour()).toBe(1); expect(o.isEmpty()).toBe(false);
  o.delete();
});
```

- [ ] **Step 2: Run** `npm test` — expected: FAIL.
- [ ] **Step 3: Implement `buildOutline`**, deleting every intermediate `CrossSection`.
- [ ] **Step 4: Run** `npm test` — expected: PASS.
- [ ] **Step 5: Commit** — `feat: body outline with notches`.

---

### Task 4: Text outlines

**Files:**
- Create: `src/geometry/text.ts`
- Test: `tests/text.test.ts`

**Interfaces:**
- Produces:
  - `type Polygon = [number, number][]`
  - `type Anchor = { centerX: number } & ({ centerY: number } | { bottomY: number })`
  - `textPolygons(font: opentype.Font, text: string, digitHeightMm: number, anchor: Anchor): Polygon[]`

Approach: font size is chosen so the glyph `0` is exactly `digitHeightMm` tall (`size = digitHeightMm × unitsPerEm / (yMax − yMin of glyph "0")`). Get the path with `font.getPath(text, 0, 0, size)`, split into contours at each `M`/`Z`, flatten every quadratic and cubic segment into 8 straight pieces, negate Y (opentype paths are Y-down). Then translate so the bounding box of all contours is centred on `centerX`, and either centred on `centerY` or has its minimum at `bottomY`. Contours are returned as-is; the caller fills them with the even-odd rule, which makes the holes in `0`, `4`, `9` correct regardless of winding.

Tests load the font from `node_modules/@fontsource/roboto/files/roboto-latin-500-normal.woff` with `opentype.parse(buffer.buffer.slice(...))`. If that exact file name is absent in the installed version, pick the latin, weight 500, normal `.woff` that is present and use the same file in Task 6.

- [ ] **Step 1: Write the failing tests**

```ts
const bbox = (ps: Polygon[]) => { /* min/max over all points */ };
it('makes digits the requested height, centred', () => {
  const b = bbox(textPolygons(font, '0', 20, { centerX: 100, centerY: 40 }));
  expect(b.maxY - b.minY).toBeCloseTo(20, 1);
  expect((b.minX + b.maxX) / 2).toBeCloseTo(100, 6);
  expect((b.minY + b.maxY) / 2).toBeCloseTo(40, 6);
});
it('anchors by bottom edge', () => {
  const b = bbox(textPolygons(font, '12', 6, { centerX: 377.58, bottomY: 10 }));
  expect(b.minY).toBeCloseTo(10, 6);
  expect(b.maxY - b.minY).toBeCloseTo(6, 1);
  expect((b.minX + b.maxX) / 2).toBeCloseTo(377.58, 6);
});
it('keeps inner contours', () => {
  expect(textPolygons(font, '0', 20, { centerX: 0, centerY: 0 }).length).toBe(2);
  expect(textPolygons(font, '25.4"', 20, { centerX: 0, centerY: 0 }).length).toBeGreaterThanOrEqual(6);
});
it('is upright', () => { // the flat top of a "7" is above its foot
  const ps = textPolygons(font, '7', 20, { centerX: 0, centerY: 0 });
  const pts = ps.flat(); const top = pts.filter(p => p[1] > 5), bottom = pts.filter(p => p[1] < -5);
  const w = (a: [number, number][]) => Math.max(...a.map(p => p[0])) - Math.min(...a.map(p => p[0]));
  expect(w(top)).toBeGreaterThan(w(bottom));
});
```

- [ ] **Step 2: Run** `npm test` — expected: FAIL.
- [ ] **Step 3: Implement `textPolygons`.**
- [ ] **Step 4: Run** `npm test` — expected: PASS.
- [ ] **Step 5: Commit** — `feat: text outlines`.

---

### Task 5: Template solid and STL export

**Files:**
- Create: `src/geometry/template.ts`, `src/geometry/stl.ts`
- Test: `tests/template.test.ts`, `tests/stl.test.ts`

**Interfaces:**
- Consumes: `buildOutline` (Task 3), `textPolygons` (Task 4), `markedFrets`, `notchCenterX`, `templateLength`, `WIDTH`, `THICKNESS` (Task 1), `TemplateParams` (Task 2).
- Produces:
  - `interface Mesh { positions: Float32Array; indices: Uint32Array }`
  - `interface TemplateResult { mesh: Mesh; lengthMm: number; volumeMm3: number }`
  - `buildTemplate(wasm: ManifoldToplevel, font: opentype.Font, params: TemplateParams): TemplateResult`
  - `meshToBinaryStl(mesh: Mesh): ArrayBuffer`

Approach for `buildTemplate`: body = `buildOutline(...).extrude(5)`. Text polygons = scale label `params.label` at 20 mm with `{ centerX: L/2, centerY: 40 }`, plus for each marked fret its number at 6 mm with `{ centerX: notchCenterX(scaleMm, n), bottomY: 10 }`. Build one `CrossSection` from all text polygons with the `'EvenOdd'` fill rule, extrude it 2 mm, translate to Z = 4 (it pokes 1 mm above the top face so no faces are coplanar), subtract from the body. Read the mesh with `getMesh()`: copy the first three properties of each vertex into `positions`, `triVerts` into `indices`. Throw `Error('Geometry failed: <status>')` if the result's status is not `'NoError'` or it is empty. Delete all kernel objects in a `finally`.

`meshToBinaryStl`: standard binary STL, 80-byte header (ASCII `Fret slotting template` padded with zeros), little-endian `uint32` triangle count, then per triangle a computed unit normal, three vertices, and a zero attribute word.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/template.test.ts — wasm and font loaded in beforeAll as in Tasks 3 and 4
const ref = { scaleMm: 645.16, frets: 24, label: '25.4"' };
it('builds the reference template', () => {
  const r = buildTemplate(wasm, font, ref);
  expect(r.lengthMm).toBeCloseTo(593.87, 6);
  expect(r.volumeMm3).toBeGreaterThan(593.87 * 80 * 5 * 0.95);
  expect(r.volumeMm3).toBeLessThan(593.87 * 80 * 5);
  expect(r.mesh.indices.length % 3).toBe(0);
  let minZ = Infinity, maxZ = -Infinity, maxX = -Infinity;
  for (let i = 0; i < r.mesh.positions.length; i += 3) {
    maxX = Math.max(maxX, r.mesh.positions[i]);
    minZ = Math.min(minZ, r.mesh.positions[i + 2]); maxZ = Math.max(maxZ, r.mesh.positions[i + 2]);
  }
  expect(minZ).toBeCloseTo(0, 5); expect(maxZ).toBeCloseTo(5, 5); expect(maxX).toBeCloseTo(593.87, 3);
});
it('recesses text exactly 1 mm', () => {
  const r = buildTemplate(wasm, font, ref);
  const zs = new Set<number>();
  for (let i = 2; i < r.mesh.positions.length; i += 3) zs.add(Math.round(r.mesh.positions[i] * 1000) / 1000);
  expect([...zs].sort((a, b) => a - b)).toEqual([0, 4, 5]);
});
it('removes more material when there are more fret numbers', () => {
  const a = buildTemplate(wasm, font, { scaleMm: 645.16, frets: 12, label: '25.4"' });
  const noNumbers = (322.58 + 110) * 80 * 5; // upper bound only
  expect(a.volumeMm3).toBeLessThan(noNumbers);
});
it.each([[300, 36], [1000, 12], [300, 12], [1000, 36], [647.7, 24]])('is a valid solid for %d mm / %d frets', (scaleMm, frets) => {
  const r = buildTemplate(wasm, font, { scaleMm, frets, label: `${scaleMm} mm` });
  expect(r.volumeMm3).toBeGreaterThan(0);
  expect(r.mesh.indices.length).toBeGreaterThan(0);
});
it('is watertight', () => { // every undirected edge is shared by exactly two triangles
  const { indices } = buildTemplate(wasm, font, ref).mesh; const count = new Map<string, number>();
  for (let i = 0; i < indices.length; i += 3) for (let k = 0; k < 3; k++) {
    const a = indices[i + k], b = indices[i + (k + 1) % 3]; const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    count.set(key, (count.get(key) ?? 0) + 1);
  }
  expect([...count.values()].every(v => v === 2)).toBe(true);
});

// tests/stl.test.ts
it('writes a binary STL', () => {
  const mesh = { positions: new Float32Array([0,0,0, 1,0,0, 0,1,0, 0,0,1]), indices: new Uint32Array([0,2,1, 0,1,3, 1,2,3, 0,3,2]) };
  const buf = meshToBinaryStl(mesh); const dv = new DataView(buf);
  expect(buf.byteLength).toBe(84 + 50 * 4);
  expect(dv.getUint32(80, true)).toBe(4);
  expect([dv.getFloat32(84, true), dv.getFloat32(88, true), dv.getFloat32(92, true)]).toEqual([0, 0, -1]); // normal of first triangle
  expect(dv.getFloat32(84 + 12 + 12, true)).toBe(0); // second vertex of first triangle is index 2 → x = 0
});
```

- [ ] **Step 2: Run** `npm test` — expected: FAIL.
- [ ] **Step 3: Implement `stl.ts` and `template.ts`.**
- [ ] **Step 4: Run** `npm test` — expected: PASS.
- [ ] **Step 5: Commit** — `feat: template solid and STL export`.

---

### Task 6: Page, preview and download

**Files:**
- Create: `index.html`, `src/main.ts`, `src/kernel.ts`, `src/preview.ts`, `src/style.css`
- Test: `tests/controller.test.ts`; create `src/controller.ts`

**Interfaces:**
- Consumes: `parseInputs`, `convertScaleText`, `Unit` (Task 2); `buildTemplate`, `meshToBinaryStl`, `Mesh`, `TemplateResult` (Task 5).
- Produces:
  - `src/kernel.ts`: `loadKernel(): Promise<{ wasm: ManifoldToplevel; font: opentype.Font }>` — imports the wasm with `manifold-3d/manifold.wasm?url` and passes it through `locateFile`; fetches the Roboto 500 `.woff` imported with `?url`.
  - `src/preview.ts`: `createPreview(container: HTMLElement): { show(mesh: Mesh, lengthMm: number): void } | null` — returns `null` if a WebGL context cannot be created.
  - `src/controller.ts`: the testable logic, no DOM and no WASM imports:

```ts
export type ViewState =
  | { status: 'ready'; result: TemplateResult; fileName: string }
  | { status: 'invalid'; message: string; last?: { result: TemplateResult; fileName: string } };
export function createController(build: (p: TemplateParams) => TemplateResult): {
  update(scaleText: string, unit: Unit, fretsText: string): ViewState;
};
```

`update` returns `invalid` with the validation message for bad input, keeping the last good result in `last`; if `build` throws it returns `invalid` with message `Could not build this template. Try a different scale or fret count.`; otherwise `ready`.

Page behaviour:
- Layout per the spec sketch: header with title `Fret Slotting Template Generator` and the two links; left panel with scale field, `in | mm` toggle, quick-pick buttons `24.75" 25" 25.4" 25.5" 27" 30" 34"`, fret count field, computed length line (`Length: 595.8 mm`, one decimal), `Download STL` button, inline message area; preview on the right; below 720 px wide the panel stacks above the preview.
- Footer note, exact copy: `Longer than your print bed? Print it in pieces: open the STL in Bambu Studio and split it with the built-in Cut tool.`
- Second note, exact copy: `Touching notches at the highest frets are normal and do not affect accuracy.`
- Inputs call `controller.update` synchronously on every `input` event (a build is a few milliseconds; no debounce, so preview and download can never be stale). Toggling the unit rewrites the scale field with `convertScaleText`. A quick-pick sets the unit to inches and the field to that value.
- `ready`: show the mesh, update the length line, enable download. `invalid`: show the message, disable download, leave the last preview on screen.
- Download creates a `Blob` from `meshToBinaryStl(result.mesh)` and saves it under `fileName`.
- While the kernel loads, the button is disabled and the preview area reads `Loading…`. If `createPreview` returns `null`, the preview area reads `3D preview is not available in this browser. You can still download the STL.`
- Preview: Z-up, orbit controls, flat shading (non-indexed geometry with computed normals), neutral light-grey material with visible recesses, camera framed on the part from above-front at first show; later updates keep the user's camera unless the length changed by more than 20%.
- Styling: clean, light and dark via `prefers-color-scheme`, no external assets.

- [ ] **Step 1: Write the failing controller tests**

```ts
const fake = (p: TemplateParams) => ({ mesh: { positions: new Float32Array(9), indices: new Uint32Array(3) }, lengthMm: p.scaleMm, volumeMm3: 1 });
it('is ready for valid input', () => {
  const s = createController(fake).update('25.4', 'in', '24');
  expect(s).toMatchObject({ status: 'ready', fileName: 'fret-template-25.4in-24frets.stl' });
});
it('keeps the last good result when input turns invalid', () => {
  const c = createController(fake); c.update('25.4', 'in', '24');
  const s = c.update('', 'in', '24');
  expect(s).toMatchObject({ status: 'invalid', message: 'Enter a scale length, for example 25.5', last: { fileName: 'fret-template-25.4in-24frets.stl' } });
});
it('always reflects the latest input', () => {
  const c = createController(fake); c.update('25', 'in', '24');
  const s = c.update('27', 'in', '22');
  expect(s).toMatchObject({ status: 'ready', fileName: 'fret-template-27in-22frets.stl' });
});
it('reports a build failure without throwing', () => {
  const s = createController(() => { throw new Error('x'); }).update('25.4', 'in', '24');
  expect(s).toEqual({ status: 'invalid', message: 'Could not build this template. Try a different scale or fret count.' });
});
```

- [ ] **Step 2: Run** `npm test` — expected: FAIL.
- [ ] **Step 3: Implement `controller.ts`**, then run `npm test` — expected: PASS.
- [ ] **Step 4: Implement `kernel.ts`, `preview.ts`, `index.html`, `style.css`, `main.ts`.**
- [ ] **Step 5: Verify in the browser.** `npm run build` succeeds with no type errors. Start `npm run dev` and check: default 25.5 in / 24 frets shows a template and `Length: 595.8 mm`; typing `25,4` works; clearing the field shows the message and disables download while the preview stays; toggling to mm rewrites `25.5` to `647.7`; quick-pick `27"` updates the preview; 300 mm / 36 frets renders; download saves a file whose size is `84 + 50 × triangles` bytes; layout stacks at 400 px width; no console errors.
- [ ] **Step 6: Commit** — `feat: generator page with preview and download`.

---

### Task 7: Deployment and README

**Files:**
- Create: `.github/workflows/deploy.yml`, `README.md`

- [ ] **Step 1: Write the workflow.** Trigger on push to `main` and `workflow_dispatch`. Job `build`: checkout, setup Node 22 with npm cache, `npm ci`, `npm test`, `npm run build`, `actions/upload-pages-artifact` with `path: dist`. Job `deploy`: needs `build`, permissions `pages: write` and `id-token: write`, environment `github-pages`, `actions/deploy-pages`. Check each action's current major version in its repository before pinning it.
- [ ] **Step 2: Write `README.md`.** What the site does, link to the MakerWorld model and zackytech.com, how to run (`npm install`, `npm run dev`, `npm test`), the geometry rules in one short table, and the one-time setup: create the GitHub repository, push `main`, set Settings → Pages → Source to "GitHub Actions". Font credit: Roboto, Apache License 2.0.
- [ ] **Step 3: Verify** `npm test` and `npm run build` pass, and `dist/index.html` references assets with relative paths (`./assets/…`).
- [ ] **Step 4: Commit** — `chore: GitHub Pages deployment and README`.

Creating the GitHub repository and the first push are done with the owner, not by this plan: they publish the site.

---

## Manual acceptance (owner)

Download the 25.4" / 24 fret STL, open it in Bambu Studio: no repair prompt, size 593.87 × 80 × 5 mm, text readable with the notch edge toward you, and the Cut tool splits it cleanly.
