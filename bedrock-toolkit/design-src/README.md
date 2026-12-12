# Design source (redesign of 2026-11-10)

The look shared by the toolkit, Farm Schematics, the World Viewer and the public site lives here. It is original work: no Mojang art, fonts or textures.

- `tokens.py`: the color tokens (LIGHT / DARK dicts), fonts (Bricolage Grotesque display, Manrope body, JetBrains Mono), radii, the hover cursor (`CURSOR_SVG`, an original "map marker" arrow, used as `--cur-point` on everything clickable), the Google Fonts link, the early theme script (`THEME_BOOT`, reads `bt.theme` before paint), the theme button markup and script (`THEME_BTN`, `THEME_JS`: auto -> light -> dark, saved as JSON in localStorage `bt.theme`, shared by all pages).
- `icons.py`: the 11 tool-rail line icons (`ICONS`, inlined as an SVG sprite `#i-<tab>`) and the cube `LOGO`.
- `foundation.css`: the toolkit's app-shell CSS (tokens placeholder `/*TOKENS*/`, header, search box, tool rail `.hotbar`, cards `.pane`, inputs, buttons). Its first line must stay `/* Layout:` because `world-viewer-src/build_wv.py` and `website/build_public.py` look for it; the latter also slices everything up to `/* Portal result */` into the landing pages.
- `apply_toolkit.py`, `apply_chat.py`, `apply_farm.py`, `apply_wv.py`: the one-off transforms that were run on 2026-11-10 (they refuse to run twice). Kept so the change is readable; to change the look now, edit the built-in CSS in the toolkit (`Bedrock Toolkit.html`, the `<style>` block up to `/* Portal result */`), `farm-schematics-src/base.css` + `style.css`, and `world-viewer-src/wv-template.html` (which also copies the toolkit CSS at build time).

Light: copper `#B4530A` on warm stone `#F3F1EC`. Dark: amber `#F2B544` on slate `#0F1216`. Radii `--r` 10px, `--r-sm` 7px, `--r-lg` 14px. Tool rail on the left from 1000px wide, a sticky chip strip on phones. Cards have a short accent bar before their first heading.
