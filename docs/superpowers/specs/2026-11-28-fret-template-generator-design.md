# Fret Slotting Template Generator — Design

Date: 2026-11-28

## Intent

Stastyle publishes a free 3D-printable guitar fret slotting miter box on MakerWorld
(https://makerworld.com/en/models/3620916-guitar-fret-slotting-miter-box-fretboard-jig).
The miter box is fixed; the part that changes per guitar is the **template**, a flat bar
with one notch per fret that indexes the fretboard in the box. Today only 25.5" and 27"
templates exist and other scales are requested in the comments.

This site replaces "ask in the comments": a visitor types a scale length, picks a fret
count, sees a 3D preview, and downloads an STL of the template for that scale.

## Goals

- Enter a scale length in inches or millimetres and a fret count; get a correct,
  printable, watertight STL.
- Live 3D preview of exactly the geometry that will be downloaded.
- Output for 25.4" / 24 frets matches the owner's original Fusion model (see Reference
  geometry) in notch shape, notch positions, width, thickness and label size. It differs
  on purpose in overall length (the length rule below wins: 593.87, not 600), in the
  font, and in the added fret numbers.
- Static site, English, hosted on GitHub Pages, no server and no running cost.

## Non-goals

- Generating the miter box itself or any other part.
- Multi-scale (fanned fret) templates.
- Splitting the template into printable pieces. The site outputs one piece and tells the
  user to split it with the Cut tool in Bambu Studio.
- 3MF / STEP export, accounts, saved designs, analytics.

## Anti-goals

- A template whose notch positions are wrong by any visible amount. A wrong template
  ruins a fretboard. Positional error must stay below 0.01 mm against the formula.
- Refusing to generate because notches touch or overlap. Overlapping notches at the high
  frets are an accepted constraint of the design and must never block generation.

## Reference geometry (recovered from `Fret Jig 25.4.f3d`)

All dimensions in mm. X runs along the length, Y across the width, Z is thickness.

| Item | Value |
|---|---|
| Body | 600 × 80 × 5, plan-view corner fillets R5 |
| Notch edge | one long edge (Y min) |
| Notch shape | trapezoid through the full thickness: 10 wide at the edge, 45° walls, 3.9393 deep, flat bottom 2.1213 wide |
| Fret 0 notch | opening spans X = 50…60, centre at X = 55 |
| Notches | 25 (frets 0…24), centre of fret n at `55 + d(n)` |
| Scale label | `25.4"`, about 20 tall, recessed 1 into the top face, centred on the body in X and Y, reading along X with the notch edge at the bottom of the text |

Verified against the file: fret 1 centre at 91.21 (d = 36.21), fret 24 centre at 538.87
(d = 483.87), both equal to the formula for 645.16 mm.

## Geometry rules for the generator

- Fret distance from fret 0: `d(n) = S × (1 − 2^(−n/12))`, S = scale length in mm.
  Inches are converted with exactly 25.4.
- Notches for frets 0…N, where N is the chosen fret count. Notch shape is fixed and
  identical to the reference.
- **Length** (owner decision): 50 mm head before the fret 0 notch opening and 50 mm tail
  after the last notch opening. `length = 50 + 10 + d(N) + 50 = d(N) + 110`. Width 80 and
  thickness 5 are fixed. *(My reading: head and tail are measured from the notch
  openings, as the head is in the original. 25.4" / 24 frets gives 593.87, not the
  original 600.)*
- Notches that touch or overlap are simply merged into the outline. No error, no block.
- **Scale label**: recessed 1 mm, centred on the body, shows what the user typed in the
  unit they chose followed by the fret count (see Label text below). Digit height 20 mm measured on the glyphs,
  as in the reference (its digits span 20.0 mm in Y).
- **Fret numbers** (owner decision): recessed 1 mm, for frets 1, 3, 5, 7, 9, 12, 15, 17,
  19, 21, 24 that exist within the chosen fret count. Each is centred in X on its notch
  centre and sits 10 mm in from the notch edge (10 mm from the edge to the bottom of the
  digits). Same reading direction as the scale label. Digit height 6 mm. *(height is my
  call)*
- **Label text** (owner change, 2026-11-28): the label is the scale followed by the
  fret count, e.g. `25.4" - 24 Frets` or `648 mm - 24 Frets`. If it is wider than the
  body minus the 50 mm head and tail, it is scaled down to fit. *(shrink rule is my call)*
- **Hanging hole** (owner change, 2026-11-28): a 10 mm diameter through hole in the
  head, centre 30 mm from the head end and mid-width (Y = 40), so the template can be
  hung in a workshop. *(mid-width is my call)*
- If a fret number would collide with the scale label or with its neighbour, the fret
  number is still drawn; overlap of recesses is harmless. *(my call)*

## Inputs and limits

- Scale length: number field plus unit toggle (in / mm). Range 300–1000 mm
  (11.81"–39.37"). Out-of-range or non-numeric input shows an inline message and
  disables download; it does not crash the preview. *(range is my call, owner did not
  object)*
- Fret count: integer 12–36, default 24. *(range is my call)*
- Defaults on load: 25.5 in, 24 frets.
- Quick-pick buttons for common scales: 24.75", 25", 25.4", 25.5", 27", 30", 34".
  *(my call)*

## Output

- Binary STL, millimetres, one watertight manifold solid, lying flat with the text face
  up (Z up), ready to print without supports.
- File name: `fret-template-<scale><unit>-<N>frets.stl`, e.g.
  `fret-template-25.4in-24frets.stl`.

## Page

Single page, English.

```
+--------------------------------------------------------------+
| Fret Slotting Template Generator            MakerWorld | Site |
+----------------------+---------------------------------------+
| Scale length         |                                       |
| [ 25.5 ] (in | mm)   |                                       |
| 24.75 25 25.4 25.5.. |          3D preview (orbit, zoom)      |
|                      |                                       |
| Frets  [ 24 ]        |                                       |
|                      |                                       |
| Length: 595.8 mm     |                                       |
| [ Download STL ]     |                                       |
+----------------------+---------------------------------------+
| Longer than your print bed? Split it with the Cut tool in    |
| Bambu Studio. | How to use | links                           |
+--------------------------------------------------------------+
```

- Preview updates as inputs change. On narrow screens the controls stack above the
  preview.
- Shows the computed template length.
- Note recommending Bambu Studio's built-in Cut tool for splitting to fit the bed.
- Links to the MakerWorld model page and to https://zackytech.com.

## Approaches

1. **Geometry built in the browser in code (chosen).** The outline with notches is a 2D
   polygon; the body is a 4 mm slab of that outline plus a 1 mm top layer of the same
   outline with the text outlines removed. Solid operations use the `manifold-3d` WASM
   library, which guarantees a watertight result. Small download, instant, runs on
   GitHub Pages.
2. **OpenSCAD compiled to WASM.** Familiar to makers, but roughly 10 MB to download and
   seconds per regeneration. Rejected: slow preview for no benefit.
3. **Server-side CAD (CadQuery).** Exact B-rep and STEP export, but needs a server, so it
   cannot live on GitHub Pages. Rejected.

The owner approved approach 1.

## Technology (my calls, the owner handed over the how)

- Vite + TypeScript, no UI framework.
- `three` for the preview, `manifold-3d` for solids, `opentype.js` to turn text into
  outlines.
- Font: an open-licensed sans (e.g. Roboto Medium or similar), bundled with the site.
  The original uses a Fusion system font; the result will look similar, not identical.
- Geometry code is a pure module (inputs → mesh) separate from the UI, so it can be
  unit-tested.
- Deployed by a GitHub Actions workflow to GitHub Pages.

## Verification

- Unit tests: notch centres for 25.4" / 24 frets equal the reference values above within
  0.001 mm; length rule; fret-number list truncates with fret count; unit conversion.
- Generated mesh is manifold with positive volume for the corners of the input range
  (300 mm / 36 frets, 1000 mm / 12 frets) and for the default.
- Manual: open a generated STL in Bambu Studio, confirm no repair prompt and that the
  dimensions match.

## Left to the builder

- Visual styling of the page.
- Exact font choice and letter spacing.
- Preview camera, lighting and material.
- Repository name and GitHub Pages URL are set by the owner when the repo is created.
