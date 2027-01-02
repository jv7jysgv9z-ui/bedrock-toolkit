#!/usr/bin/env node
/*
 * Starts the desktop app and checks that it really works: the Bedrock / Java start screen and
 * Edition menu set the toolkit up for the right game, every page loads with no script errors, the fonts come from inside the app (no internet needed), links between pages and to
 * websites go to the right place, downloads and behavior packs are handled, the theme reaches
 * the window frame, saved data survives a restart, and (personal copy) a newer page in
 * Downloads is picked up (also one saved before the rename to Hotbar Tools). Saved data sits in the %APPDATA% folder
 * older copies used. Java data packs go into the picked world's datapacks folder. The public copy is also checked for private coordinates.
 * Cards pop out into overlays (always on top, see-through, click-through) that keep in step with
 * the main window and come back after a restart.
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
const world = path.join(tmp, 'minecraft', 'saves', 'Test World'); // a pretend Java world
fs.mkdirSync(downloads);
fs.mkdirSync(saves);
fs.mkdirSync(world, { recursive: true });
fs.writeFileSync(path.join(world, 'level.dat'), '');

let failures = 0;
function check(ok, what, extra) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${extra ? ' (' + extra + ')' : ''}`);
  if (!ok) failures++;
}

async function launch() {
  const opts = {
    env: { ...process.env, BT_USER_DATA: userData, BT_DOWNLOADS: downloads, BT_TEST_SAVE_DIR: saves, BT_MC_SAVES: path.dirname(world) },
    timeout: 60000,
  };
  if (process.env.APP_EXE) opts.executablePath = process.env.APP_EXE;
  else opts.args = [APP];
  if (process.platform === 'linux') (opts.args = opts.args || []).push('--no-sandbox', '--disable-gpu');
  const app = await electron.launch(opts);
  // Record what the app would hand to the PC instead of really opening browsers or Minecraft.
  await app.evaluate(({ shell, dialog }, worldDir) => {
    global.__opened = [];
    shell.openExternal = async u => { global.__opened.push(['external', u]); };
    shell.openPath = async p => { global.__opened.push(['path', p]); return ''; };
    dialog.showMessageBoxSync = () => 0; // "Open in Minecraft" / "Pick a world…"
    dialog.showMessageBox = async () => ({ response: 0 });
    dialog.showOpenDialogSync = () => [worldDir]; // the world picked for a data pack
  }, world);
  return app;
}

function watch(page, label, errors, requests) {
  page.on('pageerror', e => errors.push(`${label}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`${label} console: ${m.text()}`); });
  page.on('request', r => requests.push(r.url()));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${label}: ${r.status()} for ${r.url()}`); });
}

// Polls the page, riding out reloads (switching edition reloads the toolkit).
async function waitPage(page, fn, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { if (await page.evaluate(fn)) return true; } catch (e) { /* reloading */ }
    await new Promise(r => setTimeout(r, 200));
  }
  return false;
}
function readSettings() {
  try { return JSON.parse(fs.readFileSync(path.join(userData, 'app-settings.json'), 'utf8')); } catch (e) { return {}; }
}
async function waitSettings(test, timeout = 5000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (test(readSettings())) return true; await new Promise(r => setTimeout(r, 100)); }
  return false;
}
async function clickEdition(app, label) {
  await app.evaluate(({ Menu }, l) => Menu.getApplicationMenu().items.find(i => i.label === 'Edition').submenu.items.find(i => i.label === l).click(), label);
}
async function menuChecked(app, label) {
  return app.evaluate(({ Menu }, l) => Menu.getApplicationMenu().items.find(i => i.label === 'Edition').submenu.items.find(i => i.label === l).checked, label);
}
const pageEdition = () => document.documentElement.getAttribute('data-edition');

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

async function windowWhere(app, test, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const w = app.windows().find(x => { try { return test(x.url()); } catch (e) { return false; } });
    if (w) return w;
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('no window matched');
}
const overlayWins = app => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()
  .filter(w => w.webContents.getURL().includes('overlay=1'))
  .map(w => ({ url: w.webContents.getURL(), top: w.isAlwaysOnTop(), opacity: w.getOpacity(), visible: w.isVisible(), maximizable: w.isMaximizable(), bounds: w.getBounds() })));
async function overlayMenuItem(app, ...labels) {
  return app.evaluate(({ Menu }, path) => {
    let items = Menu.getApplicationMenu().items.find(i => i.label === 'Overlay').submenu.items;
    let item = null;
    for (const l of path) {
      item = items.find(i => (l instanceof Array ? new RegExp(l[0]).test(i.label) : i.label === l));
      if (!item) return null;
      items = item.submenu ? item.submenu.items : [];
    }
    return { label: item.label, checked: item.checked, enabled: item.enabled, count: items.length };
  }, labels);
}
async function clickOverlayMenu(app, ...labels) {
  await app.evaluate(({ Menu }, path) => {
    let items = Menu.getApplicationMenu().items.find(i => i.label === 'Overlay').submenu.items;
    let item = null;
    for (const l of path) {
      item = items.find(i => (l instanceof Array ? new RegExp(l[0]).test(i.label) : i.label === l));
      items = item.submenu ? item.submenu.items : [];
    }
    item.click();
  }, labels);
}

async function main() {
  const errors = [];
  const requests = [];
  let app = await launch();
  const page = await app.firstWindow();
  watch(page, 'toolkit', errors, requests);
  await page.waitForLoadState('load');

  // First start: the edition start screen, then the toolkit set up for the pick.
  await page.waitForSelector('#pickJava');
  check(page.url().includes('edition.html'), 'first start shows the Bedrock / Java start screen', page.url());
  await page.click('#pickJava');
  await page.waitForSelector('#tab-portal');
  check(await page.evaluate(pageEdition) === 'java', 'picking Java opens the toolkit in Java mode');
  check(!/edition=/.test(page.url()), 'the pick is taken off the address', page.url());
  check(await waitSettings(s => s.edition === 'java'), 'the app remembers Java');
  check(await menuChecked(app, 'Java Edition'), 'Edition menu shows Java');
  check((await page.evaluate(() => document.querySelector('.eyebrow').innerText)).toLowerCase().includes('java'), 'toolkit header says Java Edition');

  // Edition menu: back to Bedrock (the page saves it and reloads).
  await clickEdition(app, 'Bedrock Edition');
  check(await waitPage(page, () => document.documentElement.getAttribute('data-edition') === 'bedrock' && !!document.getElementById('tab-portal')),
    'Edition menu switches the toolkit to Bedrock');
  check(await waitSettings(s => s.edition === 'bedrock'), 'the app remembers Bedrock');
  await page.waitForSelector('#tab-portal');
  console.log(`${INFO.productName} ${INFO.version} (${INFO.flavor}) at ${page.url()}`);

  check(page.url().startsWith('bt://toolkit/'), 'toolkit opens from inside the app', page.url());
  check((await page.title()).includes('Hotbar Tools'), 'toolkit title', await page.title());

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
    backup = fs.readdirSync(saves).find(f => f.startsWith('hotbar-tools-backup-') && f.endsWith('.json'));
  }
  check(!!backup, 'File > Back up everything saves a backup file', backup || 'nothing saved');
  if (backup) {
    const j = JSON.parse(fs.readFileSync(path.join(saves, backup), 'utf8'));
    // app stays 'bedrock-toolkit': it marks the file format, so backups from before the rename still restore.
    check(j.app === 'bedrock-toolkit' && JSON.stringify(j).includes('apptest'), 'backup holds the saved data');
  }

  // Behavior pack: goes to Downloads and is handed to Minecraft.
  await page.evaluate(() => downloadPack('apptest', 'App test', ['say Hotbar Tools app test']));
  let pack = null;
  for (let i = 0; i < 50 && !pack; i++) {
    await page.waitForTimeout(200);
    pack = fs.readdirSync(downloads).find(f => f.endsWith('.mcpack'));
  }
  check(!!pack, 'behavior pack is saved to Downloads', pack || 'none');
  await page.waitForTimeout(500);
  const opened = await app.evaluate(() => global.__opened);
  check(opened.some(([k, p]) => k === 'path' && p.endsWith('.mcpack')), 'behavior pack is opened in Minecraft');

  // Java data pack: goes into the picked world's datapacks folder.
  await clickEdition(app, 'Java Edition');
  check(await waitPage(page, () => document.documentElement.getAttribute('data-edition') === 'java' && typeof downloadPack === 'function'), 'Edition menu switches to Java');
  await page.evaluate(() => downloadPack('apptest', 'App test', ['say Java app test']));
  const dpDir = path.join(world, 'datapacks');
  let dp = null;
  for (let i = 0; i < 50 && !dp; i++) {
    await page.waitForTimeout(200);
    dp = fs.existsSync(dpDir) && fs.readdirSync(dpDir).find(f => f.endsWith('-datapack.zip'));
  }
  check(!!dp, 'Java data pack goes into the world\'s datapacks folder', dp || 'none');
  if (dp) {
    const zip = fs.readFileSync(path.join(dpDir, dp)).toString('latin1');
    check(zip.includes('pack.mcmeta') && zip.includes('data/toolkit/function/apptest.mcfunction'), 'data pack has pack.mcmeta and the function');
  }
  check(!fs.readdirSync(downloads).some(f => f.endsWith('-datapack.zip')), 'data pack is not also dropped in Downloads');
  await clickEdition(app, 'Bedrock Edition');
  await waitPage(page, () => document.documentElement.getAttribute('data-edition') === 'bedrock' && !!document.getElementById('tab-portal'));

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

  // Overlays: a card's pop-out button opens just that card in a small window on top of everything.
  await page.evaluate(() => showTab('portal'));
  check(await page.evaluate(() => document.querySelectorAll('.bt-popbtn').length) > 30, 'every card has a pop-out button');
  await page.click('#panel-portal .pane .bt-popbtn');
  const ov = await windowWhere(app, u => u.includes('widget=nether-portal-calculator'));
  watch(ov, 'overlay', errors, requests);
  await ov.waitForLoadState('load');
  await waitPage(ov, () => document.documentElement.classList.contains('bt-wready') && !!document.querySelector('.bt-wbar'));
  let wins = await overlayWins(app);
  check(wins.length === 1 && wins[0].top && (process.platform === 'linux' || !wins[0].maximizable), 'pop-out opens an always-on-top overlay window', JSON.stringify(wins));
  const only = await ov.evaluate(() => ({
    cards: [...document.querySelectorAll('.pane')].filter(p => p.offsetParent !== null).length,
    calc: !!document.getElementById('px').offsetParent,
    rail: !document.querySelector('.hotbar').offsetParent,
    buttons: [...document.querySelectorAll('.bt-wb')].filter(b => !b.hidden).length,
  }));
  check(only.cards === 1 && only.calc && only.rail && only.buttons === 6, 'overlay shows only that card, under a bar with its buttons', JSON.stringify(only));
  await ov.click('.bt-wfade');
  await waitPage(ov, () => true, 500);
  wins = await overlayWins(app);
  check(Math.abs(wins[0].opacity - 0.85) < 0.01, 'see-through button fades the overlay', String(wins[0].opacity));
  await ov.click('.bt-wthru');
  check(await waitSettings(s => (s.overlayState || {})['toolkit:nether-portal-calculator'].through === true), 'click-through turns on');
  await ov.click('.bt-wthru');
  check(await waitSettings(s => {
    const o = (s.overlayState || {})['toolkit:nether-portal-calculator'] || {};
    return o.through === false && o.opacity === 0.85 && !!o.bounds;
  }), 'overlay settings and place are saved');
  await ov.click('.bt-wtips');
  check(await ov.evaluate(() => !document.documentElement.classList.contains('bt-tips-off')), 'tips button shows the help text');
  const listed = await overlayMenuItem(app, 'Pop out a card', 'Portals');
  check(!!listed && listed.count >= 4, 'Overlay > Pop out a card lists the toolkit\'s cards', JSON.stringify(listed));
  // A portal saved in the overlay reaches the main window (it reloads, or offers to when it's in use).
  await ov.fill('#pName', 'Overlay portal');
  await ov.click('#pSave');
  await waitPage(page, () => document.body.innerText.includes('Overlay portal') || !!document.querySelector('.bt-toast:not([hidden])'), 6000);
  if (await page.evaluate(() => !!document.querySelector('.bt-toast:not([hidden])')).catch(() => false)) await page.click('.bt-toast .btn.primary');
  check(await waitPage(page, () => document.body.innerText.includes('Overlay portal'), 8000), 'main window picks up a portal saved in an overlay');
  // The hotkey's menu twin hides and shows every overlay.
  await clickOverlayMenu(app, ['^Hide overlays']);
  wins = await overlayWins(app);
  check(wins.length === 1 && !wins[0].visible, 'Overlay > Hide overlays hides them');
  await clickOverlayMenu(app, ['^Show overlays']);
  wins = await overlayWins(app);
  check(wins.length === 1 && wins[0].visible && wins[0].top, 'Overlay > Show overlays brings them back on top');
  // Farm Schematics' build plan from the menu: its own build list in the bar.
  await clickOverlayMenu(app, 'Pop out a card', 'Farm Schematics', ['^Build plan']);
  const fov = await windowWhere(app, u => u.includes('widget=layers'));
  watch(fov, 'farm overlay', errors, requests);
  await fov.waitForLoadState('load');
  await waitPage(fov, () => document.documentElement.classList.contains('bt-wready'));
  const farmOv = await fov.evaluate(() => ({ plan: document.getElementById('plan').getBoundingClientRect().height > 50, pick: document.querySelectorAll('.bt-wsel option').length, picker: !document.getElementById('pickers').offsetParent }));
  check(farmOv.plan && farmOv.pick > 5 && farmOv.picker, 'farm build plan pops out with a build list', JSON.stringify(farmOv));
  const other = await fov.evaluate(() => [...document.querySelectorAll('.bt-wsel option')].find(o => !o.selected).value);
  await fov.selectOption('.bt-wsel', other);
  await waitPage(fov, () => true, 600);
  check(await fov.evaluate(id => location.hash === '#' + id && document.title.includes(document.getElementById('fName').textContent), other),
    'picking another build in the overlay shows it');
  await fov.click('.bt-wclose');
  await waitPage(page, () => true, 800);
  check(!(await overlayWins(app)).some(w => w.url.includes('widget=layers')) && await waitSettings(s => !(s.openOverlays || []).some(o => o.key === 'layers')),
    'closing an overlay forgets it');
  await clickOverlayMenu(app, 'Open my overlays when the app starts');
  check(await waitSettings(s => s.overlaysAtStart === true), 'Overlay > Open my overlays when the app starts is saved');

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

  // Ask at every start: the next start shows the start screen again, with the last pick marked.
  await app.evaluate(({ Menu }) => Menu.getApplicationMenu().items.find(i => i.label === 'Edition').submenu.items.find(i => i.label.startsWith('Ask which edition')).click());
  check(await waitSettings(s => s.askEdition === true), 'Edition > Ask which edition at start is saved');
  await app.close();

  // Restart: data and window state kept.
  app = await launch();
  const p2 = await windowWhere(app, u => u.includes('edition.html'));
  await p2.waitForLoadState('load');
  await p2.waitForSelector('#pickBedrock');
  check(await p2.evaluate(() => document.getElementById('askAgain').checked && !!document.querySelector('#pickBedrock .tag')),
    'start screen comes back when asked, with Bedrock marked as last used');
  await p2.click('#pickBedrock');
  await p2.waitForSelector('#tab-portal');
  check(await p2.evaluate(pageEdition) === 'bedrock', 'picking Bedrock opens the toolkit in Bedrock mode');
  const kept = await p2.evaluate(() => localStorage.getItem('bt.apptest'));
  check(kept === JSON.stringify({ saved: 42 }), 'saved data survives a restart');
  const settings = JSON.parse(fs.readFileSync(path.join(userData, 'app-settings.json'), 'utf8'));
  check(settings.window && settings.window.bounds && settings.theme === 'dark', 'window size and theme are remembered');
  const ov2 = await windowWhere(app, u => u.includes('widget=nether-portal-calculator'), 10000).catch(() => null);
  const reopened = await overlayWins(app);
  check(!!ov2 && reopened.length === 1 && Math.abs(reopened[0].opacity - 0.85) < 0.01 && reopened[0].top,
    'overlays come back after a restart, faded as they were', JSON.stringify(reopened));

  // Personal copy: a newer page in Downloads wins, an older one doesn't.
  if (INFO.liveFiles.length) {
    const src = fs.readFileSync(path.join(APP, 'stage', 'pages', INFO.pages.start), 'utf8');
    const live = path.join(downloads, INFO.pages.start);
    fs.writeFileSync(live, src.replace('<title>Hotbar Tools</title>', '<title>Hotbar Tools</title><meta name="bt-live-test" content="1">'));
    await p2.reload();
    await p2.waitForLoadState('load');
    check(await p2.evaluate(() => !!document.querySelector('meta[name="bt-live-test"]')), 'newer toolkit in Downloads is used');
    // A copy saved before the rename still says Bedrock Toolkit in its title: it counts as the toolkit too.
    fs.writeFileSync(live, src.replace('<title>Hotbar Tools</title>', '<title>Bedrock Toolkit</title><meta name="bt-live-test" content="old-name">'));
    await p2.reload();
    await p2.waitForLoadState('load');
    check(await p2.evaluate(() => (document.querySelector('meta[name="bt-live-test"]') || {}).content === 'old-name'),
      'a toolkit in Downloads from before the rename is used too');
    const old = new Date(Date.parse(INFO.builtAt) - 86400000);
    fs.utimesSync(live, old, old);
    await p2.reload();
    await p2.waitForLoadState('load');
    check(await p2.evaluate(() => !document.querySelector('meta[name="bt-live-test"]')), 'older copy in Downloads is ignored');
    fs.writeFileSync(live, '<!doctype html><title>Something else</title>');
    await p2.reload();
    await p2.waitForLoadState('load');
    check((await p2.title()).includes('Hotbar Tools'), 'an unrelated file with the same name is ignored');
  }
  await app.close();

  // Without the test's own data folder, saved data goes where copies from before the rename kept it:
  // %APPDATA%\My Bedrock Toolkit (or Bedrock Toolkit), not a new Hotbar Tools folder. Only where that can't touch
  // a real one: on Linux (config folder moved into the test's temp folder) or on a CI machine.
  if (process.platform === 'linux' || process.env.CI) {
    const env = { ...process.env, BT_DOWNLOADS: downloads, BT_NO_UPDATES: '1', XDG_CONFIG_HOME: path.join(tmp, 'config') };
    delete env.BT_USER_DATA;
    const opts = { env, timeout: 60000 };
    if (process.env.APP_EXE) opts.executablePath = process.env.APP_EXE;
    else opts.args = [APP];
    if (process.platform === 'linux') (opts.args = opts.args || []).push('--no-sandbox', '--disable-gpu');
    const app3 = await electron.launch(opts);
    const where = await app3.evaluate(({ app }) => ({ data: app.getPath('userData'), appData: app.getPath('appData'), name: app.getName() }));
    check(where.data === path.join(where.appData, INFO.dataFolder) && /Bedrock Toolkit$/.test(INFO.dataFolder),
      `saved data stays in the folder older copies used (${INFO.dataFolder})`, where.data);
    check(where.name === INFO.productName && /Hotbar Tools$/.test(where.name), 'the app goes by its new name', where.name);
    await app3.close();
  }

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
  process.exit(failures ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
