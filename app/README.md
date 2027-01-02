# Hotbar Tools desktop app

The toolkit, Farm Schematics and the World Viewer as a Windows app: a desktop and Start menu
icon, its own window, and no internet needed. It is the same pages as before, wrapped in
[Electron](https://www.electronjs.org/).

## Two copies

| | Your copy | Shareable copy |
|---|---|---|
| Name in Windows | **My Hotbar Tools** | **Hotbar Tools** |
| Installer | `My-Hotbar-Tools-Setup-<version>.exe` | `Hotbar-Tools-Setup-<version>.exe` |
| Pages | `bedrock-toolkit/*.html` as they are, with your real portals | the public website pages from `website/build_public.py`, sample portals |
| Saved data | `%APPDATA%\My Bedrock Toolkit` | `%APPDATA%\Bedrock Toolkit` |
| Page updates | the newest `bedrock-toolkit/*.html` from the repo's `main` (or a newer copy in Downloads) | the newest website pages from the repo's `main` (`website/site/`) |
| App updates | `personal.yml` in the newest release | `latest.yml` in the newest release |

The app was called Bedrock Toolkit until January 2027. Copies installed back then update to Hotbar Tools by
themselves: the app id (`dev.bedrocktoolkit.personal` / `dev.bedrocktoolkit.app`), the program file
(`My-Bedrock-Toolkit.exe` / `Bedrock-Toolkit.exe`, so its install folder and taskbar pins stay put) and the
saved-data folder above keep their old names, and the installer renames the desktop and Start menu shortcuts.
A toolkit page in Downloads saved before the rename (its title still says Bedrock Toolkit) is still recognized.
`scripts/check-update-files.js` stops the Windows build if any of those names change.

Your copy holds your base coordinates. Keep it to yourself; give friends the shareable copy.
`scripts/stage.js` and `test/smoke.js` both stop if any of `PRIVATE_STRINGS` from
`website/build_public.py` shows up in the shareable copy.

## Getting it

Each push to `main` that changes the app (and each run started by hand from the Actions tab)
builds both copies on a Windows machine, tests the packaged apps, and publishes them on this
repository's **Releases** page. Download the `Setup` .exe and run it: it installs for your
Windows user only (no admin), adds a desktop and Start menu icon, and opens the app. From then
on it keeps itself up to date (see "Updates" below), so you only install once.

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
- **Overlays.** Every card has a pop-out button in its top corner (Overlay > Pop out a card
  lists them too, with Farm Schematics' build plan, steps and materials). The card opens alone
  in a small frameless window that stays on top of Minecraft. Its bar: drag it to move it,
  **(i)** shows the help text, the half circle makes it see-through (click or scroll, 100% to
  20%), the pin keeps it on top, the arrow turns on click-through (clicks go to the game; point
  at the same button to turn it off), the window button opens the card in the toolkit, and ×
  closes it. A farm overlay has its own build list, and a step's "Show layer" link moves the
  build plan overlay to that layer. **Alt+Shift+O** (Overlay > Show / hide hotkey: Ctrl+Alt+O,
  F8, F9 or none) hides or shows every overlay even while the game has the keyboard, and brings
  back the last ones when none are open. Each overlay remembers its place, fade and settings;
  Overlay > Open my overlays when the app starts brings them back with the app. Changes made in
  an overlay (a saved portal, a ticked step) reach the other windows: a window you aren't using
  reloads, one you are using offers a Refresh button. In the game, press Esc to free the mouse
  before clicking an overlay; if overlays don't show over the game in full screen, play in a
  maximized window (F11).
- Right-click menu (copy, paste, copy link, copy picture) and remembered window size, zoom
  and theme. The page's theme button also turns the window frame light or dark.
- Menu bar (press **Alt**): File (new window, back up everything, restore a backup, page
  updates), Go (every tool, Ctrl+1 to Ctrl+9; Farm Schematics Ctrl+Shift+F; World Viewer
  Ctrl+Shift+O), Overlay (pop out a card, hide or show overlays, click-through on all, close all,
  open at start, hotkey, how overlays work), Edition (Bedrock, Java, ask at start, show the start screen), View (zoom,
  full screen), Help (website, newest version, about).
- Right-click the taskbar icon to open the Bedrock or Java tools, jump straight to Portals,
  Commands, Farm Schematics or the World Viewer, or bring back your overlays.
- Only one copy of the app runs at a time; opening it again brings the window forward.

### Page updates (your copy)

Your copy uses the newest pages from the repo (see "Updates" below) and, failing that, a
`Bedrock Toolkit.html`, `Farm Schematics.html` or `World Viewer.html` in your Downloads folder
that is newer than the app's own copy (and really is that page). It also keeps those three
files in Downloads the same as the repo, for opening them in a browser. **File > Page updates**
switches to "only built-in pages" or to another folder, or stops the Downloads copies being
updated, and **Help > About** says which copies are in use.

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
src/csp.js                   the security policy sent with every page: only the page's own scripts run, nothing loads from outside
src/preload.js               tells the app which theme and edition the page picked; lets the start screen save "ask every time";
                             pop-out buttons and an overlay's bar talk to the app through it
pages/edition.html           the Bedrock / Java start screen (copied into both builds)
scripts/stage.js             gets the pages ready for the personal or public build
scripts/fetch_fonts.py       downloads the three fonts into fonts/
fonts/                       Bricolage Grotesque, Manrope, JetBrains Mono (+ OFL.txt)
electron-builder.config.js   installer settings
test/smoke.js                starts the app and checks about 60 things (pop-out overlays included), used by the Windows build too
test/csp.js                  checks the security policy and that the pages still work under it
```

## Safety

- Every page is served with a Content-Security-Policy (`src/csp.js`). Each inline script is
  allowed by its sha256, worked out from the page as it is served (so pages that arrive from
  the repo get the right list), and nothing may load from outside the app. If text ever got
  into a page as HTML, it still couldn't run code.
- Windows run with context isolation, the sandbox and no Node in the page; navigation and new
  windows stay inside bt://toolkit/, and only http(s) and mailto links open outside.
- **View > Developer tools** only shows in copies run from source (`npm start`), or with
  `BT_DEVTOOLS=1` set.
- The test switches `BT_UPDATE_API` and `BT_APP_UPDATE_URL` only accept addresses on this PC
  (127.0.0.1, localhost, [::1]), so nothing can point a copy at another update server.

## Updates

Installed copies built from `main` keep themselves up to date from this repository. Copies
built from a branch or on a PC keep the pages they were built with (`BT_UPDATES=on` turns
updates on for any build, `BT_NO_UPDATES=1` turns them off).

- **Pages** (`src/page-updates.js`): when the app starts and every 3 hours, one request to
  GitHub lists the pages on `main` (your copy: `bedrock-toolkit/`, the shareable copy:
  `website/site/`). Pages that differ from the built-in ones are downloaded into
  `%APPDATA%\<copy>\page-updates`, checked against their git hash, and used from then on. A
  window nobody has clicked or typed in yet reloads by itself; otherwise a notification says
  new pages are ready (F5). Offline, the app keeps using what it downloaded, unless the app is
  newer than the download. **File > Page updates > Check for new pages now** checks at once
  (at most once a minute; a second click within the minute shows the last answer). These
  requests are unauthenticated, so GitHub allows 60 an hour per internet connection: if GitHub
  says the limit is reached (403 or 429 with `retry-after` or `x-ratelimit-reset`), the app
  waits until the time GitHub gives, at most a day, even across a restart.
- **The app** (`src/app-updates.js`, [electron-updater](https://www.electron.build/auto-update)):
  every release has `personal.yml` and `latest.yml`, which say which installer is newest and
  its sha512. The installed app reads its file from the newest release, downloads the new
  installer in the background and installs it quietly when you close the app (or **Help >
  Restart to update**). A copy run from the .zip only gets a notification that a new version
  is out. Releases are made only when `app/` changes, so page edits don't mean a 100 MB download.
- `updates.log` in the app's saved-data folder records what happened.

Files: `src/page-updates.js`, `src/app-updates.js`, `scripts/check-update-files.js` (checks the
update files after a Windows build), `test/page-updates.js` (a pretend GitHub, no Electron) and
`test/updates-app.js` (starts the app against it; with a packaged Windows app it also checks a
pretend app update). `npm run test:updates` runs both tests.
