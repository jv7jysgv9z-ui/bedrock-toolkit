"""Applies the redesign to Bedrock Toolkit.html: new CSS, new header + tool rail, theme button, deep links.
Usage: python3 apply_toolkit.py <toolkit.html> [out.html]
Idempotent-ish: it refuses to run on a file that already has the shell."""
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import tokens, icons  # noqa: E402

src = Path(sys.argv[1])
out = Path(sys.argv[2]) if len(sys.argv) > 2 else src
html = src.read_text(encoding="utf-8")
if 'class="wrap shell"' in html:
    sys.exit("already redesigned")


def once(h, old, new, label):
    n = h.count(old)
    if n != 1:
        sys.exit(f"stopped: {label}: expected 1 match, found {n}")
    return h.replace(old, new)


# ---------- CSS ----------
i0 = html.index("<style>\n/* Layout:") + len("<style>\n")
i1 = html.index('</style>\n\n<div class="wrap">')
old = html[i0:i1].split("\n")
# Old line numbers (1-based within the style block) that the foundation replaces: 1..97 and the
# "Hotbar with nine slots" block, the sky tokens, the toolbar/find rules.
lines = old
foundation = (HERE / "foundation.css").read_text(encoding="utf-8").replace("/*TOKENS*/", tokens.tokens_css().rstrip())


def find_line(prefix):
    for i, l in enumerate(lines):
        if l.startswith(prefix):
            return i
    sys.exit("stopped: css line not found: " + prefix)


a = find_line("/* Portal result */")
b = find_line("/* Hotbar with nine slots */")
c = find_line("/* Shared bits for the newer tools */")
d = find_line(":root{ --sky-day")
e = find_line("#bkMsg:empty")
f = find_line("/* BT-GEN-CSS:START */")
components = lines[a:b] + lines[c:d] + lines[e + 1:f]
gen = lines[f:]
comp = "\n".join(components)
# hotbar bits inside the old media queries
comp = comp.replace("  .hotbar{width:100%}\n", "").replace("  .hotbar button{flex:1;padding:10px 4px;font-size:.88rem}\n", "")
comp = comp.replace("  h1{font-size:1.9rem}\n", "")
if ".hotbar" in comp:
    sys.exit("stopped: hotbar rules still in component css")
# A gentler, rounder look everywhere, and the map-marker cursor on anything clickable.
rad = {"border-radius:3px": "border-radius:var(--r-sm)", "border-radius:4px": "border-radius:var(--r)", "border-radius:2px": "border-radius:4px",
       "border-radius:0 3px 3px 0": "border-radius:0 var(--r-sm) var(--r-sm) 0"}
for k, v in rad.items():
    comp = comp.replace(k, v)
comp = comp.replace("cursor:pointer", "cursor:var(--cur-point)")
gen_css = "\n".join(gen).replace("cursor:pointer", "cursor:var(--cur-point)")
for k, v in rad.items():
    gen_css = gen_css.replace(k, v)
# Buttons on dark command rows
comp = comp.replace(".btn.ghost-dark{background:transparent;color:var(--bar-ink);border-color:var(--bar-slot)}",
                    ".btn.ghost-dark{background:transparent;color:var(--bar-ink);border-color:var(--bar-slot);box-shadow:none}\n.btn.ghost-dark:hover{background:var(--bar-slot)}")

shell_media = """
/* Phones and small tablets: the rail becomes a strip pinned to the top */
@media (max-width:999px){
  .shell{display:block}
  .hotbar{position:sticky;top:0;z-index:30;display:flex;gap:6px;overflow-x:auto;padding:8px 16px;margin:0 -16px 16px;background:color-mix(in srgb,var(--bg) 86%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);scrollbar-width:none;border-bottom:1px solid var(--line);align-items:center}
  .hotbar::-webkit-scrollbar{display:none}
  .hotbar button{flex:none;display:inline-flex;gap:7px;align-items:center;padding:8px 13px;border-radius:999px;background:var(--surface);border:1px solid var(--line);font-size:.86rem;box-shadow:none}
  .hotbar button .ti{width:18px;height:18px}
  .hotbar button::after{display:none}
  .hotbar button[aria-selected="true"]{background:var(--accent);color:var(--accent-ink);border-color:transparent;box-shadow:none}
  .hotbar button[aria-selected="true"] .ti{color:var(--accent-ink)}
  .toolbar{margin-left:0;width:100%}
  .find{max-width:none}
  .top{margin-bottom:0}
}
@media (max-width:520px){ h1{font-size:1.6rem} .pane{padding:16px;border-radius:12px} .mark{width:40px;height:40px;border-radius:11px} .mark svg{width:24px;height:24px} .wrap{padding-top:14px} }
footer{margin-top:28px;padding-top:16px;border-top:1px solid var(--line);display:grid;gap:8px}
footer .fine{max-width:none}
@media (prefers-reduced-motion: reduce){*{transition:none!important;animation:none!important}}
"""
css = foundation.rstrip() + "\n\n" + comp.replace("@media (prefers-reduced-motion: reduce){*{transition:none!important;animation:none!important}}\n", "").rstrip() + "\n" + shell_media + gen_css
html = html[:i0] + css + html[i1:]
html = once(html, '</style>\n\n<div class="wrap">', '</style>\n\n<div class="wrap shell">', "wrap")

# ---------- fonts + early theme ----------
html = once(html, '<link href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600;700&family=Figtree:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">',
            tokens.FONT_LINK, "font link")
html = once(html, "</head><body>\n", "</head><body>\n" + tokens.THEME_BOOT + "\n", "theme boot")

# ---------- header ----------
h0 = html.index('<div class="wrap shell">')
h1 = html.index("</header>", h0) + len("</header>")
head_old = html[h0:h1]
m = re.search(r'<p class="lede">.*?</p>', head_old, re.S)
lede = m.group(0)
m = re.search(r'<div class="find">.*?</div>\n', head_old, re.S)
find = m.group(0)
tabs = re.findall(r'<button role="tab" data-key="([^"]+)" id="tab-([a-z]+)" aria-controls="panel-[a-z]+" data-tab="[a-z]+" aria-selected="(true|false)">([^<]+)</button>', head_old)
if len(tabs) != 11:
    sys.exit("stopped: expected 11 tabs, found %d" % len(tabs))
tab_html = "\n".join('    <button role="tab" data-key="%s" id="tab-%s" aria-controls="panel-%s" data-tab="%s" aria-selected="%s">%s<span>%s</span></button>'
                     % (k, t, t, t, sel, icons.use(t), label) for k, t, sel, label in tabs)
head_new = f'''<div class="wrap shell">
  {icons.sprite()}
  <header class="top">
    <div class="brand">
      <a class="mark" href="#portal" aria-label="Bedrock Toolkit, back to the Portals tool">{icons.LOGO}</a>
      <div class="brand-text">
        <p class="eyebrow">Minecraft · Bedrock Edition</p>
        <h1>Bedrock Toolkit</h1>
      </div>
      <div class="toolbar">
        {find.strip()}
        <div class="row-btns">
          <button type="button" class="btn ghost small" id="bkAll">Back up everything</button>
          <label class="btn ghost small filebtn">Restore a backup<input type="file" id="bkLoad" accept=".json,application/json"></label>
          {tokens.THEME_BTN}
        </div>
      </div>
    </div>
    {lede}
    <p class="mini" id="bkMsg" aria-live="polite"></p>
    <div class="inline-form" id="bkAsk" hidden><span class="grow" id="bkAskText"></span><button type="button" class="btn danger small" id="bkYes">Restore</button><button type="button" class="btn ghost small" id="bkNo">Cancel</button></div>
  </header>
  <nav class="hotbar" role="tablist" aria-label="Tools">
{tab_html}
  </nav>
  <main>'''
html = html[:h0] + head_new + html[h1:]
html = once(html, "\n  <footer>\n", "\n  </main>\n  <footer>\n", "footer")

# ---------- behaviour: titles, deep links, strip scrolling, theme ----------
html = once(html, "  try{ history.replaceState(null,'','#'+t); }catch(e){}\n",
            "  try{ history.replaceState(null,'','#'+t); }catch(e){}\n"
            "  const tb=$('#tab-'+t); try{ document.title=(t==='portal'?'':tb.querySelector('span').textContent+' · ')+BASE_TITLE; }catch(e){}\n"
            "  if(tb&&tb.scrollIntoView&&matchMedia('(max-width:999px)').matches) try{ tb.scrollIntoView({inline:'center',block:'nearest'}); }catch(e){}\n",
            "showTab body")
html = once(html, "const TABS=['portal',", "const BASE_TITLE=document.title;\nwindow.addEventListener('hashchange',()=>showTab((location.hash||'').replace('#','')));\nconst TABS=['portal',", "tabs const")
html = once(html, "    p.querySelectorAll('.pane h2').forEach(h=>{", "    p.querySelectorAll('.pane h2').forEach(h=>{", "find build")
html = once(html, "const tab=p.id.replace('panel-',''), tn=$('#tab-'+tab).textContent;",
            "const tab=p.id.replace('panel-',''), tn=$('#tab-'+tab).querySelector('span').textContent;", "find tab name")
LEDE_JS = "/* On phones the long intro folds to two lines; tap it to read it all. */\n(function(){ const ld=$('.top .lede'); if(!ld) return; ld.classList.add('clamp'); ld.addEventListener('click',()=>ld.classList.toggle('clamp')); })();"
html = once(html, "/* Boot */\n", "/* Theme button */\n" + tokens.THEME_JS + "\n" + LEDE_JS + "\n/* Boot */\n", "boot")

out.write_text(html, encoding="utf-8")
print("wrote", out, len(html))
