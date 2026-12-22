# Bedrock Toolkit desktop app

The toolkit, Farm Schematics and the World Viewer as a Windows app: a desktop and Start menu
icon, its own window, and no internet needed. It is the same pages as before, wrapped in
[Electron](https://www.electronjs.org/).

## Two copies

| | Your copy | Shareable copy |
|---|---|---|
| Name in Windows | **My Bedrock Toolkit** | **Bedrock Toolkit** |
| Installer | `My-Bedrock-Toolkit-Setup-<version>.exe` | `Bedrock-Toolkit-Setup-<version>.exe` |
| Pages | `bedrock-toolkit/*.html` as they are, with your real portals | the public website pages from `website/build_public.py`, sample portals |
| Saved data | `%APPDATA%\My Bedrock Toolkit` | `%APPDATA%\Bedrock Toolkit` |
| Page updates | uses a newer copy from your Downloads folder automatically | built in only |

Your copy holds your base coordinates. Keep it to yourself; give friends the shareable copy.
`scripts/stage.js` and `test/smoke.js` both stop if any of `PRIVATE_STRINGS` from
`website/build_public.py` shows up in the shareable copy.

## Getting it

Each push to `main` that changes the pages or the app (and each run started by hand from the
Actions tab) builds both copies on a Windows machine, tests the packaged apps, and publishes
them on this repository's **Releases** page. Download the `Setup` .exe and run it: it installs
for your Windows user only (no admin), adds a desktop and Start menu icon, and opens the app.

The app isn't code-signed, so Windows SmartScreen may say "Windows protected your PC". Click
**More info**, then **Run anyway**. The `-windows.zip` files run without installing.

## What the app adds

- **Bedrock or Java.** The first time it starts, the app asks which edition you play and opens
  the toolkit set up for it (commands, portal rules, slime chunks, damage, farm speeds,
  downloads). Switch any time with the Bedrock / Java switch at the top of the toolkit or the
  **Edition** menu. Tick *Ask me every time the app starts* (or Edition > Ask which edition
  when the app starts) to see the start screen on every launch. Each edition keeps its own
  portals, places and saved commands.
- Opens on the toolkit; Farm Schematics and World Viewer links work as on the website, and
  the city generator's "open in World Viewer" opens a second window with the layout.
- Fonts are built in (`fonts/`, SIL Open Font License), so it looks right offline.
- Links to other sites (minecraft.wiki, Chunkbase) open in your normal browser.
- Downloads get a Save dialog. A behavior pack (.mcpack) can go straight into Minecraft:
  "Open in Minecraft" saves it to Downloads and opens it, and Minecraft imports it. A Java
  data pack (`*-datapack.zip`) can go straight into a world: "Pick a world…" opens
  `.minecraft\saves`, and the pack lands in that world's `datapacks` folder.
- Right-click menu (copy, paste, copy link, copy picture) and remembered window size, zoom
  and theme. The page's theme button also turns the window frame light or dark.
- Menu bar (press **Alt**): File (new window, back up everything, restore a backup, page
  updates), Go (every tool, Ctrl+1 to Ctrl+9; Farm Schematics Ctrl+Shift+F; World Viewer
  Ctrl+Shift+O), Edition (Bedrock, Java, ask at start, show the start screen), View (zoom,
  full screen), Help (website, newest version, about).
- Right-click the taskbar icon to open the Bedrock or Java tools, or jump straight to Portals,
  Commands, Farm Schematics or the World Viewer.
- Only one copy of the app runs at a time; opening it again brings the window forward.

### Page updates (your copy)

The weekly update writes the newest `Bedrock Toolkit.html`, `Farm Schematics.html` and
`World Viewer.html` to your Downloads folder. Your copy of the app checks there each time it
opens a page and uses that file when it is newer than the app's own copy (and really is that
page), so the app stays current without reinstalling. **File > Page updates** switches this to
"only built-in pages" or to another folder, and **Help > About** says which copies are in use.

### Moving your saved data in

The app keeps its own saved data, separate from your browser's. To bring over maps, saved
commands and settings: in the browser, World tab > **Back up everything**; in the app,
**File > Restore a backup** (or the same button on the World tab). Your portals are already in
your copy of the app.

## Building it yourself

Needs Node 22 and Python 3.

```sh
cd app
npm ci
npm start                 # run your copy from source
npm run start:public      # run the shareable copy from source
npm test                  # smoke test the staged copy (Linux without a screen: xvfb-run -a npm test)
npm run dist:personal     # Windows installer + zip in dist/personal/ (on Windows; on Linux only the zip builds without wine)
npm run dist:public       # same for the shareable copy, in dist/public/
```

`scripts/stage.js` copies the pages for one copy into `stage/` (ignored by git).
`scripts/fetch_fonts.py` refreshes the bundled fonts.

## Files

```
src/main.js                  the app: serves the pages at bt://toolkit/, windows, menus, downloads, updates
src/preload.js               tells the app which theme and edition the page picked; lets the start screen save "ask every time"
pages/edition.html           the Bedrock / Java start screen (copied into both builds)
scripts/stage.js             gets the pages ready for the personal or public build
scripts/fetch_fonts.py       downloads the three fonts into fonts/
fonts/                       Bricolage Grotesque, Manrope, JetBrains Mono (+ OFL.txt)
electron-builder.config.js   installer settings
test/smoke.js                starts the app and checks 47 things (45 for the shareable copy), used by the Windows build too
```
