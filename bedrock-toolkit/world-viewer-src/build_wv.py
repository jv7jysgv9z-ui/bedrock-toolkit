"""Builds "World Viewer.html" next to the toolkit from:
  wv-template.html  page markup and its own CSS
  app.js            the viewer
  worldread.js      reads Bedrock worlds (also runs in a Web Worker, taken from its <script id="wr-src">)
  ../shared-src/    blocktex.js (textures), voxel3d.js (3D), layoutgen.js (cities and mazes)
The toolkit's own CSS (colors, buttons, fields) is copied in so both pages look the same.

Usage: python3 build_wv.py
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = ROOT / "World Viewer.html"


def toolkit_css():
    html = (ROOT / "Bedrock Toolkit.html").read_text(encoding="utf-8")
    start = html.index("<style>\n/* Layout:") + len("<style>\n")
    end = html.index('</style>\n\n<div class="wrap shell">')
    return html[start:end]


def main():
    page = (HERE / "wv-template.html").read_text(encoding="utf-8")
    shared = "\n".join((ROOT / "shared-src" / n).read_text(encoding="utf-8") for n in ("blocktex.js", "voxel3d.js", "layoutgen.js"))
    parts = {
        "{{TOOLKIT_CSS}}": toolkit_css(),
        "{{SHARED}}": shared,
        "{{WORLDREAD}}": (HERE / "worldread.js").read_text(encoding="utf-8"),
        "{{APP}}": (HERE / "app.js").read_text(encoding="utf-8"),
    }
    for key, text in parts.items():
        if key != "{{TOOLKIT_CSS}}" and "</script" in text.lower():
            sys.exit(f"build stopped: {key} contains </script")
        if page.count(key) != 1:
            sys.exit(f"build stopped: {key} should appear once in the template")
        page = page.replace(key, text)
    OUT.write_text(page, encoding="utf-8")
    print(f"built {OUT.name}: {len(page):,} bytes")


if __name__ == "__main__":
    main()
