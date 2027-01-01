"""Builds what the site's old address shows now that the site is Hotbar Tools.

Until 2027-01-01 the public site was "Bedrock Toolkit" at https://bedrock-toolkit.pages.dev (Cloudflare Pages
project bedrock-toolkit). It is now Hotbar Tools at https://hotbar-tools.pages.dev (project hotbar-tools). The old
address keeps working: every page there forwards to the same page at the new address, and brings along what the
visitor saved (their bt.* values, which a browser keeps per address, so they'd otherwise be stranded):

  <page>.html   one forwarding page for each page of the site (index, farms, world, the tool pages). It reads
                the visitor's saved bt.* values and opens the new address with them after #bt-move=; MOVE_IN in
                build_public.py takes them in there. Too much to fit in an address (over ~1.5 MB): it offers a
                backup file instead, which "Restore a backup" on the new site reads. No saved data: it just goes.
                Without JavaScript, a plain redirect. Search engines get a canonical link to the new page.
                Any other path shows index.html (Pages does that when a site has no 404.html), so it goes home.
  sw.js         replaces the old offline service worker: empties its caches and removes itself, so browsers
                that installed the old site stop showing their stored copy.
  _headers      security headers; the referrer is sent as the bare origin, which MOVE_IN checks.
  favicon.svg, robots.txt

Usage:
  python3 build_old_address.py        # writes website/old-address/ from the pages in website/site/

Deployed by hand once (it never needs to change: every address the old site had is covered), for example:
  npx wrangler pages deploy website/old-address --project-name=bedrock-toolkit --branch=main
"""
import base64
import hashlib
import html as H
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = HERE / "site"
OUT = HERE / "old-address"
ASSETS = HERE / "assets"
sys.path.insert(0, str(HERE))
from build_public import NAME, OLD_URL, LOGO, THEME_COLOR, BG_COLOR  # noqa: E402

NEW_URL = "https://hotbar-tools.pages.dev"
OLD_NAME = "Bedrock Toolkit"
LIMIT = 1_500_000  # characters of saved data that still fit in an address in every current browser

SCRIPT = """(function(){
var to=%s, d={}, n=0;
try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('bt.')===0){d[k]=localStorage.getItem(k);n++;}}}catch(e){}
var h=location.hash.slice(1), url=to+location.search, go=document.getElementById('go');
if(n){var s=encodeURIComponent(JSON.stringify(d));
  if(s.length>%d){
    document.getElementById('msg').textContent='You have a lot saved here, too much to bring along by itself. Save it to a file first, then press Restore a backup at the top of %s.';
    var b=document.getElementById('save'); b.hidden=false;
    b.addEventListener('click',function(){
      var blob=new Blob([JSON.stringify({app:'bedrock-toolkit',kind:'everything',version:1,saved:new Date().toISOString(),data:d},null,1)],{type:'application/json'});
      var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='hotbar-tools-backup-'+new Date().toISOString().slice(0,10)+'.json';
      document.body.appendChild(a); a.click(); a.remove();
    });
    go.href=url+(h?'#'+h:''); return;
  }
  url+='#bt-move='+s+(h?'&h='+encodeURIComponent(h):'');
}else if(h) url+='#'+h;
go.href=url; location.replace(url);
})();"""

CSS = """:root{color-scheme:light dark;--bg:%s;--ink:#17191D;--muted:#5E646D;--accent:%s;--on-accent:#fff;--card:#fff;--line:#DAD6CD}
@media (prefers-color-scheme:dark){:root{--bg:#0F1216;--ink:#ECEEF1;--muted:#A3AAB4;--accent:#E0963A;--on-accent:#17191D;--card:#181C22;--line:#2A3039}}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--ink);font:17px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;padding:24px}
main{max-width:34rem;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:32px}
.mark{width:56px;height:56px;border-radius:16px;background:linear-gradient(145deg,#B4530A,#E0963A);display:grid;place-items:center}
.mark svg{width:34px;height:34px;fill:none;stroke:#fff;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}
h1{font-size:1.6rem;line-height:1.2;margin:18px 0 8px}
p{margin:0 0 16px;color:var(--muted)}
.btns{display:flex;flex-wrap:wrap;gap:10px;margin:22px 0 0}
.btn{display:inline-block;font:inherit;font-weight:600;padding:10px 18px;border-radius:999px;border:2px solid var(--accent);background:var(--accent);color:var(--on-accent);text-decoration:none;cursor:pointer}
.btn.ghost{background:transparent;color:var(--accent)}
.btn:focus-visible{outline:3px solid var(--ink);outline-offset:2px}
[hidden]{display:none!important}
""" % (BG_COLOR, THEME_COLOR)


def target(page):
    stem = page[:-5]
    return f"{NEW_URL}/" if stem == "index" else f"{NEW_URL}/{stem}"


def forward_page(page):
    to = target(page)
    script = SCRIPT % (repr(to), LIMIT, NAME)
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{OLD_NAME} is now {NAME}</title>
<meta name="description" content="{OLD_NAME} has a new name and address: {NAME}, at {NEW_URL.split('//')[1]}.">
<meta name="robots" content="noindex">
<meta name="theme-color" content="{THEME_COLOR}">
<link rel="canonical" href="{to}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<noscript><meta http-equiv="refresh" content="0; url={to}"></noscript>
<style>
{CSS}</style>
</head>
<body>
<main>
  <div class="mark">{LOGO}</div>
  <h1>{OLD_NAME} is now {NAME}</h1>
  <p>Same free tools, with a new name and a new address. <span id="msg">Taking you there now, along with everything you saved here.</span></p>
  <div class="btns">
    <a class="btn" id="go" href="{H.escape(to)}">Go to {NAME}</a>
    <button type="button" class="btn ghost" id="save" hidden>Save my data to a file</button>
  </div>
</main>
<script>{script}</script>
</body>
</html>
""", script


RETIRE_SW = """/* The old Bedrock Toolkit offline copy. The site is now Hotbar Tools at %s: this empties the old
   offline caches, removes itself and reloads open pages, which then forward to the new address. */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>{ e.waitUntil((async()=>{
  for(const k of await caches.keys()) await caches.delete(k);
  await self.clients.claim();
  await self.registration.unregister();
  for(const c of await self.clients.matchAll({type:'window'})){ try{ c.navigate(c.url); }catch(err){} }
})()); });
""" % NEW_URL


def main():
    pages = sorted(p.name for p in SITE.glob("*.html"))
    if "index.html" not in pages or len(pages) < 3:
        sys.exit("build stopped: website/site/ doesn't look built; run build_public.py --url first")
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    hashes = set()
    for page in pages:
        text, script = forward_page(page)
        (OUT / page).write_text(text, encoding="utf-8")
        hashes.add("'sha256-" + base64.b64encode(hashlib.sha256(script.encode("utf-8")).digest()).decode() + "'")
    csp = ("default-src 'none'; script-src " + " ".join(sorted(hashes)) + "; style-src 'unsafe-inline'; img-src 'self'; "
           "base-uri 'none'; form-action 'none'; frame-ancestors 'none'; worker-src 'self'")
    if len(csp) > 1900:
        sys.exit("build stopped: the security policy is longer than Cloudflare's 2,000 characters a line")
    (OUT / "_headers").write_text(
        "# Written by build_old_address.py. The old address only forwards to " + NEW_URL + ".\n"
        "/*\n"
        "  X-Frame-Options: DENY\n"
        "  X-Content-Type-Options: nosniff\n"
        "  Referrer-Policy: origin\n"
        "  Strict-Transport-Security: max-age=31536000; includeSubDomains\n"
        "  Content-Security-Policy: " + csp + "\n"
        "/sw.js\n"
        "  Cache-Control: no-cache\n", encoding="utf-8")
    (OUT / "sw.js").write_text(RETIRE_SW, encoding="utf-8")
    (OUT / "robots.txt").write_text("User-agent: *\nAllow: /\n", encoding="utf-8")
    shutil.copy(ASSETS / "favicon.svg", OUT / "favicon.svg")
    print(f"built {OUT}: {len(pages)} forwarding pages from {OLD_URL} to {NEW_URL}")


if __name__ == "__main__":
    main()
