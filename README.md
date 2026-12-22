# Bedrock Toolkit

A set of free, offline, single-file web tools for Minecraft Bedrock Edition:

- **Bedrock Toolkit** (`bedrock-toolkit/Bedrock Toolkit.html`): eleven tools on one page. Nether portals and hubs, commands and chat/title builder, anvil and XP costs, build helpers (city and maze generator, pixel art and map art), villager trades, brewing, farm calculator, ore heights, combat, redstone, and a seed map with a stronghold finder.
- **Farm Schematics** (`bedrock-toolkit/Farm Schematics.html`): block-by-block farm, redstone and TNT build plans with a layer viewer, 3D view and material lists.
- **World Viewer** (`bedrock-toolkit/World Viewer.html`): opens a Bedrock world in the browser in 2D and 3D.

Public site: https://bedrock-toolkit.pages.dev

Desktop app: `app/` wraps all three pages as a Windows app (desktop and Start menu icon, works offline). Installers are on this repository's Releases page; see [app/README.md](app/README.md).

NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.

## Keep this repository private

`bedrock-toolkit/Bedrock Toolkit.html` and `bedrock-toolkit/portal-network.json` hold real world coordinates. Do not make this repository public: git keeps every past version, so the coordinates would stay in the history even after deleting them.

The same goes for the "My Bedrock Toolkit" desktop app build and its installers on the Releases page: they contain those coordinates too. The shareable "Bedrock Toolkit" build uses the public pages.

The public copy is `website/site/`. `website/build_public.py` builds it from the private toolkit, swaps the real portals for samples, and refuses to write anything if one of its `PRIVATE_STRINGS` is still in the output. If a public repository is ever wanted, make a separate one from `website/site/` only.

## Layout

```
bedrock-toolkit/
  Bedrock Toolkit.html      the toolkit (open it straight in a browser)
  Farm Schematics.html      built from farm-schematics-src/
  World Viewer.html         built from world-viewer-src/
  portal-network.json       portal list export
  farm-schematics-src/      Farm Schematics source and simulation tests (t.js)
  world-viewer-src/         World Viewer source and build script
  toolkit-src/              blocks synced into the toolkit (generator, pixel art)
  shared-src/               textures, 3D view and generator shared by all three pages
  design-src/               colors, icons and the 2026-11-10 redesign scripts
  weekly-tests/             browser smoke test and repo sync used by the weekly update
website/
  build_public.py           builds the public site (--out DIR writes elsewhere)
  assets/                   icons and link-preview image
  site/                     the built public site (what gets uploaded)
app/                        the Windows desktop app (Electron), see app/README.md
.github/workflows/
  desktop-app.yml           builds, tests and releases the desktop app on Windows
```

Each `*-src/` folder has its own README with the details.

## Build

All scripts find their files relative to themselves, so they run from anywhere.

```sh
node bedrock-toolkit/farm-schematics-src/build.js           # -> Farm Schematics.html
node bedrock-toolkit/farm-schematics-src/t.js              # farm, redstone and TNT checks
python3 bedrock-toolkit/world-viewer-src/build_wv.py        # -> World Viewer.html
python3 bedrock-toolkit/toolkit-src/sync_toolkit.py         # refresh synced blocks in the toolkit
python3 website/build_public.py --url https://bedrock-toolkit.pages.dev   # -> website/site/
node bedrock-toolkit/weekly-tests/weekly-check.js           # needs Playwright installed globally
cd app && npm ci && npm test                                # desktop app smoke test (see app/README.md)
```

## Weekly update

The project folder in Claude (`/mnt/project-files`) is the working copy. Every Thursday the scheduled update tests and updates the pages there, then runs `python3 bedrock-toolkit/weekly-tests/sync_repo.py`, which copies the changed files into this repo (leaving out backups and "(before X)" copies), checks the repo is still private, and commits and pushes to `main`.

After changing anything in `shared-src/`, rebuild all three pages.

## Deploy

The site is a Cloudflare Pages direct-upload project. After `build_public.py`, upload the contents of `website/site/` with "Create new deployment" in the Pages project.
