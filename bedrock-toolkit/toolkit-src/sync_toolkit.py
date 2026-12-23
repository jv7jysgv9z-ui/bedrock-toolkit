"""Puts the shared code and the city/maze generator into Bedrock Toolkit.html.

Everything added sits between marker comments, so running this again just refreshes it:
  CSS      /* BT-GEN-CSS:START */ ... /* BT-GEN-CSS:END */     (from gen.css)
           /* BT-PIX-CSS:START */ ... /* BT-PIX-CSS:END */     (from pixel.css)
  markup   <!-- BT-GEN:START --> ... <!-- BT-GEN:END -->        (from gen-pane.html, in the Build tab)
           <!-- BT-PIX:START --> ... <!-- BT-PIX:END -->        (from pixel-pane.html, the pixel art tool, after the generator)
           <!-- BT-WV:START --> ... <!-- BT-WV:END -->          (World Viewer card, top of the World tab)
  scripts  <!-- BT-SHARED:START --> ... <!-- BT-SHARED:END -->  (shared-src/blocktex.js, voxel3d.js, layoutgen.js)
           <!-- BT-GEN-JS:START --> ... <!-- BT-GEN-JS:END -->  (gen-ui.js)
           <!-- BT-PIX-JS:START --> ... <!-- BT-PIX-JS:END -->  (pixel-ui.js)
           <!-- BT-POP-JS:START --> ... <!-- BT-POP-JS:END -->  (shared-src/popout.js, pop-out cards, last)
  boot     <!-- BT-POP-BOOT:START --> ... <!-- BT-POP-BOOT:END --> (hides the page until a pop-out window has
           picked its card; just before <title>)

Usage: python3 sync_toolkit.py [path/to/Bedrock Toolkit.html]
"""
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
SHARED = ROOT / "shared-src"
TOOLKIT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "Bedrock Toolkit.html"
WRAP = '</style>\n\n<div class="wrap shell">'  # end of the page CSS (the redesign of 2026-11-10 added "shell")

WV_CARD = """    <div class="pane" id="wvPane">
      <div class="zhead"><h2>World Viewer</h2><span class="tag">Untested with every world</span></div>
      <p class="hint ed-b">Open your own Bedrock world to see it from above and in 3D. Move around, measure distances, heights and areas, and drop in a city or maze from the Build tab to see how it fits before you build it. Your world stays on your device: the viewer reads it right in the browser.</p>
      <p class="hint ed-j">Open your own Java world folder to see it from above and in 3D, with your spawn, where you logged out and your Nether portals marked. Move around, measure distances, heights and areas, and drop in a city or maze from the Build tab; it gives you Java commands and a data pack to build it. Your world stays on your device: the viewer reads it right in the browser.</p>
      <div class="row-btns">
        <a class="btn primary" href="World%20Viewer.html">Open the World Viewer</a>
        <button type="button" class="btn ghost" id="wvGen">Make a city or maze</button>
      </div>
      <p class="fine wv-keep">Keep World Viewer.html in the same folder as this file so the button works.</p>
    </div>
"""
WV_JS = r"""$('#wvGen')&&$('#wvGen').addEventListener('click',()=>{ showTab('build'); requestAnimationFrame(()=>$('#genPane').scrollIntoView({block:'start'})); });
/* Inside a file viewer the World Viewer link can't open: say how to open it. */
if(/^(about|blob|data):/.test(location.href)) $$('a[href^="World%20Viewer.html"]').forEach(a=>a.addEventListener('click',e=>{ e.preventDefault();
  const pane=a.closest('.pane'); let n=pane.querySelector('.fsNote'); if(!n){ n=document.createElement('p'); n.className='callout fsNote'; n.setAttribute('role','status'); pane.append(n); }
  n.textContent='This viewer can\'t open other files. Open World Viewer.html by itself instead: it\'s in the same folder as this file.'; }));"""
# A pop-out window (?widget=card) stays blank until popout.js has hidden everything but its card.
POP_BOOT = ('<script>(function(){if(!/[?&]widget=[\\w-]/.test(location.search))return;var d=document.documentElement;'
            'd.classList.add("bt-widget");var s=document.createElement("style");'
            's.textContent="html.bt-widget:not(.bt-wready) body{visibility:hidden}";(document.head||d).appendChild(s);'
            'setTimeout(function(){d.classList.add("bt-wready")},5000);})();</script>\n')
FIND_PIX = "'Pixel art and map art':'pixel art map art picture image photo logo banner wool concrete blocks mural dither map wall',"
FIND_EXTRA = ("'City and maze generator':'city town village generator random procedural road street building skyscraper house "
              "maze labyrinth hedge layout seed world viewer place','World Viewer':'world file mcworld open upload load map 3d view "
              "explore measure distance ruler area height layout place','")


def between(html, start, end, body, anchor_before=None, anchor_after=None, label=""):
    """Replace what's between the markers, or insert the markers next to an anchor."""
    if start in html:
        i, j = html.index(start), html.index(end)
        return html[:i] + start + body + end + html[j + len(end):]
    block = start + body + end
    if anchor_before:
        if html.count(anchor_before) != 1:
            sys.exit(f"sync stopped: anchor for {label} found {html.count(anchor_before)} times")
        return html.replace(anchor_before, block + anchor_before)
    if html.count(anchor_after) != 1:
        sys.exit(f"sync stopped: anchor for {label} found {html.count(anchor_after)} times")
    return html.replace(anchor_after, anchor_after + block)


def main():
    html = TOOLKIT.read_text(encoding="utf-8")
    css = (HERE / "gen.css").read_text(encoding="utf-8")
    pane = (HERE / "gen-pane.html").read_text(encoding="utf-8")
    shared = "\n".join((SHARED / n).read_text(encoding="utf-8") for n in ("blocktex.js", "voxel3d.js", "layoutgen.js"))
    gen = (HERE / "gen-ui.js").read_text(encoding="utf-8") + "\n" + WV_JS + "\n"
    pix = (HERE / "pixel-ui.js").read_text(encoding="utf-8")
    pix_css = (HERE / "pixel.css").read_text(encoding="utf-8")
    pix_pane = (HERE / "pixel-pane.html").read_text(encoding="utf-8")
    pop = (SHARED / "popout.js").read_text(encoding="utf-8")
    for name, text in (("shared", shared), ("gen", gen), ("pixel", pix), ("pop-out", pop)):
        if "</script" in text.lower():
            sys.exit(f"sync stopped: {name} code contains </script")

    html = between(html, "/* BT-GEN-CSS:START */\n", "/* BT-GEN-CSS:END */\n", css,
                   anchor_before=WRAP, label="CSS")
    html = between(html, "/* BT-PIX-CSS:START */\n", "/* BT-PIX-CSS:END */\n", pix_css,
                   anchor_before=WRAP, label="pixel CSS")
    html = between(html, "    <!-- BT-GEN:START -->\n", "    <!-- BT-GEN:END -->\n", pane,
                   anchor_before='    <div class="pane" id="matPane">', label="generator pane")
    html = between(html, "    <!-- BT-PIX:START -->\n", "    <!-- BT-PIX:END -->\n", pix_pane,
                   anchor_before='    <div class="pane" id="matPane">', label="pixel art pane")
    html = between(html, "    <!-- BT-WV:START -->\n", "    <!-- BT-WV:END -->\n", WV_CARD,
                   anchor_before='    <div class="pane" id="smPane">', label="World Viewer card")
    if 'id="zeGen"' not in html:
        old = '<button type="button" class="btn" id="zeCount">Count blocks for a building here</button>'
        if html.count(old) != 1:
            sys.exit("sync stopped: zone editor button not found")
        html = html.replace(old, old + '\n              <button type="button" class="btn" id="zeGen">Make a city or maze here</button>')
    if "'City and maze generator':" not in html:
        old = "  'Cauldron dye mixer':"
        if html.count(old) != 1:
            sys.exit("sync stopped: tool search words not found")
        html = html.replace(old, "  " + FIND_EXTRA + old[3:])
    if "'Pixel art and map art':" not in html:
        old = "'Cauldron dye mixer':"
        if html.count(old) != 1:
            sys.exit("sync stopped: tool search words not found")
        html = html.replace(old, FIND_PIX + old)
    tail = "</body></html>"
    if not html.rstrip().endswith(tail):
        sys.exit("sync stopped: the file doesn't end with </body></html>")
    html = between(html, "<!-- BT-SHARED:START -->\n<script>\n", "</script>\n<!-- BT-SHARED:END -->\n", shared + "\n",
                   anchor_before=tail, label="shared scripts")
    html = between(html, "<!-- BT-GEN-JS:START -->\n<script>\n", "</script>\n<!-- BT-GEN-JS:END -->\n", gen,
                   anchor_before=tail, label="generator script")
    html = between(html, "<!-- BT-PIX-JS:START -->\n<script>\n", "</script>\n<!-- BT-PIX-JS:END -->\n", pix,
                   anchor_before=tail, label="pixel art script")
    html = between(html, "<!-- BT-POP-JS:START -->\n<script>\n", "</script>\n<!-- BT-POP-JS:END -->\n", pop,
                   anchor_before=tail, label="pop-out script")
    html = between(html, "<!-- BT-POP-BOOT:START -->\n", "<!-- BT-POP-BOOT:END -->\n", POP_BOOT,
                   anchor_before="<title>Bedrock Toolkit</title>", label="pop-out boot")
    TOOLKIT.write_text(html, encoding="utf-8")
    print(f"synced {TOOLKIT.name}: {len(html):,} bytes")


if __name__ == "__main__":
    main()
