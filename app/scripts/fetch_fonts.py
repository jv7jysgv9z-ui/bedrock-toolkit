"""Downloads the three web fonts the pages use (Bricolage Grotesque, Manrope, JetBrains Mono)
into app/fonts/, so the desktop app looks right with no internet.

The pages ask Google Fonts for one stylesheet. This saves that stylesheet as fonts.css with
every font file pointing at a local copy. All three fonts are under the SIL Open Font
License (see fonts/OFL.txt), which allows bundling them in an app.

Run it again only to pick up font updates:  python3 app/scripts/fetch_fonts.py
"""
import re
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "fonts"
CSS_URL = ("https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800"
           "&family=Manrope:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap")
# Google sends woff2 files to current Chrome; Electron is Chrome.
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    css = get(CSS_URL).decode("utf-8")
    names = {}

    def local(m):
        url = m.group(1)
        if url not in names:
            family = re.findall(r"font-family: '([^']+)'", css[:css.find(url)])[-1]
            names[url] = family.lower().replace(" ", "-") + "-" + str(sum(1 for n in names.values() if n.startswith(family.lower().replace(" ", "-")))) + ".woff2"
            (OUT / names[url]).write_bytes(get(url))
        return "url(" + names[url] + ")"

    css = re.sub(r"url\((https://fonts\.gstatic\.com/[^)]+)\)", local, css)
    (OUT / "fonts.css").write_text("/* Local copy of the Google Fonts stylesheet, made by app/scripts/fetch_fonts.py */\n" + css, encoding="utf-8")
    print(f"saved fonts.css and {len(names)} font files to {OUT}")


if __name__ == "__main__":
    main()
