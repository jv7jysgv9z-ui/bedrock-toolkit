"""Applies the redesign to the World Viewer sources (wv-template.html, build_wv.py). Then run python3 build_wv.py.
Usage: python3 apply_wv.py <world-viewer-src dir>"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import tokens, icons  # noqa: E402

src = Path(sys.argv[1])
t = (src / "wv-template.html").read_text(encoding="utf-8")
if ".brand" in t and "themeBtn" in t:
    sys.exit("already redesigned")


def once(h, old, new, label):
    n = h.count(old)
    if n != 1:
        sys.exit(f"stopped: {label}: expected 1 match, found {n}")
    return h.replace(old, new)


t = once(t, '<link href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600;700&family=Figtree:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">',
         tokens.FONT_LINK, "font link")
t = once(t, "<body>\n", "<body>\n" + tokens.THEME_BOOT + "\n", "body")
# page CSS: rounder, map-marker cursor
i0 = t.index("/* ---------- World Viewer ---------- */")
i1 = t.index("</style>", i0)
css = t[i0:i1]
for k, v in {"border-radius:3px": "border-radius:var(--r-sm)", "border-radius:4px": "border-radius:var(--r)", "border-radius:2px": "border-radius:4px"}.items():
    css = css.replace(k, v)
css = css.replace("cursor:pointer", "cursor:var(--cur-point)")
css = css.replace(".wrap{max-width:1360px}", ".wrap{max-width:1360px;display:grid;gap:18px}\n.top{margin-bottom:0}\n.brand{display:grid;grid-template-columns:auto minmax(0,1fr) auto}\n.toolbar{margin-left:0;width:auto}")
css = css.replace(".back{font-weight:600;color:var(--accent);text-decoration:none;font-size:.92rem}", ".back{font-weight:600;color:var(--accent);text-decoration:none}\n.eyebrow a{color:var(--accent);text-decoration:none}\n.eyebrow a:hover{text-decoration:underline}")
t = t[:i0] + css + t[i1:]

old_head = """  <header class="top">
    <a class="back" href="Bedrock Toolkit.html">← Bedrock Toolkit</a>
    <p class="eyebrow">Minecraft · Bedrock Edition</p>
    <h1>World Viewer</h1>
"""
new_head = f"""  <header class="top">
    <div class="brand">
      <a class="mark" href="Bedrock Toolkit.html" aria-label="Back to the Bedrock Toolkit">{icons.LOGO}</a>
      <div class="brand-text">
        <p class="eyebrow"><a class="back" href="Bedrock Toolkit.html">← Bedrock Toolkit</a> · Minecraft · Bedrock Edition</p>
        <h1>World Viewer</h1>
      </div>
      <div class="toolbar">{tokens.THEME_BTN}</div>
    </div>
"""
t = once(t, old_head, new_head, "header")
t = once(t, "{{APP}}\n", "{{APP}}\n" + tokens.THEME_JS + "\n", "app script")
(src / "wv-template.html").write_text(t, encoding="utf-8")

b = (src / "build_wv.py").read_text(encoding="utf-8")
b = once(b, """    end = html.index('</style>\\n\\n<div class="wrap">')""", """    end = html.index('</style>\\n\\n<div class="wrap shell">')""", "build anchor")
(src / "build_wv.py").write_text(b, encoding="utf-8")
print("world viewer sources updated")
