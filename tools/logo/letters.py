# The letters of the ORBOMI wordmark, as one JSON of outlines (no font needed at runtime).
# Jost (SIL Open Font License), weight 400: the letters are drawn with room left for the symbol, which stands for the second O.
# Usage: python tools/logo/letters.py <Jost variable .ttf>     (writes tools/logo/orbomi-letters.json)
import sys, os, json
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

WEIGHT = 400
font = instantiateVariableFont(TTFont(sys.argv[1]), {"wght": WEIGHT})
gs, cmap, cap = font.getGlyphSet(), font.getBestCmap(), font["OS/2"].sCapHeight
out = {"font": "Jost %d" % WEIGHT, "upm": font["head"].unitsPerEm, "cap": cap, "glyphs": {}}
for ch in "ORBMI":
    name = cmap[ord(ch)]
    box = BoundsPen(gs); gs[name].draw(box)
    pen = SVGPathPen(gs, ntos=lambda v: ("%.1f" % v).rstrip("0").rstrip("."))
    gs[name].draw(TransformPen(pen, (1, 0, 0, -1, 0, cap)))          # y down, cap line at 0, baseline at `cap`
    out["glyphs"][ch] = {"adv": font["hmtx"][name][0], "x0": box.bounds[0], "x1": box.bounds[2], "d": pen.getCommands()}
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "orbomi-letters.json")
json.dump(out, open(path, "w"), indent=1)
print(path, out["cap"], {k: v["adv"] for k, v in out["glyphs"].items()})
