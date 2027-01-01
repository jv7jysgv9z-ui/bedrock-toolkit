"""Builds the public website copy of Hotbar Tools (called Bedrock Toolkit until 2027-01-01).

Reads the latest toolkit from bedrock-toolkit/, swaps Aaron's own coordinates
for sample ones, adds Mojang's required disclaimer, a privacy note, page
title/description tags and icons, and writes the result to website/site/:

  index.html            the toolkit (all eleven tools, one page)
  farms.html            Farm Schematics            served at /farms
  world.html            World Viewer               served at /world
  <tool>.html x 11      one landing page per tool  served at /portals, /commands, ...
                        (search engines get a real page per tool; each opens the
                        toolkit on that tab)
  manifest.webmanifest  lets phones and desktops install the site as an app
  _headers              security headers Cloudflare Pages sends with each page (not served itself)
  sw.js                 service worker: the site keeps working offline
  favicon.svg, icons, preview.png, robots.txt, sitemap.xml

The original toolkit file is never changed.

Usage:
  python3 build_public.py                     # free address not chosen yet
  python3 build_public.py --url https://x.pages.dev   # adds link-preview image, canonical, sitemap, pretty links
  python3 build_public.py --out DIR           # write somewhere else (the desktop app's public build uses this)

Every replacement must match, and the output must not contain any of
PRIVATE_STRINGS, or the build stops without writing anything.
"""
import argparse
import base64
import hashlib
import html as H
import json
import re
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent / "bedrock-toolkit" / "Bedrock Toolkit.html"
OUT = HERE / "site"
ASSETS = HERE / "assets"

NAME = "Hotbar Tools"
TITLE = "Hotbar Tools: free tools for Minecraft Bedrock and Java"
# The site's address until the rename. It now only forwards visitors here (website/build_old_address.py),
# bringing their saved data along in the address; MOVE_IN below takes it in, but only from there.
OLD_URL = "https://bedrock-toolkit.pages.dev"
NEW_URL = "https://hotbar-tools.pages.dev"
DESCRIPTION = (
    "Free calculators and planners for Minecraft Bedrock and Java Edition: Nether portals and hubs, "
    "command and chat message builders, anvil and XP costs, villager trades, brewing, farms, ore heights, "
    "redstone, a city and maze generator, pixel art and map art from any picture, a 3D world viewer and a seed map. "
    "Works on phones and offline. Your saves stay on your device."
)
FARMS_DESCRIPTION = (
    "Block-by-block plans for Minecraft Bedrock: iron, mob and XP, pumpkin and melon and sugar cane farms, "
    "a fishing hut for enchanted books, redstone doors, item sorters, crafters and an elevator, and TNT weapons. "
    "Each plan has a layer-by-layer viewer, a material list and build notes."
)
WORLD_DESCRIPTION = (
    "Open your Minecraft Bedrock or Java world in the browser to see it from above and in 3D, measure distances, "
    "heights and areas, and try a generated city, maze or pixel art in it before you build. Your world never leaves your device."
)
DISCLAIMER = (
    "NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT."
)
THEME_COLOR = "#B4530A"
BG_COLOR = "#F3F1EC"

# Anything from Aaron's real world that must never reach the public copy.
PRIVATE_STRINGS = ["-337", "-331", "-272", "-374", "-395", "Secret base", "Creeper farm", "Aaron"]

SAMPLE_PORTALS = """// Sample portals for a first visit. They carry the Example tag until the player removes them.
const MY_PORTALS=[
  {name:'Home base',ow:{x:812,y:70,z:-1340},ne:null,example:true},
  {name:'Village',ow:{x:900,y:68,z:-1100},ne:null,example:true},
  {name:'Mesa outpost',ow:{x:2400,y:72,z:-900},ne:null,example:true}
];"""

# Input boxes that opened at Aaron's base, moved to the sample "Home base".
SAMPLE_INPUTS = {
    "px": "812", "py": "70", "pz": "-1340",
    "tpX": "812", "tpY": "70", "tpZ": "-1340",
    "fX1": "805", "fY1": "70", "fZ1": "-1345",
    "fX2": "820", "fY2": "75", "fZ2": "-1330",
}

# One landing page per tool. `tab` is the toolkit's tab id, `slug` the public address.
TOOLS = [
    dict(slug="portals", tab="portal", name="Portals", title="Nether portal calculator and hub planner",
         description="Work out where a Nether portal links to in Minecraft Bedrock, keep a map of your whole portal network, "
                     "plan a Nether hub with straight highways, and see how many blocks a Nether shortcut saves."),
    dict(slug="commands", tab="commands", name="Commands", title="Command generator for Minecraft Bedrock",
         description="Build Bedrock commands with the right syntax: /give, enchanted gear kits, /effect, colored chat messages and "
                     "titles with /tellraw and /titleraw, /tp, /summon, /fill, /locate, time, weather, game rules and XP.",
         features=[("Give item", "Any item, stack size and data value, with the Bedrock item name filled in for you."),
                   ("Enchanted gear", "A full set of enchanted armor, tools or weapons in one command."),
                   ("Chat & titles", "Colored and styled text for /tellraw, /titleraw and title timing, with a live preview."),
                   ("Effects, teleport, summon", "Potion effects with level and length, /tp to coordinates or players, mobs with names."),
                   ("Fill or clear area", "Fill, replace or hollow out a box of blocks, split into parts that fit Bedrock's limit."),
                   ("Find, time, weather, game rules, XP", "/locate for structures and biomes, /time, /weather, every game rule, and XP in levels or points.")]),
    dict(slug="anvil", tab="anvil", name="Anvil", title="Anvil and XP calculator",
         description="Find the cheapest order to combine enchanted books on an anvil in Minecraft Bedrock without hitting Too Expensive, "
                     "and turn XP levels into points, bottles o' enchanting and mob kills."),
    dict(slug="build", tab="build", name="Build", title="Build planner, block calculator, city generator and pixel art",
         description="Zone out a base on a map, count the blocks for walls, circles, spheres and domes, generate a whole city or maze from a seed, "
                     "turn any picture into pixel art or map art made of blocks, and get the raw materials for a build."),
    dict(slug="trades", tab="villagers", name="Trades", title="Villager trade checker",
         description="See whether a librarian's enchanted book price is a good deal in Minecraft Bedrock, and keep track of which "
                     "villager in your trading hall sells what."),
    dict(slug="brewing", tab="brewing", name="Brewing", title="Potion brewing planner",
         description="Every potion in Minecraft Bedrock with its ingredients, brewing steps in order and a shopping list, "
                     "including splash and lingering potions and Bedrock's durations."),
    dict(slug="farm-calculator", tab="farms", name="Farms", title="Farm output calculator",
         description="How much a crop farm or mob farm makes per hour in Minecraft Bedrock, worked out from Bedrock's growth and "
                     "drop rules, with links to block-by-block farm plans."),
    dict(slug="mining", tab="mining", name="Mining", title="Ore heights and where to dig",
         description="Where every ore spawns in Minecraft Bedrock, the best Y level for diamonds and other ores, "
                     "and which way to dig from where you stand."),
    dict(slug="combat", tab="combat", name="Combat", title="Weapon damage calculator and armor dye mixer",
         description="Compare weapons by damage per hit, hits to kill and time to kill under Bedrock's rules, mix leather armor "
                     "dyes in a cauldron in the right order, and see TNT weapon plans."),
    dict(slug="redstone", tab="redstone", name="Redstone", title="Redstone calculators and build plans",
         description="Comparator signal strengths for item sorters, hopper and storage math, redstone tick timing, furnace arrays, "
                     "and block-by-block redstone builds that work in Minecraft Bedrock."),
    dict(slug="seed-map", tab="world", name="World", title="Seed map, stronghold finder and world tools",
         description="A map of your Minecraft Bedrock world with portals, tunnels and slime chunks, a stronghold finder for eyes of ender, "
                     "a day and night clock, moon phases, beacon costs, spawn-proofing and ticking areas, plus a 3D world viewer."),
]

# Extra pages that live beside the toolkit (built from their own files).
PAGES = [("farms", "Farm and redstone schematics", FARMS_DESCRIPTION), ("world", "World Viewer", WORLD_DESCRIPTION)]

EXTRA_CSS = """
/* Public site: keyboard hint only where there is a keyboard; Mojang's disclaimer stays readable. */
@media (hover:none) and (pointer:coarse){.keys-hint{display:none}}
.disclaimer{font-weight:600;color:var(--ink)}
footer .fine + .fine{margin-top:8px}
.sitenav{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.85rem;margin-bottom:4px}
.sitenav a{color:var(--muted);text-decoration:none;font-weight:600}
.sitenav a:hover{color:var(--accent);text-decoration:underline}
"""

LANDING_CSS = """
/* Landing page */
a.btn{text-decoration:none;display:inline-flex;align-items:center;gap:6px}
.eyebrow a{color:var(--accent);text-decoration:none}
.eyebrow a:hover{text-decoration:underline}
.landing .brand{display:grid;grid-template-columns:auto minmax(0,1fr) auto}
.landing .toolbar{margin-left:0}
.landing main{display:grid;gap:18px}
.inside{margin:0;padding:0;list-style:none;display:grid;gap:10px}
.inside li{padding-left:16px;position:relative;max-width:78ch;font-size:.95rem}
.inside li::before{content:"";position:absolute;left:0;top:.55em;width:7px;height:7px;border-radius:2px;background:var(--accent)}
.inside li b{display:block}
.landing .lede{font-size:1.05rem}
.open-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:4px}
.disclaimer{font-weight:600;color:var(--ink)}
footer{margin-top:28px;padding-top:16px;border-top:1px solid var(--line);display:grid;gap:8px}
footer .fine{max-width:none}
.sitenav{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.85rem}
.sitenav a{color:var(--muted);text-decoration:none;font-weight:600}
.sitenav a:hover{color:var(--accent);text-decoration:underline}
.sitenav a[aria-current]{color:var(--accent)}
"""

FOOTER_EXTRA = (
    '\n    <p class="fine disclaimer">' + DISCLAIMER + '</p>'
    '\n    <p class="fine">Fan-made and free. No accounts and no cookies: everything you save stays in this '
    "browser on your device. Visits are counted anonymously with Cloudflare Web Analytics. "
    "Once the site has loaded it keeps working offline, and you can add it to your home screen or desktop like an app.</p>"
)

SW_REGISTER = ("<script>if('serviceWorker' in navigator&&location.protocol==='https:')"
               "addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').catch(()=>{});});</script>\n")

# Saved data moving over from the old address: build_old_address.py sends visitors here with their saved bt.*
# values in the address (#bt-move=...). This runs first on every page, before anything reads saved data, keeps
# only bt.* values this browser doesn't have yet, and only when the visit came from the old address. Then it
# puts back the part of the address after # that they had (like #brewing).
MOVE_IN = ("<script>(function(){var m=/^#bt-move=([^&]*)(?:&h=(.*))?$/.exec(location.hash);if(!m)return;"
           "if(document.referrer.indexOf('" + OLD_URL + "/')===0){try{var d=JSON.parse(decodeURIComponent(m[1]));"
           "for(var k in d)if(/^bt\\.[\\w.-]{1,60}$/.test(k)&&typeof d[k]==='string'&&localStorage.getItem(k)===null)"
           "localStorage.setItem(k,d[k]);}catch(e){}}"
           "history.replaceState(history.state,'',location.pathname+location.search+(m[2]?'#'+decodeURIComponent(m[2]):''));"
           "})();</script>\n")


def add_move_in(html, label):
    """Puts MOVE_IN straight after the page's <meta charset>, ahead of every other script."""
    m = re.search(r"<meta charset=\"?utf-?8\"?>\n?", html, re.I)
    if not m or m.start() > html.find("<script"):
        sys.exit(f"build stopped: {label} has no <meta charset> before its first script")
    return html[:m.end()] + ("" if m.group(0).endswith("\n") else "\n") + MOVE_IN + html[m.end():]


LOGO = ('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3Z"/>'
        '<path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg>')


def href(url, slug):
    """Address of a page: pretty on Cloudflare Pages, .html when the site has no address yet."""
    return slug if url else slug + ".html"


def head_tags(url, title=TITLE, description=DESCRIPTION, path=""):
    tags = [
        f"<title>{title}</title>",
        f'<meta name="description" content="{description}">',
        f'<meta name="theme-color" content="{THEME_COLOR}">',
        '<link rel="icon" href="favicon.svg" type="image/svg+xml">',
        '<link rel="apple-touch-icon" href="apple-touch-icon.png">',
        '<link rel="manifest" href="manifest.webmanifest">',
        f'<meta property="og:title" content="{title}">',
        f'<meta property="og:description" content="{description}">',
        '<meta property="og:type" content="website">',
        f'<meta property="og:site_name" content="{NAME}">',
    ]
    if url:
        tags += [
            f'<link rel="canonical" href="{url}/{path}">',
            f'<meta property="og:url" content="{url}/{path}">',
            f'<meta property="og:image" content="{url}/preview.png">',
            '<meta property="og:image:width" content="1200">',
            '<meta property="og:image:height" content="630">',
            '<meta name="twitter:card" content="summary_large_image">',
        ]
    else:
        tags.append('<meta name="twitter:card" content="summary">')
    return "\n".join(tags)


def replace_once(html, old, new, label):
    n = html.count(old)
    if n != 1:
        sys.exit(f"build stopped: expected 1 match for {label}, found {n}")
    return html.replace(old, new)


def replace_all(html, old, new, label, at_least=1):
    n = html.count(old)
    if n < at_least:
        sys.exit(f"build stopped: expected at least {at_least} match for {label}, found {n}")
    return html.replace(old, new)


def regex_once(html, pattern, repl, label, flags=0):
    out, n = re.subn(pattern, repl, html, count=0, flags=flags)
    if n != 1:
        sys.exit(f"build stopped: expected 1 match for {label}, found {n}")
    return out


def before_body_end(html, snippet, label):
    if html.count("</body>") != 1:
        sys.exit(f"build stopped: expected one </body> in {label}")
    return html.replace("</body>", snippet + "</body>")


def strip_tags(s):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", s)).strip()


def site_nav(url, current=None):
    """Links to every page, for footers. `current` marks the page we're on."""
    items = [("./", "All tools")] + [(href(url, t["slug"]), t["name"]) for t in TOOLS] + \
            [(href(url, "farms"), "Farm plans"), (href(url, "world"), "World Viewer")]
    links = []
    for h, label in items:
        cur = ' aria-current="page"' if current and h == current else ""
        links.append(f'<a href="{h}"{cur}>{label}</a>')
    return '<nav class="sitenav" aria-label="Pages on this site">' + " ".join(links) + "</nav>"


def toolkit_parts(html):
    """Bits of the toolkit the landing pages reuse, so they always match its look."""
    m = re.search(r'(<link rel="preconnect"[^>]*>\n<link rel="preconnect"[^>]*>\n<link href="https://fonts\.googleapis\.com[^>]*>)', html)
    if not m:
        sys.exit("build stopped: font links not found in the toolkit")
    fonts = m.group(1)
    m = re.search(r'<script>try\{var t=JSON\.parse\(localStorage\.getItem\("bt\.theme"\)\).*?</script>', html)
    if not m:
        sys.exit("build stopped: theme boot script not found in the toolkit")
    boot = m.group(0)
    i0 = html.index("<style>\n/* Layout:") + len("<style>\n")
    i1 = html.index("/* Portal result */", i0)
    css = html[i0:i1].rstrip() + "\n"
    if ":root{" not in css or ".pane{" not in css or ".brand{" not in css:
        sys.exit("build stopped: the toolkit's foundation CSS moved")
    m = re.search(r"/\* Theme button \*/\n(.*?)\n/\* On phones the long intro", html, re.S)
    if not m:
        sys.exit("build stopped: theme button script not found in the toolkit")
    theme_js = m.group(1)
    return dict(fonts=fonts, boot=boot, css=css, theme_js=theme_js)


def tool_features(html, tab):
    """Each card's heading and first hint on one tab, for the landing page's list."""
    m = re.search(r'<section id="panel-' + tab + r'"[^>]*>(.*?)(?=<section id="panel-|</main>)', html, re.S)
    if not m:
        sys.exit(f"build stopped: panel {tab} not found")
    out = []
    # The landing pages describe the Bedrock side: drop the Java-only text (class ed-j) the toolkit shows in Java mode.
    body = re.sub(r'<span class="ed-j">.*?</span>', "", m.group(1), flags=re.S)
    body = re.sub(r'<(p|li) class="[^"]*\bed-j\b[^"]*"[^>]*>.*?</\1>', "", body, flags=re.S)
    for h in re.finditer(r"<h2[^>]*>(.*?)</h2>(.*?)(?=<h2|$)", body, re.S):
        head = strip_tags(h.group(1))
        hint = re.search(r'<p class="hint[^"]*"[^>]*>(.*?)</p>', h.group(2), re.S)
        text = strip_tags(hint.group(1)) if hint else ""
        # keep the first sentence or two
        text = re.sub(r"^((?:[^.!?]|\.(?=\d))*[.!?](?:\s(?:[^.!?]|\.(?=\d))*[.!?])?).*$", r"\1", text).strip()
        if head and not any(head == o[0] for o in out):
            out.append((head, text))
    return out[:8]


def build_landing(url, tool, parts, toolkit_html):
    feats = tool.get("features") or tool_features(toolkit_html, tool["tab"])
    if not feats:
        sys.exit(f"build stopped: no features for {tool['slug']}")
    title = f"{tool['title']} · {NAME}"
    head = head_tags(url, title, tool["description"], tool["slug"] if url else tool["slug"] + ".html")
    items = "\n".join(f"        <li><b>{H.escape(h)}</b>{H.escape(t)}</li>" for h, t in feats)
    nav = site_nav(url, href(url, tool["slug"]))
    extra = ""
    if tool["tab"] == "farms":
        extra = f'<a class="btn ghost" href="{href(url, "farms")}">Block-by-block farm plans</a>'
    if tool["tab"] == "world":
        extra = f'<a class="btn ghost" href="{href(url, "world")}">Open the World Viewer</a>'
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
{head}
{parts['fonts']}
<style>
{parts['css']}{LANDING_CSS}</style>
</head>
<body class="landing">
{parts['boot']}
<div class="wrap">
  <header class="top">
    <div class="brand">
      <a class="mark" href="./" aria-label="Hotbar Tools home">{LOGO}</a>
      <div class="brand-text">
        <p class="eyebrow"><a href="./">← Hotbar Tools</a> · Fan-made · for Minecraft Bedrock Edition</p>
        <h1>{H.escape(tool['title'])}</h1>
      </div>
      <div class="toolbar"><button type="button" class="btn ghost icon" id="themeBtn" aria-label="Theme"></button></div>
    </div>
    <p class="lede">{H.escape(tool['description'])}</p>
    <div class="open-row">
      <a class="btn primary" href="./#{tool['tab']}">Open the {H.escape(tool['name'])} tools</a>
      {extra}
    </div>
  </header>
  <main>
    <section class="pane">
      <h2>What's on the {H.escape(tool['name'])} tab</h2>
      <ul class="inside">
{items}
      </ul>
    </section>
    <section class="pane">
      <h2>How the toolkit works</h2>
      <p class="hint">Eleven tools on one page, free, with no account. Everything runs in your browser: what you type and save stays on your device, and once the page has loaded it works offline too. Every rule follows Bedrock Edition unless you switch the toolkit to Java at the top; the two differ in portal linking, anvil costs, slime chunks, brewing times, damage, redstone and more.</p>
      <p class="hint">On a phone or tablet, open the site in your browser and choose <b>Add to Home Screen</b> to use it like an app.</p>
    </section>
  </main>
  <footer>
    {nav}
    <p class="fine disclaimer">{DISCLAIMER}</p>
    <p class="fine">Fan-made and free. No accounts and no cookies. Visits are counted anonymously with Cloudflare Web Analytics.</p>
  </footer>
</div>
<script>
const $=s=>document.querySelector(s);
{parts['theme_js']}
</script>
{SW_REGISTER}</body>
</html>
"""


def build_farms(url):
    src = SOURCE.parent / "Farm Schematics.html"
    if not src.exists():
        sys.exit("build stopped: the toolkit links to Farm Schematics.html but it isn't there")
    html = src.read_text(encoding="utf-8")
    head = head_tags(url, f"Farm and redstone schematics for Minecraft Bedrock · {NAME}", FARMS_DESCRIPTION, "farms")
    html = replace_once(html, "<title>Farm Schematics</title>", head, "farm page title")
    html = replace_all(html, 'href="Bedrock Toolkit.html"', 'href="./"', "farm page links back")
    # The page's own CSS comes first; a later </style> sits inside its print template.
    i = html.index("</style>")
    if i > html.index("<body"):
        sys.exit("build stopped: farm page has no <style> in its head")
    html = html[:i] + ".disclaimer{font-weight:600;color:var(--ink)}\n.sitenav{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.85rem}\n.sitenav a{color:var(--muted);text-decoration:none;font-weight:600}\n.sitenav a:hover{color:var(--accent);text-decoration:underline}\n" + html[i:]
    html = replace_once(html, "</main>\n<script>",
                        "  <footer>\n    " + site_nav(url, href(url, "farms")) + '\n    <p class="fine disclaimer">' + DISCLAIMER + "</p>\n  </footer>\n</main>\n<script>",
                        "farm page footer")
    html = before_body_end(html, SW_REGISTER, "farm page")
    return html


def build_world(url):
    src = SOURCE.parent / "World Viewer.html"
    if not src.exists():
        sys.exit("build stopped: the toolkit links to World Viewer.html but it isn't there")
    html = src.read_text(encoding="utf-8")
    head = head_tags(url, f"World Viewer for Minecraft Bedrock and Java worlds · {NAME}", WORLD_DESCRIPTION, "world")
    html = replace_once(html, "<title>World Viewer</title>", head, "world page title")
    html = replace_all(html, 'href="Bedrock Toolkit.html"', 'href="./"', "world page links back")
    html = replace_once(html, ' · Minecraft · <span class="ed-b">Bedrock Edition</span><span class="ed-j">Java Edition</span></p>',
                        ' · Fan-made · for Minecraft <span class="ed-b">Bedrock Edition</span><span class="ed-j">Java Edition</span></p>', "world page eyebrow")
    i = html.index("</style>")
    if i > html.index("</head>"):
        sys.exit("build stopped: world page has no <style> in its head")
    html = html[:i] + ".disclaimer{font-weight:600;color:var(--ink)}\nfooter .fine + .fine{margin-top:8px}\n.sitenav{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.85rem}\n.sitenav a{color:var(--muted);text-decoration:none;font-weight:600}\n.sitenav a:hover{color:var(--accent);text-decoration:underline}\n" + html[i:]
    html = replace_once(html, "\n  </footer>\n</main>", FOOTER_EXTRA + "\n    " + site_nav(url, href(url, "world")) + "\n  </footer>\n</main>", "world page footer")
    html = before_body_end(html, SW_REGISTER, "world page")
    return html


# ---------- security headers (Cloudflare Pages reads website/site/_headers) ----------
# Each page gets a Content-Security-Policy that lets only its own inline scripts run (by their sha256), so text
# that ever slipped into the page as HTML still couldn't run code. Outside it only allows Google Fonts and
# Cloudflare's own analytics beacon. Rules can't be shared between pages: Pages joins the values of every rule
# that matches a path, and two policies would both have to pass, so each page path gets its own rule.
INLINE_SCRIPT = re.compile(r"<script\b(?![^>]*\bsrc=)[^>]*>(.*?)</script>", re.S | re.I)
CSP = [
    ("default-src", "'self'"),
    ("script-src", "'self' https://static.cloudflareinsights.com"),
    ("style-src", "'self' 'unsafe-inline' https://fonts.googleapis.com"),
    ("font-src", "'self' https://fonts.gstatic.com"),
    ("img-src", "'self' data: blob:"),
    ("connect-src", "'self' https://cloudflareinsights.com"),
    ("worker-src", "'self' blob:"),
    ("frame-src", "'self'"),
    ("frame-ancestors", "'self'"),
    ("object-src", "'none'"),
    ("base-uri", "'self'"),
    ("form-action", "'self'"),
    ("manifest-src", "'self'"),
]
SITE_HEADERS = [  # for every file
    ("X-Frame-Options", "SAMEORIGIN"),
    ("X-Content-Type-Options", "nosniff"),
    ("Referrer-Policy", "strict-origin-when-cross-origin"),
    ("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=()"),
    ("Strict-Transport-Security", "max-age=31536000; includeSubDomains"),
]


def script_hashes(html):
    return sorted({"'sha256-" + base64.b64encode(hashlib.sha256(m.group(1).encode("utf-8")).digest()).decode() + "'"
                   for m in INLINE_SCRIPT.finditer(html)})


def csp_for(html):
    return "; ".join(f"{k} {v} {' '.join(script_hashes(html))}".rstrip() if k == "script-src" else f"{k} {v}" for k, v in CSP)


def headers_file(pages):
    out = ["# Written by build_public.py. Security headers for Cloudflare Pages; see the notes in the script.", "/*"]
    out += [f"  {k}: {v}" for k, v in SITE_HEADERS]
    for page, text in pages.items():
        if not text:
            continue
        stem = page[:-5]
        paths = ["/", "/index.html"] if stem == "index" else [f"/{stem}", f"/{page}"]
        line = f"  Content-Security-Policy: {csp_for(text)}"
        if len(line) > 2000:
            sys.exit(f"build stopped: the security policy for {page} is longer than Cloudflare's 2,000 characters a line")
        for path_ in paths:
            out += ["", path_, line]
    return "\n".join(out) + "\n"


def service_worker(version, precache):
    return """/* Hotbar Tools service worker, written by build_public.py. Keeps the site working offline:
   pages and files come from the network when it's there (so updates show up straight away) and from the
   cache when it isn't. Fonts are kept once and reused. */
const VERSION='%s';
const FONTS='bt-fonts';
const PRECACHE=%s;
async function clean(r){ if(!r.redirected) return r; return new Response(await r.arrayBuffer(),{status:200,statusText:'OK',headers:r.headers}); }
self.addEventListener('install',e=>{ e.waitUntil((async()=>{
  const c=await caches.open(VERSION);
  await Promise.all(PRECACHE.map(async u=>{ try{ const r=await fetch(u,{cache:'no-cache'}); if(r.ok) await c.put(u,await clean(r)); }catch(err){} }));
  await self.skipWaiting();
})()); });
self.addEventListener('activate',e=>{ e.waitUntil((async()=>{
  for(const k of await caches.keys()) if(k!==VERSION&&k!==FONTS) await caches.delete(k);
  await self.clients.claim();
})()); });
self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET') return;
  const u=new URL(req.url);
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith((async()=>{ const c=await caches.open(FONTS); const hit=await c.match(req); if(hit) return hit;
      try{ const r=await fetch(req); if(r.ok) c.put(req,r.clone()); return r; }catch(err){ return Response.error(); } })());
    return;
  }
  if(u.origin!==self.location.origin) return;
  e.respondWith((async()=>{ const c=await caches.open(VERSION);
    try{ const r=await fetch(req); if(r.ok&&r.type==='basic') c.put(req,await clean(r.clone())); return r; }
    catch(err){ const hit=await c.match(req,{ignoreSearch:true}); if(hit) return hit;
      if(req.mode==='navigate'){ const home=await c.match('./'); if(home) return home; }
      return Response.error(); } })());
});
""" % (version, json.dumps(precache))


def manifest():
    return json.dumps({
        "name": NAME, "short_name": NAME, "description": DESCRIPTION,
        "start_url": "./", "scope": "./", "display": "standalone", "orientation": "any",
        "background_color": BG_COLOR, "theme_color": THEME_COLOR, "lang": "en",
        "icons": [
            {"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
        ],
    }, indent=1)


def build(url):
    html = SOURCE.read_text(encoding="utf-8")
    parts = toolkit_parts(html)

    html = regex_once(html, r"// Aaron's world\.[^\n]*\nconst MY_PORTALS=\[.*?\n\];",
                      SAMPLE_PORTALS.replace("\\", "\\\\"), "default portal list", re.S)
    # Samples load only on a first visit, so "Remove the examples" sticks after a reload.
    html = replace_once(html, "if(!portals.some(p=>!p.example)) portals=JAVA?[]:MY_PORTALS.map(normPortal); // your Bedrock portals don't belong in a Java world",
                        "if(!Array.isArray(store('bt.portals'))) portals=MY_PORTALS.map(normPortal);",
                        "first-visit portal check")
    for box, value in SAMPLE_INPUTS.items():
        html = regex_once(html, r'(<input id="' + box + r'"[^>]*?value=")[^"]*"',
                          r"\g<1>" + value + '"', f"input #{box}")

    html = replace_once(html, f"<title>{NAME}</title>", head_tags(url), "page title")
    html = replace_once(html, '<meta name="claude:viewport-fit-sides" content="cover">\n', "",
                        "viewport-fit meta")
    html = replace_once(html, '<p class="eyebrow">Minecraft · <span class="ed-b">Bedrock</span><span class="ed-j">Java</span> Edition</p>',
                        '<p class="eyebrow">Fan-made · for Minecraft <span class="ed-b">Bedrock</span><span class="ed-j">Java</span> Edition</p>', "eyebrow")
    html = replace_once(html, "Press 1 to 9, 0 and - to switch tools, or / to search.",
                        '<span class="keys-hint">Press 1 to 9, 0 and - to switch tools, or / to search.</span>',
                        "keyboard hint")
    html = replace_once(html, '</style>\n\n<div class="wrap shell">', EXTRA_CSS + '</style>\n\n<div class="wrap shell">',
                        "public CSS")
    html = regex_once(html, r'(<footer>\s*<p class="fine">.*?</p>)', r"\g<1>" + FOOTER_EXTRA.replace("\\", "\\\\"),
                      "footer", re.S)
    html = replace_once(html, "\n  </footer>\n</div>", "\n    " + site_nav(url) + "\n  </footer>\n</div>", "footer nav")

    # The toolkit file opens with a viewer wrapper (<html><head>...</head><body>), so its title, tags,
    # fonts and CSS sit after <body>. Search engines ignore a canonical tag there: end the head after them.
    if html.startswith("<!doctype html><html><head>") and html.count("</head><body>\n") == 1:
        html = html.replace("<html><head>", '<html lang="en"><head>', 1).replace("</head><body>\n", "", 1)
        html = replace_once(html, '</style>\n\n<div class="wrap shell">', '</style>\n</head>\n<body>\n\n<div class="wrap shell">',
                            "end of head")
    head_end = html.find("</head>")
    for tag in ("<title>", '<meta name="description"', '<meta property="og:title"', '<link rel="manifest"'):
        if not 0 <= html.find(tag) < head_end:
            sys.exit(f"build stopped: {tag} is not inside <head>")
    html = before_body_end(html, SW_REGISTER, "toolkit")

    farms = None
    if "Farm%20Schematics.html" in html:
        # On the web the farm page is farms.html (served at /farms), so links have no spaces in them.
        html = html.replace("Farm%20Schematics.html", href(url, "farms"))
        html = regex_once(html, r'\n\s*<p class="fine">Keep Farm Schematics\.html in the same folder[^<]*</p>', "",
                          "keep-in-same-folder note")
        farms = build_farms(url)
        # The "this viewer can't open other files" note only runs inside the Claude app; drop it if present.
        html = re.sub(r"/\* Inside a file viewer .*?attached in the Claude chat\.'; \}\)\);\n", "", html, count=1, flags=re.S)

    world = None
    if "World%20Viewer.html" in html:
        # On the web the World Viewer is world.html (served at /world).
        html = html.replace("World%20Viewer.html", href(url, "world"))
        html = regex_once(html, r'\n\s*<p class="fine wv-keep">[^<]*</p>', "", "World Viewer same-folder note")
        world = build_world(url)

    landings = {t["slug"] + ".html": build_landing(url, t, parts, html) for t in TOOLS}

    pages = {"index.html": html, "farms.html": farms, "world.html": world, **landings}
    pages = {page: add_move_in(text, page) if text else text for page, text in pages.items()}
    for page, text in pages.items():
        leaks = [s for s in PRIVATE_STRINGS if text and s.lower() in text.lower()]
        if leaks:
            sys.exit(f"build stopped: private data still in {page}: {leaks}")

    if OUT.exists():
        if any(OUT.iterdir()) and not (OUT / "index.html").exists():
            sys.exit(f"build stopped: {OUT} has files but no index.html, so it isn't an old build; pick an empty folder")
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    digest = hashlib.sha1()
    for page, text in pages.items():
        if text:
            (OUT / page).write_text(text, encoding="utf-8")
            digest.update(text.encode("utf-8"))
    for name in ("favicon.svg", "preview.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"):
        shutil.copy(ASSETS / name, OUT / name)
    (OUT / "manifest.webmanifest").write_text(manifest() + "\n", encoding="utf-8")
    (OUT / "_headers").write_text(headers_file(pages), encoding="utf-8")
    precache = ["./", "favicon.svg", "manifest.webmanifest", "icon-192.png"]
    if farms:
        precache.append(href(url, "farms"))
    if world:
        precache.append(href(url, "world"))
    (OUT / "sw.js").write_text(service_worker("bt-" + digest.hexdigest()[:10], precache), encoding="utf-8")
    robots = "User-agent: *\nAllow: /\n"
    if url:
        robots += f"Sitemap: {url}/sitemap.xml\n"
        locs = [f"{url}/"] + [f"{url}/{t['slug']}" for t in TOOLS]
        if farms:
            locs.append(f"{url}/farms")
        if world:
            locs.append(f"{url}/world")
        (OUT / "sitemap.xml").write_text(
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + "".join(f"  <url><loc>{loc}</loc></url>\n" for loc in locs)
            + "</urlset>\n", encoding="utf-8")
    (OUT / "robots.txt").write_text(robots, encoding="utf-8")
    print(f"built {OUT} from {SOURCE.name} ({len(html):,} bytes), {len(landings)} tool pages, offline cache {digest.hexdigest()[:10]}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", help="the site's address, like https://hotbar-tools.pages.dev")
    ap.add_argument("--out", help="folder to write to instead of website/site/")
    args = ap.parse_args()
    if args.out:
        OUT = Path(args.out).resolve()
    url = args.url.rstrip("/") if args.url else None
    if url == OLD_URL:
        # Older notes and scheduled tasks still say the old address; the site's links must name the new one.
        url = NEW_URL
        print(f"the site moved to {NEW_URL} (called Hotbar Tools now), building for that address")
    build(url)
