#!/usr/bin/env python3
"""Setve Guides evergreen card: one treatment for every game page.

Black card, the game's name in serif, the desk's wordmark, a sage rule.
Used as the page's hero and as its og:image. No publisher art, no stock photo.

    python3 make-card.py "Metroid Ravenous" "Release date, platforms and editions" metroid.png
"""
import sys
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
BG = (11, 11, 11)
INK = (244, 241, 235)
MUTED = (156, 150, 140)
RULE = (38, 38, 38)
ACCENT = (123, 168, 140)
WORD = (207, 201, 191)
FOOT = (107, 102, 96)

SERIF_BOLD = "/usr/share/fonts/truetype/noto/NotoSerif-Bold.ttf"
SANS_MED = "/usr/share/fonts/truetype/noto/NotoSans-Medium.ttf"
SANS_REG = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"

M = 88          # side margin
TRACK_WORD = 7  # letterspacing on the wordmark
TRACK_FOOT = 2


def tracked(draw, xy, text, font, fill, track):
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=font, fill=fill)
        x += draw.textlength(ch, font=font) + track
    return x


def wrap(draw, text, font, maxw):
    words, lines, cur = text.split(), [], ""
    for w_ in words:
        t = (cur + " " + w_).strip()
        if draw.textlength(t, font=font) <= maxw or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w_
    if cur:
        lines.append(cur)
    return lines


def fit(draw, text, path, start, maxw, maxlines=3):
    size = start
    while size > 40:
        f = ImageFont.truetype(path, size)
        lines = wrap(draw, text, f, maxw)
        if len(lines) <= maxlines and max(draw.textlength(l, font=f) for l in lines) <= maxw:
            return f, lines, size
        size -= 2
    f = ImageFont.truetype(path, 40)
    return f, wrap(draw, text, f, maxw), 40


def main():
    name, sub, out = sys.argv[1], sys.argv[2], sys.argv[3]
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    maxw = W - 2 * M

    f_word = ImageFont.truetype(SANS_MED, 22)
    tracked(d, (M, 84), "SETVE GUIDES", f_word, WORD, TRACK_WORD)

    f_title, lines, size = fit(d, name, SERIF_BOLD, 96, maxw)
    lh = int(size * 1.14)
    f_sub = ImageFont.truetype(SANS_REG, 30)
    sub_lines = wrap(d, sub, f_sub, maxw)

    block = 5 + 34 + lh * len(lines) + 30 + 40 * len(sub_lines)
    top = (H - block) // 2 + 26

    d.rectangle([M, top, M + 56, top + 5], fill=ACCENT)
    y = top + 5 + 34
    for line in lines:
        d.text((M, y), line, font=f_title, fill=INK)
        y += lh
    y += 30 - 8
    for line in sub_lines:
        d.text((M, y), line, font=f_sub, fill=MUTED)
        y += 40

    d.line([M, H - 108, W - M, H - 108], fill=RULE, width=1)
    f_foot = ImageFont.truetype(SANS_REG, 19)
    tracked(d, (M, H - 84), "SETVEGUIDES.BLOGSPOT.COM", f_foot, FOOT, TRACK_FOOT)

    img.save(out, "PNG", optimize=True)
    print(out, img.size)


if __name__ == "__main__":
    main()
