# Fret Slotting Template Generator

A static web page that generates a 3D-printable fret slotting template for any guitar
scale length. Enter a scale length and a fret count, check the 3D preview, download the STL.

**[Open the generator](https://stastyle.github.io/fret-template-generator/)**

The template is the indexing part of the
[Guitar Fret Slotting Miter Box](https://makerworld.com/en/models/3620916-guitar-fret-slotting-miter-box-fretboard-jig)
by Stastyle. More at [zackytech.com](https://zackytech.com).

Everything runs in the browser. There is no server.

## Geometry

| Item | Value |
|---|---|
| Fret position | `d(n) = scale × (1 − 2^(−n/12))`, measured from fret 0 |
| Length | 50 mm head + notches + 50 mm tail (`d(last fret) + 110 mm`) |
| Width × thickness | 80 × 5 mm, R5 corners |
| Notch | 10 mm wide at the edge, 45° walls, 3.94 mm deep, one per fret including fret 0 |
| Label | scale and fret count, e.g. `25.4" - 24 Frets`; 20 mm digits, recessed 1 mm, centred; shrinks on short templates to stay 50 mm clear of both ends |
| Hanging hole | 10 mm through hole, centred 30 mm from the head end, mid-width |
| Fret numbers | 6 mm digits, recessed 1 mm, 10 mm from the notch edge, at frets 1, 3, 5, 7, 9, 12, 15, 17, 19, 21, 24 |
| Limits | scale 300–1000 mm, 12–36 frets |

The template is generated in one piece. If it is longer than your print bed, split it
with the Cut tool in Bambu Studio.

## Develop

```
npm install
npm run dev     # local server
npm test        # unit tests
npm run build   # production build in dist/
```

The geometry code is in `src/geometry/` and has no dependency on the page:
`frets.ts` (maths), `outline.ts` (notched outline), `text.ts` (engraved text),
`template.ts` (the solid), `stl.ts` (export).

## Deploy

The workflow in `.github/workflows/deploy.yml` tests, builds and publishes to GitHub
Pages on every push to `main`.

A fork needs one setting before its first deploy: in the repository, open
Settings → Pages and set Source to "GitHub Actions".

## Credits

Engraved text uses [Roboto](https://fonts.google.com/specimen/Roboto), Apache License 2.0.
Solid modelling by [Manifold](https://github.com/elalish/manifold).
