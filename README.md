# Digital Image Processing Labs — a live MATLAB archive

An interactive showcase for six MATLAB digital-image-processing labs. The original scripts and
their images still live in this repository; the website re-implements the operators in plain
JavaScript so you can threshold, erode, thin, vote in Hough space and match shapes directly in the
browser — no MATLAB, no install.

**Live site:** <https://umutalperencengiz.github.io/Digital-Image-Processing-Labs/>

![The DIP Labs bench](docs/assets/img/og-cover.png)

## The six labs

| Module | Folder | What it demonstrates | In the browser |
| --- | --- | --- | --- |
| 01 — Colour and channels | `colourChannels` | Matrix indexing, `rgb2gray`, RGB / HSV / Lab / YCbCr splits of Lena and the colour wheel. | Split Lena into planes, read the hue channel, drop to luminance. |
| 02 — Morphology I | `MorphologicalOperations` | Erosion, hit-or-miss, opening by reconstruction, thinning, skeletonisation. | Erode a shape, delete one diagonal, thin a fingerprint, skeletonise a bone. |
| 03 — Morphology II | `MorphologicalOperations2` | Grey-level erosion and dilation, morphological gradient, top-hat, median vs average. | Outline the Ferrari, lift the calculator keys, compare filters on the noisy harbour. |
| 04 — Hough transform | `HoughTransform` | Canny edges, `(ρ, θ)` accumulator, peak picking, line drawing. | Vote on synthetic squares, find the rooflines, trace the perspective grid. |
| 05 — Object matching | `objectMatching` | Circularity `Rc = 2√(πA) / L` and nearest-model classification. | Measure three models, classify eighteen query silhouettes live. |
| 06 — Binarization | `Binarization` | Manual, Otsu, Kittler, Yen, adaptive and band thresholding. | Re-run the Lab 8 plates and compare global against local cuts. |

## What the site contains

- **Bench** — 26 operators over 23 source frames. Every result is computed from scratch in
  JavaScript on a copy of the original image; the histogram, thresholds and timings are real. A
  generated MATLAB snippet mirrors the current controls and can be copied with one click.
- **Modules** — the six lab folders, their tasks, a MATLAB excerpt, a report figure and presets that
  load the matching image and operator.
- **Shapes** — the object-matching classifier running on the archive's own three models and eighteen
  query GIFs, with the measured circularity and nearest model for each.
- **Plates** — report figures from the original upload, MATLAB session screenshots and plates
  recomputed for this page, all openable in a lightbox.
- **Reference** — fourteen formulas with the MATLAB call that implements each one.
- **Files** — the nine `.m` scripts, a downloadable image set, the Lab 8 report and the clone
  command.

## Repository layout

```
Binarization/              # Lab 8 scripts and the report
colourChannels/            # Lab 1 script
HoughTransform/            # Lab 4 script
MorphologicalOperations/   # Lab 2 script
MorphologicalOperations2/  # Lab 3 script
objectMatching/            # Lab 5 scripts, models and query GIFs
docs/                      # static showcase site (GitHub Pages)
  index.html
  assets/css/style.css
  assets/js/engine.js      # pure-JavaScript image-processing engine
  assets/js/labs.js        # operators, modules, reference and gallery copy
  assets/js/app.js         # bench UI, classifier, lightbox, navigation
  assets/data/images.js    # generated image manifest
  assets/img/              # studio frames, plates, OG cover and favicon
  assets/files/            # downloadable scripts, zips and the PDF
tools/
  build_assets.py          # regenerates images, plates, downloads and the manifest
  make_og.py               # regenerates the 1200×630 social cover
  source-images/           # restored lena.jpg and Colours.jpg originals
```

## Preview locally

The site is plain HTML, CSS and JavaScript — no build step and no backend:

```bash
cd docs
python -m http.server 8000
```

Then open <http://127.0.0.1:8000/>.

## Regenerate the assets

The committed assets are ready to serve. To rebuild them from the lab folders (requires Python 3
and Pillow):

```bash
python tools/build_assets.py
python tools/make_og.py
```

`build_assets.py` writes the downscaled studio frames, the three classifier models, the eighteen
query PNGs, the report plates, `assets/data/images.js`, and the download bundles.

## Notes on the source material

- The repository arrived as a MATLAB upload. `lena.jpg`, `lena.bmp` and `Colours.jpg` were referenced
  by `calourChannels.m` but missing from the upload; `lena.jpg` and `Colours.jpg` are restored from
  the course image folder. `lena.bmp` is the same portrait and was not needed for the site.
- `coins.png` is still missing. Its Lab 8 report output survives in the plates, so `coins_grad.png` is
  the live stand-in.
- `clusterKittler.m` legitimately returns threshold 255 (an all-black mask) on the `coins_grad`
  histogram. The Lab 8 report records the same failure; the bench surfaces it as a teaching note
  rather than hiding it.
- The report uses a manual coin cut of 97/255, while `binarization.m` uses 80/255. Both are kept as
  they appear in the archive.
- The browser engine is a faithful port of the lab operators, not a MATLAB runtime. Results can
  differ by a rounding step from the original `imread`/`graythresh` pipelines.

## Built with

Plain HTML, CSS and JavaScript. The visual system uses Instrument Serif, Inter Tight and JetBrains
Mono from Google Fonts; everything else is local. No frameworks, no trackers, no uploads — the
bench reads only the images shipped with the site.

## GitHub Pages

The site is published from `main` / `docs`. Pushing to `main` is enough; GitHub Pages serves the
`docs/` folder directly, with `.nojekyll` keeping the asset paths untouched.
