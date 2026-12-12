#!/usr/bin/env node
/*
 * Starts the desktop app and checks that it really works: every page loads with no script
 * errors, the fonts come from inside the app (no internet needed), links between pages and to
 * websites go to the right place, downloads and behavior packs are handled, the theme reaches
 * the window frame, saved data survives a restart, and (personal copy) a newer page in
 * Downloads is picked up. The public copy is also checked for private coordinates.
 *
 *   node test/smoke.js                       # runs the staged copy with the local Electron
 *   APP_EXE=path/to/app.exe node test/smoke.js   # runs a packaged app instead
 *
 * On Linux without a screen, run it under xvfb-run.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { _electron: electron } = require('playwright-core');

const APP = path.resolve(__dirname, '..');
const INFO = JSON.parse(fs.readFileSync(path.join(APP, 'stage', 'build-info.json'), 'utf8'));
const PRIVATE = (() => {
  const src = fs.readFileSync(path.join(APP, '..', 'website', 'build_public.py'), 'utf8');
  return JSON.parse(src.match(/^PRIVATE_STRINGS = (\[.*\])$/m)[1]);
})();

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-app-test-'));
const userData = path.join(tmp, 'user-data');
const downloads = path.join(tmp, 'downloads');
const saves = path.join(tmp, 'saves');
fs.mkdirSync(downloads);
fs.mkdirSync(saves);

let failures = 0;
function check(ok, what, extra) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${extra ? ' (' + extra + ')' : ''}`);
  if (!ok) failures++;
}

async function launch() {
  const opts = {
    env: { ...process.env, BT_USER_DATA: userData, BT_DOWNLOADS: downloads, BT_TEST_SAVE_DIR: saves },
    timeout: 60000,
  };
  if (process.env.APP_EXE) opts.executablePath = process.env.APP_EXE;
  else opts.args = [APP];
  if (process.platform === 'linux') (opts.args = opts.args || []).push('--no-sandbox', '--disable-gpu');
  const app = await electron.launch(opts);
  // Record what the app would hand to the PC instead of really opening browsers or Minecraft.
  await app.evaluate(({ shell, dialog }) => {
    global.__opened = [];
    shell.openExternal = async u => { global.__opened.push(['external', u]); };
    shell.openPath = async p => { global.__opened.push(['path', p]); return ''; };
    dialog.showMessageBoxSync = () => 0; // "Open in Minecraft"
  });
  return app;
}

function watch(page, label, errors, requests) {
  page.on('pageerror', e => errors.push(`${label}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`${label} console: ${m.text()}`); });
  page.on('request', r => requests.push(r.url()));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${label}: ${r.status()} for ${r.url()}`); });
}

async function windowFor(app, name, timeout = 15000) {
  const want = encodeURI(name);
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    for (const w of app.windows()) {
      try {
        const rel = decodeURI(new URL(w.url()).pathname).replace(/^\//, '') || INFO.pages.start;
        if (rel === name || w.url().includes('/' + want)) return w;
      } catch (e) { /* not loaded yet */ }
    }
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('no window showed ' + name);
}

async function main() {
  const errors = [];
  const requests = [];
  let app = await launch();
  const page = await app.firstWindow();
  watch(page, 'toolkit', errors, requests);
  await page.waitForLoadState('load');
  await page.waitForSelector('#tab-portal');
  console.log(`${INFO.productName} ${INFO.version} (${INFO.flavor}) at ${page.url()}`);

  check(page.url().startsWith('bt://toolkit/'), 'toolkit opens from inside the app', page.url());
  check((await page.title()).includes('Bedrock Toolkit'), 'toolkit title', await page.title());

  // Fonts: local copies, really loaded.
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(async () => {
    await Promise.all(['700 20px "Bricolage Grotesque"', '400 16px Manrope', '400 14px "JetBrains Mono"'].map(f => document.fonts.load(f)));
    return ['700 20px "Bricolage Grotesque"', '400 16px Manrope', '400 14px "JetBrains Mono"'].map(f => document.fonts.check(f));
  });
  check(fonts.every(Boolean), 'all three fonts load from inside the app', JSON.stringify(fonts));
  check(!requests.some(u => /fonts\.(googleapis|gstatic)\.com/.test(u)), 'no requests to Google Fonts');
  check(!requests.some(u => /^https?:/.test(u)), 'no internet requests at all', requests.filter(u => /^https?:/.test(u)).slice(0, 3).join(' '));

  // Every tool tab, through the menu's Go > tool path (showTab) and the page's own buttons.
  const tabs = await page.evaluate(() => TABS);
  for (const t of tabs) {
    await page.click('#tab-' + t);
    const shown = await page.evaluate(id => !document.getElementById('panel-' + id).hidden, t);
    if (!shown) check(false, 'tab ' + t);
  }
  check(true, `all ${tabs.length} tool tabs open`);
  await app.evaluate(({ Menu }) => Menu.getApplicationMenu().items.find(i => i.label === 'Go').submenu.items.find(i => i.label === 'Redstone').click());
  await page.waitForFunction(() => !document.getElementById('panel-redstone').hidden);
  check(true, 'Go menu opens a tool tab');

  // Portals: personal shows the real list, public the samples.
  await page.click('#tab-portal');
  const body = await page.evaluate(() => document.body.innerText);
  if (INFO.flavor === 'personal') {
    check(body.includes('Secret base'), 'your own portals are there');
  } else {
    check(body.includes('Home base') && !body.includes('Secret base'), 'sample portals, not real ones');
  }

  // Theme button reaches the window frame.
  const before = await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource);
  await page.click('#themeBtn'); // auto -> light
  await page.waitForTimeout(300);
  const t1 = await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource);
  await page.click('#themeBtn'); // light -> dark
  await page.waitForTimeout(300);
  const t2 = await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource);
  check(before === 'system' && t1 === 'light' && t2 === 'dark', 'theme button sets the window frame', `${before} > ${t1} > ${t2}`);

  // Save something, to check it survives a restart.
  await page.evaluate(() => localStorage.setItem('bt.apptest', JSON.stringify({ saved: 42 })));

  // Backup download goes through the save path (the test skips the Save dialog).
  await app.evaluate(({ Menu }) => Menu.getApplicationMenu().items.find(i => i.label === 'File').submenu.items.find(i => i.label.startsWith('Back up')).click());
  let backup = null;
  for (let i = 0; i < 50 && !backup; i++) {
    await page.waitForTimeout(200);
    backup = fs.readdirSync(saves).find(f => f.startsWith('bedrock-toolkit-backup-') && f.endsWith('.json'));
  }
  check(!!backup, 'File > Back up everything saves a backup file', backup || 'nothing saved');
  if (backup) {
    const j = JSON.parse(fs.readFileSync(path.join(saves, backup), 'utf8'));
    check(j.app === 'bedrock-toolkit' && JSON.stringify(j).includes('apptest'), 'backup holds the saved data');
  }

  // Behavior pack: goes to Downloads and is handed to Minecraft.
  await page.evaluate(() => downloadPack('apptest', 'App test', ['say Bedrock Toolkit app test']));
  let pack = null;
  for (let i = 0; i < 50 && !pack; i++) {
    await page.waitForTimeout(200);
    pack = fs.readdirSync(downloads).find(f => f.endsWith('.mcpack'));
  }
  check(!!pack, 'behavior pack is saved to Downloads', pack || 'none');
  await page.waitForTimeout(500);
  const opened = await app.evaluate(() => global.__opened);
  check(opened.some(([k, p]) => k === 'path' && p.endsWith('.mcpack')), 'behavior pack is opened in Minecraft');

  // Link to Farm Schematics opens it inside the app.
  await page.click('#tab-farms');
  const farmLink = await page.$(`a[href^="${INFO.flavor === 'personal' ? 'Farm%20Schematics.html' : 'farms.html'}"]`);
  check(!!farmLink, 'toolkit has a link to Farm Schematics');
  await farmLink.click();
  const farm = await windowFor(app, INFO.pages.farm);
  if (farm !== page) watch(farm, 'farm', errors, requests);
  await farm.waitForLoadState('load');
  await farm.waitForTimeout(800);
  check((await farm.title()).includes('Farm'), 'Farm Schematics opens', await farm.title());
  const farmFonts = await farm.evaluate(async () => { await document.fonts.load('700 20px "Bricolage Grotesque"'); return document.fonts.check('700 20px "Bricolage Grotesque"'); });
  check(farmFonts, 'Farm Schematics has its fonts');

  // A website link opens in the browser, not the app.
  const wiki = await farm.$('a[href^="https://minecraft.wiki"]');
  if (wiki) {
    await wiki.evaluate(a => a.click());
    await farm.waitForTimeout(500);
    const o = await app.evaluate(() => global.__opened);
    check(o.some(([k, u]) => k === 'external' && u.startsWith('https://minecraft.wiki')), 'wiki link opens in the browser');
    check(!app.windows().some(w => w.url().startsWith('https://')), 'no website opened inside the app');
  }

  // Back link from the farm page to the toolkit.
  const back = await farm.$(`a[href="${INFO.flavor === 'personal' ? 'Bedrock Toolkit.html' : './'}"]`);
  check(!!back, 'farm page links back to the toolkit');
  if (back) {
    await back.evaluate(a => a.click());
    const home = await windowFor(app, INFO.pages.start);
    await home.waitForSelector('#tab-portal');
    check(home === page || farm !== page, 'back link returns to the toolkit', home.url());
  }

  // World Viewer from the menu.
  await app.evaluate(({ Menu }) => Menu.getApplicationMenu().items.find(i => i.label === 'Go').submenu.items.find(i => i.label === 'World Viewer').click());
  const wv = await windowFor(app, INFO.pages.world);
  watch(wv, 'world viewer', errors, requests);
  await wv.waitForLoadState('load');
  await wv.waitForTimeout(800);
  check((await wv.title()).includes('World Viewer'), 'World Viewer opens', await wv.title());

  // Generator hands a layout to the World Viewer through saved data (same origin).
  await page.evaluate(() => showTab('build'));
  await page.waitForTimeout(1500); // the generator builds its first city
  const windowsBefore = app.windows().length;
  const handed = await page.evaluate(() => {
    const b = document.getElementById('gToViewer');
    if (!b) return 'no button';
    b.click();
    return document.getElementById('gMsg').textContent;
  });
  await page.waitForTimeout(1500);
  const viewers = app.windows().filter(w => w.url().includes(encodeURI(INFO.pages.world) + '#layout='));
  check(/Opened the World Viewer/.test(handed) && viewers.length > 0, 'city generator opens its layout in a World Viewer window',
    `${handed} / windows ${windowsBefore} > ${app.windows().length}`);
  if (viewers.length) {
    const v = viewers[0];
    watch(v, 'world viewer (layout)', errors, requests);
    await v.waitForLoadState('load');
    await v.waitForTimeout(1000);
    const layouts = await v.evaluate(() => (JSON.parse(localStorage.getItem('bt.layouts') || '[]')).length);
    check(layouts > 0, 'World Viewer window sees the layout (shared saved data)');
  }

  if (INFO.flavor === 'public') {
    for (const w of app.windows()) {
      const html = (await w.content()).toLowerCase();
      const hits = PRIVATE.filter(s => html.includes(s.toLowerCase()));
      check(!hits.length, `no private data in ${decodeURI(new URL(w.url()).pathname)}`, hits.join(', '));
    }
  }

  check(errors.length === 0, 'no script errors or missing files on any page', errors.slice(0, 5).join(' | '));

  // Odd paths stay inside the app's pages folder.
  const nf = await page.evaluate(async () => [(await fetch('/../../package.json')).status, (await fetch('/%2e%2e/build-info.json')).status]);
  check(nf.every(s => s === 404), 'paths outside the pages folder are refused', nf.join(', '));
  await app.close();

  // Restart: data and window state kept.
  app = await launch();
  const p2 = await app.firstWindow();
  await p2.waitForLoadState('load');
  const kept = await p2.evaluate(() => localStorage.getItem('bt.apptest'));
  check(kept === JSON.stringify({ saved: 42 }), 'saved data survives a restart');
  const settings = JSON.parse(fs.readFileSync(path.join(userData, 'app-settings.json'), 'utf8'));
  check(settings.window && settings.window.bounds && settings.theme === 'dark', 'window size and theme are remembered');

  // Personal copy: a newer page in Downloads wins, an older one doesn't.
  if (INFO.liveFiles.length) {
    const src = fs.readFileSync(path.join(APP, 'stage', 'pages', INFO.pages.start), 'utf8');
    const live = path.join(downloads, INFO.pages.start);
    fs.writeFileSync(live, src.replace('<title>Bedrock Toolkit</title>', '<title>Bedrock Toolkit</title><meta name="bt-live-test" content="1">'));
    await p2.reload();
    await p2.waitForLoadState('load');
    check(await p2.evaluate(() => !!document.querySelector('meta[name="bt-live-test"]')), 'newer toolkit in Downloads is used');
    const old = new Date(Date.parse(INFO.builtAt) - 86400000);
    fs.utimesSync(live, old, old);
    await p2.reload();
    await p2.waitForLoadState('load');
    check(await p2.evaluate(() => !document.querySelector('meta[name="bt-live-test"]')), 'older copy in Downloads is ignored');
    fs.writeFileSync(live, '<!doctype html><title>Something else</title>');
    await p2.reload();
    await p2.waitForLoadState('load');
    check((await p2.title()).includes('Bedrock Toolkit'), 'an unrelated file with the same name is ignored');
  }
  await app.close();

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
  process.exit(failures ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
