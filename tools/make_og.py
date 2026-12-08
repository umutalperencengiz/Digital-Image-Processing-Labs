import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STUDIO = os.path.join(ROOT, "docs", "assets", "img", "studio")
OUT = os.path.join(ROOT, "docs", "assets", "img", "og-cover.png")

W, H = 1200, 630
BG = (11, 13, 16)
INK = (236, 235, 229)
MUTED = (154, 162, 170)
DIM = (107, 115, 123)
AMBER = (242, 163, 60)
MINT = (111, 227, 196)


def font(name, size, italic=False):
    base = "C:/Windows/Fonts/"
    candidates = []
    if name == "serif":
        candidates = [base + ("georgiai.ttf" if italic else "georgia.ttf")]
    elif name == "sans":
        candidates = [base + "segoeui.ttf", base + "arial.ttf"]
    elif name == "mono":
        candidates = [base + "consola.ttf", base + "cour.ttf"]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


canvas = Image.new("RGB", (W, H), BG)
draw = ImageDraw.Draw(canvas)

# soft glows
glow = Image.new("RGB", (W, H), BG)
gdraw = ImageDraw.Draw(glow)
gdraw.ellipse((840, -260, 1400, 300), fill=(38, 27, 14))
gdraw.ellipse((-260, 220, 380, 800), fill=(14, 32, 29))
glow = glow.filter(ImageFilter.GaussianBlur(160))
canvas = Image.blend(canvas, glow, 0.55)
draw = ImageDraw.Draw(canvas)

# grid
for x in range(0, W, 64):
    draw.line((x, 0, x, H), fill=(17, 20, 24), width=1)
for y in range(0, H, 64):
    draw.line((0, y, W, y), fill=(17, 20, 24), width=1)

# brand mark
mark_x, mark_y, cell = 72, 58, 11
for i, colour in enumerate([AMBER, (170, 220, 210), (95, 145, 137), (196, 138, 62)]):
    cx = mark_x + (i % 2) * (cell + 3)
    cy = mark_y + (i // 2) * (cell + 3)
    draw.rectangle((cx, cy, cx + cell, cy + cell), fill=colour)
draw.text((mark_x + 34, mark_y + 2), "DIP", font=font("mono", 22), fill=INK)
dip_w = draw.textlength("DIP", font=font("mono", 22))
draw.text((mark_x + 34 + dip_w + 2, mark_y + 2), "/", font=font("mono", 22), fill=AMBER)
draw.text((mark_x + 34 + dip_w + 16, mark_y + 2), "LABS", font=font("mono", 22), fill=INK)

# kicker
draw.ellipse((74, 128, 82, 136), fill=MINT)
draw.text((94, 121), "MATLAB LAB ARCHIVE  ·  REBUILT FOR THE BROWSER",
          font=font("mono", 15), fill=AMBER)

# title
serif = font("serif", 92)
serif_it = font("serif", 92, italic=True)
draw.text((68, 158), "Digital image", font=serif, fill=INK)
draw.text((68, 252), "processing,", font=serif, fill=INK)
draw.text((68, 346), "made", font=serif, fill=INK)
made_w = draw.textlength("made ", font=serif)
draw.text((68 + made_w, 346), "visible.", font=serif_it, fill=AMBER)

# lead
lead = font("sans", 20)
draw.text((72, 470), "Six MATLAB labs rebuilt as one live bench: thresholding,", font=lead, fill=MUTED)
draw.text((72, 500), "morphology, Hough lines and shape matching on the", font=lead, fill=MUTED)
draw.text((72, 530), "archive's own images. Every operator runs in the tab.", font=lead, fill=MUTED)

mono = font("mono", 15)
draw.text((72, 585), "26 LIVE OPERATORS", font=mono, fill=DIM)
draw.text((244, 585), "23 SOURCE FRAMES", font=mono, fill=DIM)
draw.text((402, 585), "0 UPLOADS", font=mono, fill=DIM)

# instrument card
card_x, card_y, card_w, card_h = 742, 118, 386, 386
card = Image.new("RGB", (card_w, card_h), (16, 21, 26))
cdraw = ImageDraw.Draw(card)
lena = Image.open(os.path.join(STUDIO, "lena.jpg")).convert("RGB")
lena = lena.crop((52, 6, 250, 204)).resize((card_w, card_h), Image.LANCZOS)
gray = lena.convert("L")
otsu_threshold = 117
binary = gray.point(lambda v: 255 if v > otsu_threshold else 0).convert("RGB")
split = card_w // 2
card.paste(lena.crop((0, 0, split, card_h)), (0, 0))
card.paste(binary.crop((split, 0, card_w, card_h)), (split, 0))
cdraw.line((split, 0, split, card_h), fill=MINT, width=2)
cdraw.rounded_rectangle((split - 7, card_h // 2 - 22, split + 7, card_h // 2 + 22),
                        radius=7, outline=MINT, width=1)
cdraw.rectangle((0, 0, 60, 22), fill=(8, 10, 13))
cdraw.text((8, 5), "SOURCE", font=font("mono", 11), fill=(200, 198, 192))
cdraw.rectangle((card_w - 48, 0, card_w, 22), fill=(8, 10, 13))
cdraw.text((card_w - 42, 5), "OTSU", font=font("mono", 11), fill=MINT)
canvas.paste(card, (card_x, card_y))
draw.rectangle((card_x, card_y, card_x + card_w, card_y + card_h), outline=(70, 78, 86), width=1)

# caption under card
draw.text((card_x + 2, card_y + card_h + 12), "lena.jpg · global Otsu · drag the split",
          font=font("mono", 13), fill=DIM)

canvas.save(OUT, optimize=True)
print("wrote", OUT, os.path.getsize(OUT))
