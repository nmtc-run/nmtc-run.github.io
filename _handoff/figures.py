"""Makes assets/fonts/franklin-figures-*.woff2: Libre Franklin's own digits,
each centered in the same width, so that columns of numbers line up. Libre
Franklin has no such digits itself. Needs fontTools and brotli:

    python3 _handoff/figures.py
"""
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

FONTS = Path(__file__).parent.parent / "assets/fonts"
WIDTHS = {400: 640, 600: 655, 700: 668}  # by weight, in 1000ths of the size

for weight, width in WIDTHS.items():
    font = TTFont(FONTS / "libre-franklin-latin-wght-normal.woff2")
    font = instantiateVariableFont(font, {"wght": weight})
    options = subset.Options(layout_features=[], hinting=False)
    options.flavor = "woff2"
    keep = subset.Subsetter(options)
    keep.populate(text="0123456789")
    keep.subset(font)
    glyphs = font["glyf"]
    for digit in "0123456789":
        name = font.getBestCmap()[ord(digit)]
        glyph = glyphs[name]
        move = round((width - glyph.xMax - glyph.xMin) / 2)
        glyph.coordinates.translate((move, 0))
        glyph.recalcBounds(glyphs)
        font["hmtx"][name] = (width, glyph.xMin)
    for record in font["name"].names:
        if record.nameID in (1, 3, 4, 6, 16):
            record.string = "FranklinFigures"
    font.flavor = "woff2"
    font.save(FONTS / f"franklin-figures-{weight}.woff2")
