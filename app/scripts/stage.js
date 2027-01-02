#!/usr/bin/env node
/*
 * Gets the pages ready for one build of the desktop app and writes them to app/stage/.
 *
 *   node scripts/stage.js personal   your own copy: the three pages exactly as they are in
 *                                    bedrock-toolkit/, with your real portals. Private.
 *   node scripts/stage.js public     the shareable copy: the public website pages made by
 *                                    website/build_public.py (sample portals), checked for
 *                                    private strings a second time here.
 *
 * Both builds also get the app's own pages from app/pages/ (the Bedrock / Java start screen).
 *
 * Output: app/stage/pages/ (pages, fonts, icons), app/stage/build-info.json, app/stage/icon.png.
 *
 * Names: the app was called Bedrock Toolkit until 2027-01-01 and is now Hotbar Tools. Only the names people
 * see changed (productName: window titles, shortcuts, Start menu, Apps list; fileBase: the installer and zip).
 * What installed copies already rely on keeps the old names on purpose: appId (Windows treats the new
 * version as the same app and updates it in place), exeBase (program file, install folder and update
 * download folder, so taskbar pins keep working) and dataFolder (%APPDATA% folder with the saved data).
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '..');
const STAGE = path.join(APP, 'stage');
const PAGES = path.join(STAGE, 'pages');
const TOOLKIT_DIR = path.join(REPO, 'bedrock-toolkit');
const BUILD_PUBLIC = path.join(REPO, 'website', 'build_public.py');
const ASSETS = path.join(REPO, 'website', 'assets');
const FONTS = path.join(APP, 'fonts');
const APP_PAGES = path.join(APP, 'pages');
const PKG = require(path.join(APP, 'package.json'));
const { blobSha } = require(path.join(APP, 'src', 'page-updates.js'));
const REPO_SLUG = 'jv7jysgv9z-ui/bedrock-toolkit';

const FLAVORS = {
  personal: {
    appId: 'dev.bedrocktoolkit.personal',
    productName: 'My Hotbar Tools',
    fileBase: 'My-Hotbar-Tools',
    exeBase: 'My-Bedrock-Toolkit',
    dataFolder: 'My Bedrock Toolkit',
    pages: { start: 'Bedrock Toolkit.html', farm: 'Farm Schematics.html', world: 'World Viewer.html' },
    // When the weekly update drops a newer copy of a page in Downloads, the app uses it.
    liveFolderDefault: 'downloads',
    liveFiles: [
      // titles: what the page's <title> may say (copies saved before the rename still say Bedrock Toolkit).
      { name: 'Bedrock Toolkit.html', titles: ['Hotbar Tools', 'Bedrock Toolkit'] },
      { name: 'Farm Schematics.html', titles: ['Farm Schematics'] },
      { name: 'World Viewer.html', titles: ['World Viewer'] },
    ],
    links: {
      website: 'https://hotbar-tools.pages.dev',
      updates: 'https://github.com/jv7jysgv9z-ui/bedrock-toolkit/releases',
    },
    // Newer pages come from this folder of the repo, and new versions of the app from personal.yml
    // in the newest release (src/page-updates.js, src/app-updates.js).
    updateDir: 'bedrock-toolkit',
    updateChannel: 'personal',
  },
  public: {
    appId: 'dev.bedrocktoolkit.app',
    productName: 'Hotbar Tools',
    fileBase: 'Hotbar-Tools',
    exeBase: 'Bedrock-Toolkit',
    dataFolder: 'Bedrock Toolkit',
    pages: { start: 'index.html', farm: 'farms.html', world: 'world.html' },
    liveFolderDefault: null,
    liveFiles: [],
    links: {
      website: 'https://hotbar-tools.pages.dev',
      updates: 'https://github.com/jv7jysgv9z-ui/bedrock-toolkit/releases/latest',
    },
    // The website's pages in the repo (sample portals), and latest.yml in the newest release.
    updateDir: 'website/site',
    updateChannel: 'latest',
  },
};

function fail(msg) {
  console.error('stage stopped: ' + msg);
  process.exit(1);
}

function privateStrings() {
  // Single source of truth: the list build_public.py already guards the website with.
  const src = fs.readFileSync(BUILD_PUBLIC, 'utf8');
  const m = src.match(/^PRIVATE_STRINGS = (\[.*\])$/m);
  if (!m) fail('could not find PRIVATE_STRINGS in website/build_public.py');
  return JSON.parse(m[1]);
}

function python() {
  for (const cmd of ['python3', 'python']) {
    try {
      execFileSync(cmd, ['--version'], { stdio: 'ignore' });
      return cmd;
    } catch (e) { /* try the next one */ }
  }
  fail('Python 3 is needed to build the public pages');
}

function copyFonts() {
  const out = path.join(PAGES, 'fonts');
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(FONTS)) {
    if (/\.(woff2|css|txt)$/.test(f)) fs.copyFileSync(path.join(FONTS, f), path.join(out, f));
  }
}

function copyAppPages() {
  for (const f of fs.readdirSync(APP_PAGES)) {
    if (/\.(html|svg|png|css)$/.test(f)) fs.copyFileSync(path.join(APP_PAGES, f), path.join(PAGES, f));
  }
}

function stagePersonal(flavor) {
  for (const name of Object.values(flavor.pages)) {
    const src = path.join(TOOLKIT_DIR, name);
    if (!fs.existsSync(src)) fail(`${name} is missing from bedrock-toolkit/`);
    fs.copyFileSync(src, path.join(PAGES, name));
  }
}

function stagePublic(flavor) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-public-'));
  const out = path.join(tmp, 'site');
  try {
    // No --url: links stay as plain .html files, which is what the app serves.
    execFileSync(python(), [BUILD_PUBLIC, '--out', out], { stdio: 'inherit' });
    flavor.sitePages = [];
    for (const f of fs.readdirSync(out)) {
      // Web-only files (offline cache, search engine files, install manifest) are not needed in the app.
      if (/\.(html|svg|png)$/.test(f) && f !== 'preview.png') fs.copyFileSync(path.join(out, f), path.join(PAGES, f));
      if (/\.html$/.test(f)) flavor.sitePages.push(f);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  for (const name of Object.values(flavor.pages)) {
    if (!fs.existsSync(path.join(PAGES, name))) fail(`the public build did not make ${name}`);
  }
}

function checkNoPrivateData(info) {
  const banned = privateStrings().map(s => s.toLowerCase());
  const texts = [['build-info.json', JSON.stringify(info)]];
  for (const f of fs.readdirSync(PAGES)) {
    if (/\.(html|svg|css|json|txt)$/.test(f)) texts.push([f, fs.readFileSync(path.join(PAGES, f), 'utf8')]);
  }
  for (const [f, text] of texts) {
    const low = text.toLowerCase();
    const hits = banned.filter(s => low.includes(s));
    if (hits.length) fail(`private data in the public app (${f}): ${hits.join(', ')}`);
  }
}

// What the app needs to fetch newer pages from the repo and new versions of itself. Only builds
// made from main switch it on (the workflow sets BT_UPDATES=on there): a build from a branch or a
// PC keeps the pages it was built with. `pages` lists the pages that can be updated, with the git
// hash of the copy built in, so the app knows when the repo's copy is different.
function updateInfo(which, flavor) {
  const names = which === 'personal' ? flavor.liveFiles.map(f => f.name) : flavor.sitePages;
  const pages = {};
  for (const name of names) pages[name] = blobSha(fs.readFileSync(path.join(PAGES, name)));
  return {
    enabled: process.env.BT_UPDATES === 'on',
    repo: REPO_SLUG,
    branch: 'main',
    dir: flavor.updateDir,
    channel: flavor.updateChannel,
    pages,
  };
}

function main() {
  const which = process.argv[2];
  const flavor = FLAVORS[which];
  if (!flavor) fail('say which build: personal or public');

  fs.rmSync(STAGE, { recursive: true, force: true });
  fs.mkdirSync(PAGES, { recursive: true });

  if (which === 'personal') stagePersonal(flavor);
  else stagePublic(flavor);
  copyAppPages();
  copyFonts();
  fs.copyFileSync(path.join(ASSETS, 'icon-512.png'), path.join(STAGE, 'icon.png'));
  fs.copyFileSync(path.join(ASSETS, 'icon-512.png'), path.join(PAGES, 'app-icon.png'));

  const info = {
    flavor: which,
    appId: flavor.appId,
    productName: flavor.productName,
    fileBase: flavor.fileBase,
    exeBase: flavor.exeBase,
    dataFolder: flavor.dataFolder,
    version: process.env.BT_APP_VERSION || PKG.version,
    builtAt: new Date().toISOString(),
    pages: flavor.pages,
    liveFolderDefault: flavor.liveFolderDefault,
    liveFiles: flavor.liveFiles,
    links: flavor.links,
    updates: updateInfo(which, flavor),
  };
  if (which === 'public') checkNoPrivateData(info);
  fs.writeFileSync(path.join(STAGE, 'build-info.json'), JSON.stringify(info, null, 2) + '\n');
  const count = fs.readdirSync(PAGES).length;
  console.log(`staged the ${which} app (${info.productName} ${info.version}): ${count} files in app/stage/pages`);
}

main();
