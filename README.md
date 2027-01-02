# Hotbar Tools

A set of free, offline, single-file web tools for Minecraft Bedrock and Java Edition:

- **Hotbar Tools** (`bedrock-toolkit/Bedrock Toolkit.html`): eleven tools on one page. Nether portals and hubs, commands and chat/title builder, anvil and XP costs, build helpers (city and maze generator, pixel art and map art), villager trades, brewing, farm calculator, ore heights, combat, redstone, and a seed map with a stronghold finder.
- **Farm Schematics** (`bedrock-toolkit/Farm Schematics.html`): block-by-block farm, redstone and TNT build plans with a layer viewer, 3D view and material lists.
- **World Viewer** (`bedrock-toolkit/World Viewer.html`): opens a Bedrock world in the browser in 2D and 3D.

Public site: https://hotbar-tools.pages.dev

Hotbar Tools was called Bedrock Toolkit until January 2027. Only the names people see changed. File and folder names
(`bedrock-toolkit/`, `Bedrock Toolkit.html`, this repository), saved-data keys (`bt.*`), backup and layout file
formats, and the desktop app's id, program file and saved-data folder keep the old names, so links, updates,
installed apps and everything people saved keep working. The old address, https://bedrock-toolkit.pages.dev, forwards
every page to the new one and brings visitors' saved data along (`website/build_old_address.py`).

Every card on the toolkit, and the build plan, steps and materials on Farm Schematics, can pop out into a small floating window (`shared-src/popout.js`). In the desktop app that window is an overlay that stays on top of the game; in Chrome, Edge and Firefox it is a picture-in-picture window.

Desktop app: `app/` wraps all three pages as a Windows app (desktop and Start menu icon, works offline). Installers are on this repository's Releases page; see [app/README.md](app/README.md).

NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.

## Keep this repository private

`bedrock-toolkit/Bedrock Toolkit.html` and `bedrock-toolkit/portal-network.json` hold real world coordinates. Do not make this repository public: git keeps every past version, so the coordinates would stay in the history even after deleting them.

The same goes for the "My Hotbar Tools" desktop app build and its installers on the Releases page: they contain those coordinates too. The shareable "Hotbar Tools" build uses the public pages.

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
  shared-src/               textures, 3D view, generator and pop-out cards shared by the pages
  design-src/               colors, icons and the 2026-11-10 redesign scripts
  weekly-tests/             browser smoke test and repo sync used by the weekly update
website/
  build_public.py           builds the public site (--out DIR writes elsewhere)
  assets/                   icons and link-preview image
  site/                     the built public site (what gets uploaded)
  build_old_address.py      builds old-address/, what bedrock-toolkit.pages.dev shows since the rename
  old-address/              pages that forward the old address to the new one, with the visitor's saved data
app/                        the Windows desktop app (Electron), see app/README.md
.github/workflows/
  desktop-app.yml           builds, tests and releases the desktop app on Windows
  website.yml               rebuilds website/site/ and deploys the public site
```

Each `*-src/` folder has its own README with the details.

## Build

All scripts find their files relative to themselves, so they run from anywhere.

```sh
node bedrock-toolkit/farm-schematics-src/build.js           # -> Farm Schematics.html
node bedrock-toolkit/farm-schematics-src/t.js              # farm, redstone and TNT checks
python3 bedrock-toolkit/world-viewer-src/build_wv.py        # -> World Viewer.html
python3 bedrock-toolkit/toolkit-src/sync_toolkit.py         # refresh synced blocks in the toolkit
python3 website/build_public.py --url https://hotbar-tools.pages.dev   # -> website/site/
python3 website/build_old_address.py                              # -> website/old-address/
node bedrock-toolkit/weekly-tests/weekly-check.js           # needs Playwright installed globally
cd app && npm ci && npm test                                # desktop app smoke test (see app/README.md)
```

## Weekly update

The project folder in Claude (`/mnt/project-files`) is the working copy. Every Thursday the scheduled update tests and updates the pages there, then runs `python3 bedrock-toolkit/weekly-tests/sync_repo.py`, which copies the changed files into this repo (leaving out backups and "(before X)" copies) and commits and pushes to `main`, and copies changes made here (merged pull requests, rebuilt site) back into the project folder.

After changing anything in `shared-src/`, rebuild all three pages.

## Everything updates from `main`

Whatever lands on `main` reaches every copy by itself:

| | How it updates |
|---|---|
| Website (hotbar-tools.pages.dev) | `.github/workflows/website.yml` rebuilds `website/site/` on every push to `main` that changes the pages or the site build, commits it if it was out of date, and deploys it to the Cloudflare Pages project `hotbar-tools` |
| Desktop app pages (both copies) | each installed app asks GitHub for the newest pages on `main` when it starts and every 3 hours (`app/src/page-updates.js`): your copy from `bedrock-toolkit/`, the shareable copy from `website/site/` |
| Desktop app itself | pushes to `main` that change `app/` publish a release; installed apps download it in the background and install it when closed (`app/src/app-updates.js`) |
| Toolkit pages in Downloads | your copy of the app replaces the three toolkit pages in Downloads with the repo's whenever they differ (File > Page updates to turn off) |

### Website deploy setup (once)

The site is the Cloudflare Pages direct-upload project `hotbar-tools`, which Wrangler can deploy to. (The old project, `bedrock-toolkit`, only holds the forwarding pages from `website/old-address/` and needs no more deploys.) The Website workflow needs two repository secrets (Settings > Secrets and variables > Actions > New repository secret):

1. `CLOUDFLARE_API_TOKEN`: in Cloudflare, My Profile > API Tokens > Create Token > Create Custom Token, permission **Account > Cloudflare Pages > Edit**.
2. `CLOUDFLARE_ACCOUNT_ID`: the Account ID shown on the Workers & Pages overview page.

Then run the Website workflow once from the Actions tab (or push to `main`). Until the secrets are there, each run still builds and checks the site and says "Website not deployed". To deploy by hand instead, upload `website/site/` with "Create new deployment" in the Pages project.
