# Toolkit additions

`sync_toolkit.py` copies these into `../Bedrock Toolkit.html` between marker comments, so running it again only refreshes them:

- `gen.css` -> `/* BT-GEN-CSS:START */ ... END */` (end of the main style block)
- `gen-pane.html` -> `<!-- BT-GEN:START -->` (the city and maze generator, Build tab, above Raw materials)
- the World Viewer card (`WV_CARD` in the script) -> `<!-- BT-WV:START -->` (top of the World tab)
- `../shared-src/*.js` -> `<!-- BT-SHARED:START -->` and `gen-ui.js` -> `<!-- BT-GEN-JS:START -->` (before `</body></html>`)
- `pixel.css` -> `/* BT-PIX-CSS:START */`, `pixel-pane.html` -> `<!-- BT-PIX:START -->` (Pixel art and map art, Build tab, above Raw materials), `pixel-ui.js` -> `<!-- BT-PIX-JS:START -->`.
- `../shared-src/popout.js` -> `<!-- BT-POP-JS:START -->` (last script: pop-out buttons on every card, and the one-card widget mode), with a one-line boot script `<!-- BT-POP-BOOT:START -->` just before `<title>` that keeps a pop-out window blank until its card is picked.
- once only: the "Make a city or maze here" button in the zone editor, and tool search words.

`gen-ui.js` uses the toolkit's own helpers (`$`, `store`, `showTab`, `matLines`, `renderMats`, `zipStore`...). Its settings are saved as `bt.gen`. "Open in World Viewer" stores the layout in `localStorage` `bt.layouts` (newest 6) and opens `World Viewer.html#layout=ID`; "Download layout file" is the fallback when storage is full or the browser keeps file pages apart.

Run: `python3 sync_toolkit.py` (or give it another path to the toolkit file). Back the toolkit up first.

`pixel-ui.js` (2026-11-10): turns a picture into blocks. Lab (CIE76) nearest color with optional Floyd-Steinberg dithering, block colors from `BTX.tex()` averages (side faces for walls, tops for floors) or the published map palette for map art, `/fill` run commands split into 64-column parts, a `.mcpack`, materials into Raw materials, and "Open in World Viewer" through `LGEN.makeLayout` and `bt.layouts`. Settings `bt.pixel`.

Redesign of 2026-11-10 (see `../design-src/README.md`): the toolkit's CSS starts with the app shell (tokens, header, tool rail, cards) and the page wrapper is `<div class="wrap shell">`; `sync_toolkit.py`, `../world-viewer-src/build_wv.py` and `../../website/build_public.py` all anchor on `</style>\n\n<div class="wrap shell">`. The theme button (`#themeBtn`, `bt.theme`) and the "Chat & titles" command builder (`/tellraw`, `/titleraw`, `/title times`, Bedrock § codes) were added straight into the toolkit by the apply scripts, not as synced blocks.
