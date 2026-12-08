# -*- coding: utf-8 -*-
"""Build the curated image set, download bundle and galleries for the DIP site.

The repository keeps the original lab assets in topic folders.  This script
normalises them into web-sized PNG/JPEG files, captures a manifest for the
browser and packs the MATLAB sources for download.  Pillow is the only
third-party requirement.
"""
from __future__ import annotations

import json
import os
import shutil
import zipfile

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "docs")
STUDIO = os.path.join(DOCS, "assets", "img", "studio")
PLATES = os.path.join(DOCS, "assets", "img", "plates")
FILES = os.path.join(DOCS, "assets", "files")
MANIFEST = os.path.join(DOCS, "assets", "data", "images.js")

# --------------------------------------------------------------- studio set
# id, source, label, group, max side, mode, note
SPEC = [
    ("lena", "tools/source-images/lena.jpg", "Lena", "colour", 460, "colour",
     "The classic test frame. Split it into channels, then drop to grey."),
    ("colours", "tools/source-images/Colours.jpg", "Colour wheel", "colour", 460, "colour",
     "Saturated primaries and a hue ramp: ideal for RGB and HSV channel views."),
    ("coins", "Binarization/coins_grad.png", "Coins, gradient light", "binary", 460, "grey",
     "The light falls off to the right, so one global threshold cannot win."),
    ("objects", "Binarization/objects.bmp", "Small objects", "binary", 380, "grey",
     "Dark blobs on a darker field. Push the threshold or try Yen."),
    ("uniform", "Binarization/shape1.png", "Shape I — flat", "binary", 400, "grey",
     "One flat shape on a flat field: every global method should agree."),
    ("gradient", "Binarization/shape2.png", "Shape II — ramp", "binary", 400, "grey",
     "A lighting ramp crosses the object. Watch global thresholds fail."),
    ("noise", "Binarization/shape3.png", "Shape III — noise", "binary", 400, "grey",
     "Heavy noise. Compare global thresholding with local means."),
    ("dark", "Binarization/shape4.png", "Shape IV — low key", "binary", 400, "grey",
     "A dim frame with a narrow histogram — thresholds have little room."),
    ("bart", "Binarization/bart.bmp", "Bart", "binary", 380, "grey",
     "The lab uses a band-pass rule: keep 94 ≤ value ≤ 150."),
    ("handwriting", "Binarization/textHandwriting.png", "Handwriting", "binary", 500, "grey",
     "Uneven ink density makes this a good adaptive-thresholding subject."),
    ("doc", "MorphologicalOperations/text.bmp", "Document", "morphology", 560, "grey",
     "Long vertical strokes: a 51×1 element keeps only the stems."),
    ("fingerprint", "MorphologicalOperations/fingerprint.bmp", "Fingerprint", "morphology", 360, "binary",
     "Ridges thicken and merge. Thin them one pass at a time."),
    ("bone", "MorphologicalOperations/bone.bmp", "Bone", "morphology", 360, "binary",
     "A smooth silhouette. Skeletonising reduces it to a one-pixel spine."),
    ("ertka", "MorphologicalOperations/ertka.bmp", "Ertka", "morphology", 420, "colour",
     "Round forms with fine detail: repeated 3×3 erosion eats them quickly."),
    ("face", "MorphologicalOperations/face.bmp", "Face", "morphology", 280, "binary",
     "A line drawing. Directional erosion removes one diagonal at a time."),
    ("hom", "MorphologicalOperations/hom.bmp", "Isolated pixels", "morphology", 260, "binary",
     "A plus-shaped hit-or-miss finds the lone pixels in this tiny grid."),
    ("boats", "MorphologicalOperations2/boatsBW.bmp", "Harbour", "filtering", 500, "grey",
     "Clean reference frame for the filtering comparisons."),
    ("boatsnoise", "MorphologicalOperations2/boatsBWNoise.bmp", "Harbour + noise", "filtering", 500, "grey",
     "Salt-and-pepper noise: a 5×5 median keeps edges that averaging blurs."),
    ("ferrari", "MorphologicalOperations2/ferrari.bmp", "Ferrari", "filtering", 500, "colour",
     "Gradient, opening, closing, top-hat and bottom-hat on a photo."),
    ("calculator", "MorphologicalOperations2/calculator.bmp", "Calculator", "filtering", 500, "colour",
     "Long horizontal runs: a 1×71 opening isolates the keys."),
    ("squares", "HoughTransform/squares.png", "Squares", "geometry", 340, "grey",
     "Synthetic squares. Eight Hough peaks should describe the edges."),
    ("house", "HoughTransform/house.png", "House", "geometry", 500, "grey",
     "A real edge map; Hough peaks pick out the rooflines and walls."),
    ("realsquares", "HoughTransform/real_squares.png", "Real squares", "geometry", 500, "grey",
     "Perspective and blur: close, edge, dilate, then vote in Hough space."),
]

GROUPS = [
    ("colour", "Colour & tone", "Channels, spaces, luminance"),
    ("binary", "Thresholding", "Global, adaptive and band-pass cuts"),
    ("morphology", "Morphology", "Erosion, thinning, reconstruction"),
    ("filtering", "Filtering", "Noise, gradients and top-hats"),
    ("geometry", "Geometry", "Edges, Hough space and lines"),
]

MODELS = [
    ("apple", "objectMatching/Models/apple.gif", "Apple", "Round, compact outline."),
    ("bell", "objectMatching/Models/bell.gif", "Bell", "Tall body with a flared lip."),
    ("hammer", "objectMatching/Models/hammer.gif", "Hammer", "Elongated head and handle."),
]


def ensure_dirs():
    for path in (STUDIO, PLATES, FILES, os.path.dirname(MANIFEST)):
        os.makedirs(path, exist_ok=True)
    for name in os.listdir(STUDIO):
        full = os.path.join(STUDIO, name)
        if os.path.isdir(full):
            shutil.rmtree(full)
        else:
            os.remove(full)
    for name in os.listdir(PLATES):
        os.remove(os.path.join(PLATES, name))


def fit(im: Image.Image, side: int) -> Image.Image:
    im = im.copy()
    im.thumbnail((side, side), Image.LANCZOS)
    return im


def export_studio():
    items = []
    for ident, rel, label, group, side, mode, note in SPEC:
        src = os.path.join(ROOT, rel.replace("/", os.sep))
        im = Image.open(src)
        im.seek(0)
        if mode == "colour":
            im = im.convert("RGB")
        else:
            im = im.convert("L")
            if mode == "binary":
                im = im.point(lambda v: 255 if v > 127 else 0)
        im = fit(im, side)
        ext = "jpg" if mode == "colour" else "png"
        name = f"{ident}.{ext}"
        out = os.path.join(STUDIO, name)
        if ext == "jpg":
            im.save(out, quality=90, optimize=True, progressive=True)
        else:
            im.save(out, optimize=True)
        items.append({
            "id": ident,
            "src": f"assets/img/studio/{name}",
            "w": im.width,
            "h": im.height,
            "label": label,
            "group": group,
            "note": note,
            "file": os.path.basename(rel),
            "mode": mode,
        })

    models = []
    for ident, rel, label, note in MODELS:
        src = os.path.join(ROOT, rel.replace("/", os.sep))
        im = Image.open(src).convert("L")
        im = fit(im, 360)
        im = im.point(lambda v: 255 if v > 127 else 0)
        name = f"model-{ident}.png"
        im.save(os.path.join(STUDIO, name), optimize=True)
        models.append({
            "id": ident,
            "src": f"assets/img/studio/{name}",
            "w": im.width,
            "h": im.height,
            "label": label,
            "note": note,
            "file": os.path.basename(rel),
        })

    os.makedirs(os.path.join(STUDIO, "queries"), exist_ok=True)
    queries = []
    for i in range(1, 19):
        src = os.path.join(ROOT, "objectMatching", "Queries", f"Image{i}.gif")
        im = Image.open(src).convert("L")
        im = fit(im, 240)
        im = im.point(lambda v: 255 if v > 127 else 0)
        name = f"query-{i:02d}.png"
        im.save(os.path.join(STUDIO, "queries", name), optimize=True)
        queries.append({
            "id": f"q{i:02d}",
            "src": f"assets/img/studio/queries/{name}",
            "w": im.width,
            "h": im.height,
            "file": f"Image{i}.gif",
        })

    payload = {
        "groups": [{"id": g, "label": lab, "sub": sub} for g, lab, sub in GROUPS],
        "items": items,
        "models": models,
        "queries": queries,
    }
    with open(MANIFEST, "w", encoding="utf-8") as handle:
        handle.write("// Generated by tools/build_assets.py — do not edit by hand.\n")
        handle.write("window.DIP_IMAGES = ")
        json.dump(payload, handle, ensure_ascii=False, indent=2)
        handle.write(";\n")
    print(f"studio: {len(items)} images, {len(models)} models, {len(queries)} queries")
    return items


# ------------------------------------------------------------------- plates
def compose(parts, height=460, gap=10, bg=(11, 13, 16)):
    resized = []
    for im in parts:
        im = im.convert("RGB")
        scale = height / im.height
        resized.append(im.resize((max(1, round(im.width * scale)), height), Image.LANCZOS))
    width = sum(im.width for im in resized) + gap * (len(resized) - 1)
    canvas = Image.new("RGB", (width, height), bg)
    x = 0
    for im in resized:
        canvas.paste(im, (x, 0))
        x += im.width + gap
    return canvas


def skeletonize(mask):
    import numpy as np

    img = (np.asarray(mask) > 127).astype(np.uint8)
    skel = np.zeros_like(img)
    element = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], np.uint8)

    import cv2

    while img.any():
        eroded = cv2.erode(img, element)
        opened = cv2.dilate(eroded, element)
        skel = np.maximum(skel, cv2.subtract(img, opened))
        img = eroded
    return Image.fromarray((skel * 255).astype("uint8"))


def export_plates():
    import numpy as np
    import cv2

    plates = []

    # Real MATLAB report figures, lightly resized.
    for i, caption in enumerate([
        "manual threshold + histogram",
        "Otsu / Kittler / Yen on coins",
        "gradient background vs global methods",
        "adaptive thresholds on the gradient frame",
        "Bart: band-pass 94–150",
    ], start=1):
        src = os.path.join(ROOT, "Binarization", "html", f"lab8_{i:02d}.png")
        im = Image.open(src).convert("RGB")
        name = f"lab8-{i:02d}.png"
        im.save(os.path.join(PLATES, name), optimize=True)
        plates.append({"src": f"assets/img/plates/{name}", "w": im.width, "h": im.height, "caption": caption})

    # Screenshots of the original MATLAB sessions.
    shot1 = Image.open(os.path.join(ROOT, "colourChannels", "2023-10-12 03_35_38-.png")).convert("RGB")
    crop = shot1.crop((0, 18, 572, 492))
    crop.save(os.path.join(PLATES, "matlab-rgb-channels.png"), optimize=True)
    plates.append({"src": "assets/img/plates/matlab-rgb-channels.png", "w": crop.width, "h": crop.height,
                   "caption": "RGB channels in MATLAB"})

    shot2 = Image.open(os.path.join(ROOT, "colourChannels", "2023-10-12 03_37_00-NVIDIA GeForce Overlay DT.png")).convert("RGB")
    crop2 = shot2.crop((531, 505, 1031, 963))
    crop2.save(os.path.join(PLATES, "matlab-lena-analysis.png"), optimize=True)
    plates.append({"src": "assets/img/plates/matlab-lena-analysis.png", "w": crop2.width, "h": crop2.height,
                   "caption": "Lena: grey, mesh and a scan line"})

    # Reproduced plates, computed with OpenCV for the gallery.
    bone = Image.open(os.path.join(ROOT, "MorphologicalOperations", "bone.bmp")).convert("L")
    skel = skeletonize(bone)
    comp = compose([bone, skel], height=420)
    comp.save(os.path.join(PLATES, "skeleton.png"), optimize=True)
    plates.append({"src": "assets/img/plates/skeleton.png", "w": comp.width, "h": comp.height,
                   "caption": "Bone → morphological skeleton"})

    house = Image.open(os.path.join(ROOT, "HoughTransform", "house.png")).convert("L")
    arr = np.asarray(house)
    edges = cv2.Canny(arr, 80, 160)
    lines = cv2.HoughLines(edges, 1, np.pi / 180, threshold=90)
    overlay = cv2.cvtColor(arr, cv2.COLOR_GRAY2RGB)
    if lines is not None:
        for rho, theta in lines[:14, 0]:
            a, b = np.cos(theta), np.sin(theta)
            x0, y0 = a * rho, b * rho
            scale = 2000
            p1 = (int(x0 + scale * (-b)), int(y0 + scale * a))
            p2 = (int(x0 - scale * (-b)), int(y0 - scale * a))
            cv2.line(overlay, p1, p2, (255, 92, 60), 2, cv2.LINE_AA)
    comp = compose([house, Image.fromarray(overlay)], height=420)
    comp.save(os.path.join(PLATES, "hough-house.png"), optimize=True)
    plates.append({"src": "assets/img/plates/hough-house.png", "w": comp.width, "h": comp.height,
                   "caption": "House → Canny edges → Hough lines"})

    noisy = Image.open(os.path.join(ROOT, "MorphologicalOperations2", "boatsBWNoise.bmp")).convert("L")
    median = Image.fromarray(cv2.medianBlur(np.asarray(noisy), 5))
    comp = compose([noisy, median], height=420)
    comp.save(os.path.join(PLATES, "median.png"), optimize=True)
    plates.append({"src": "assets/img/plates/median.png", "w": comp.width, "h": comp.height,
                   "caption": "Salt-and-pepper noise → 5×5 median"})

    grad = Image.open(os.path.join(STUDIO, "coins.png")).convert("L")
    arr = np.asarray(grad)
    _, otsu = cv2.threshold(arr, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    local = cv2.adaptiveThreshold(arr, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY, 51, 10)
    comp = compose([Image.fromarray(arr), Image.fromarray(otsu), Image.fromarray(local)], height=360)
    comp.save(os.path.join(PLATES, "global-vs-adaptive.png"), optimize=True)
    plates.append({"src": "assets/img/plates/global-vs-adaptive.png", "w": comp.width, "h": comp.height,
                   "caption": "Coins under a lighting ramp · global Otsu · adaptive mean"})

    model_imgs = [Image.open(os.path.join(STUDIO, f"model-{name}.png")).convert("L")
                  for name in ("apple", "bell", "hammer")]
    comp = compose(model_imgs, height=320, gap=28)
    comp.save(os.path.join(PLATES, "models.png"), optimize=True)
    plates.append({"src": "assets/img/plates/models.png", "w": comp.width, "h": comp.height,
                   "caption": "The three models: apple · bell · hammer"})

    print(f"plates: {len(plates)}")
    return plates


# ------------------------------------------------------------------ downloads
def export_files(items):
    matlab = os.path.join(FILES, "matlab")
    os.makedirs(matlab, exist_ok=True)
    for name in os.listdir(matlab):
        os.remove(os.path.join(matlab, name))

    scripts = []
    for folder in sorted(os.listdir(ROOT)):
        path = os.path.join(ROOT, folder)
        if not os.path.isdir(path) or folder in {"tools", "docs", ".git"}:
            continue
        for name in sorted(os.listdir(path)):
            if name.endswith(".m"):
                shutil.copy2(os.path.join(path, name), os.path.join(matlab, name))
                scripts.append((folder, name))

    # Lab 8 report PDF.
    shutil.copy2(os.path.join(ROOT, "Binarization", "html", "lab8.pdf"), os.path.join(FILES, "lab8-binarization-report.pdf"))

    # MATLAB scripts bundle (keeps the topic folders).
    zip_path = os.path.join(FILES, "dip-matlab-scripts.zip")
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for folder, name in scripts:
            z.write(os.path.join(ROOT, folder, name), f"{folder}/{name}")

    # Image set bundle: the curated web images plus the restored originals.
    zip_path2 = os.path.join(FILES, "dip-image-set.zip")
    with zipfile.ZipFile(zip_path2, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for item in items:
            src = os.path.join(DOCS, item["src"].replace("/", os.sep))
            z.write(src, f"images/{os.path.basename(item['src'])}")
        for name in ("lena.jpg", "Colours.jpg"):
            z.write(os.path.join(ROOT, "tools", "source-images", name), f"restored/{name}")

    sizes = {
        "scripts": os.path.getsize(zip_path),
        "images": os.path.getsize(zip_path2),
        "pdf": os.path.getsize(os.path.join(FILES, "lab8-binarization-report.pdf")),
    }
    print("downloads:", sizes)
    return scripts, sizes


def main():
    ensure_dirs()
    items = export_studio()
    plates = export_plates()
    scripts, sizes = export_files(items)
    stats = {
        "modules": 6,
        "images": len(items),
        "scripts": len(scripts),
        "plates": len(plates),
        "queries": 18,
        "sizes": sizes,
    }
    with open(os.path.join(FILES, "stats.json"), "w", encoding="utf-8") as handle:
        json.dump(stats, handle, indent=2)
    print("stats:", stats)


if __name__ == "__main__":
    main()
