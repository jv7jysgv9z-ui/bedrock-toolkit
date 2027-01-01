#!/usr/bin/env node
/*
 * Starts the desktop app against a pretend GitHub on this PC and checks that new pages from the
 * repo really reach it: the window picks them up by itself while nobody is using it, keeps them
 * after a restart with no internet, leaves a window someone is using alone until it is reloaded,
 * and (your copy) brings the toolkit page in Downloads up to date. Also checks the website's short
 * links (bt://toolkit/farms) that the public pages from the repo use.
 *
 * With a packaged Windows app (APP_EXE) it also checks the app's own updates: a pretend newer
 * release is found, its installer downloaded and checked, and Help offers "Restart to update"
 * (the pretend installer is never run).
 *
 *   node test/updates-app.js                       # the staged copy with the local Electron
 *   APP_EXE=path/to/app.exe node test/updates-app.js
 *
 * On Linux without a screen, run it under xvfb-run.
 */
'use strict';
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { _electron: electron } = require('playwright-core');
const { blobSha } = require('../src/page-updates');

const APP = path.resolve(__dirname, '..');
const STAGE = path.join(APP, 'stage');
const INFO = JSON.parse(fs.readFileSync(path.join(STAGE, 'build-info.json'), 'utf8'));
const START = INFO.pages.start;
const builtStart = fs.readFileSync(path.join(STAGE, 'pages', START), 'utf8');
const marked = mark => Buffer.from(builtStart.replace('</head>', `<meta name="bt-update-test" content="${mark}"></head>`));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-updates-test-'));
const userData = path.join(tmp, 'user-data');
const downloads = path.join(tmp, 'downloads');
fs.mkdirSync(downloads);

let failures = 0;
function check(ok, what, extra) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${extra ? ' (' + extra + ')' : ''}`);
  if (!ok) failures++;
}

// A pretend newer release for the app's own updates (packaged Windows app only).
const APP_UPDATES = !!process.env.APP_EXE && process.platform === 'win32';
const fakeSetup = Buffer.from('not really an installer');
const feed = [
  'version: 99.0.0',
  'files:',
  '  - url: Fake-Setup-99.0.0.exe',
  `    sha512: ${crypto.createHash('sha512').update(fakeSetup).digest('base64')}`,
  `    size: ${fakeSetup.length}`,
  'path: Fake-Setup-99.0.0.exe',
  `sha512: ${crypto.createHash('sha512').update(fakeSetup).digest('base64')}`,
  "releaseDate: '2026-12-22T00:00:00.000Z'",
  '',
].join('\n');

// The repo as the app sees it: the contents API for the update folder, and raw files.
const gh = { files: { [START]: marked('v1') }, down: false, hits: 0 };
const server = http.createServer((req, res) => {
  if (gh.down) { req.socket.destroy(); return; }
  gh.hits++;
  const url = new URL(req.url, 'http://x');
  const base = `http://127.0.0.1:${server.address().port}`;
  if (url.pathname === `/api/repos/${INFO.updates.repo}/contents/${INFO.updates.dir}`) {
    const list = Object.keys(INFO.updates.pages).map(name => {
      const buf = gh.files[name] || fs.readFileSync(path.join(STAGE, 'pages', name));
      return { name, type: 'file', sha: blobSha(buf), size: buf.length, download_url: `${base}/raw/${encodeURIComponent(name)}` };
    });
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(list));
    return;
  }
  if (url.pathname === `/release/${INFO.updates.channel}.yml`) { res.writeHead(200); res.end(feed); return; }
  if (url.pathname === '/release/Fake-Setup-99.0.0.exe') { res.writeHead(200); res.end(fakeSetup); return; }
  const m = url.pathname.match(/^\/raw\/(.+)$/);
  if (m && gh.files[decodeURIComponent(m[1])]) {
    res.writeHead(200);
    res.end(gh.files[decodeURIComponent(m[1])]);
    return;
  }
  res.writeHead(404);
  res.end();
});

async function launch() {
  const opts = {
    env: {
      ...process.env,
      BT_USER_DATA: userData,
      BT_DOWNLOADS: downloads,
      BT_UPDATES: 'on',
      BT_UPDATE_API: `http://127.0.0.1:${server.address().port}/api`,
      ...(APP_UPDATES ? { BT_APP_UPDATE_URL: `http://127.0.0.1:${server.address().port}/release`, BT_TEST_INSTALLED: '1' } : {}),
    },
    timeout: 60000,
  };
  delete opts.env.BT_NO_UPDATES;
  if (process.env.APP_EXE) opts.executablePath = process.env.APP_EXE;
  else opts.args = [APP];
  if (process.platform === 'linux') (opts.args = opts.args || []).push('--no-sandbox', '--disable-gpu');
  return electron.launch(opts);
}

async function startPage(app) {
  const end = Date.now() + 20000;
  while (Date.now() < end) {
    for (const w of app.windows()) {
      try {
        const rel = decodeURI(new URL(w.url()).pathname).replace(/^\//, '') || START;
        if (rel === START) return w;
      } catch (e) { /* not loaded yet */ }
    }
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('the toolkit window never opened');
}

async function markOf(page) {
  try {
    return await page.evaluate(() => (document.querySelector('meta[name="bt-update-test"]') || {}).content || null);
  } catch (e) {
    return 'reloading';
  }
}

async function waitForMark(page, want, ms = 20000) {
  const end = Date.now() + ms;
  let got;
  while (Date.now() < end) {
    got = await markOf(page);
    if (got === want) return got;
    await new Promise(r => setTimeout(r, 250));
  }
  return got;
}

async function main() {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  // Skip the Bedrock / Java start screen (apps with the edition picker show it on first launch).
  fs.mkdirSync(userData, { recursive: true });
  fs.writeFileSync(path.join(userData, 'app-settings.json'), JSON.stringify({ edition: 'bedrock' }));

  // Your copy: an out-of-date toolkit page sits in Downloads, saved before the rename (so its title says Bedrock Toolkit).
  const inDownloads = path.join(downloads, START);
  if (INFO.liveFiles.length) {
    const old = marked('old').toString('utf8');
    check(old.includes('<title>Hotbar Tools</title>'), 'the built toolkit page is called Hotbar Tools');
    fs.writeFileSync(inDownloads, old.replace('<title>Hotbar Tools</title>', '<title>Bedrock Toolkit</title>'));
    const before = new Date(Date.parse(INFO.builtAt) - 86400000);
    fs.utimesSync(inDownloads, before, before);
  }

  let app = await launch();
  let page = await startPage(app);
  const first = await waitForMark(page, 'v1');
  check(first === 'v1', 'a newer page from the repo shows up without touching anything', String(first));
  if (first !== 'v1') console.log(fs.readFileSync(path.join(userData, 'updates.log'), 'utf8'));
  if (INFO.liveFiles.length) {
    let same = false;
    for (let i = 0; i < 40 && !same; i++) {
      same = fs.readFileSync(inDownloads).equals(gh.files[START]);
      if (!same) await new Promise(r => setTimeout(r, 250));
    }
    check(same, 'the toolkit page in Downloads is brought up to date');
  }
  const state = JSON.parse(fs.readFileSync(path.join(userData, 'page-updates', 'state.json'), 'utf8'));
  check(state.pages[START] && state.pages[START].sha === blobSha(gh.files[START]), 'the download is saved with its git hash');

  if (APP_UPDATES) {
    let label = null;
    for (let i = 0; i < 120 && !label; i++) {
      label = await app.evaluate(({ Menu }) => {
        const help = Menu.getApplicationMenu().items.find(x => x.label === 'Help');
        const item = help && help.submenu.items.find(x => /^Restart to update/.test(x.label));
        return item ? item.label : null;
      });
      if (!label) await new Promise(r => setTimeout(r, 500));
    }
    check(label === 'Restart to update to 99.0.0', 'a newer version of the app is downloaded, checked and offered', label || 'nothing');
  }

  // Short links like the website's.
  const farmShort = INFO.pages.farm.replace(/\.html$/, '');
  await page.goto(`bt://toolkit/${encodeURIComponent(farmShort)}`);
  const farmTitle = await page.title();
  check(/farm/i.test(farmTitle) && !/not found/i.test(farmTitle), `bt://toolkit/${farmShort} opens ${INFO.pages.farm}`, `${farmTitle} at ${page.url()}`);
  await page.goto('bt://toolkit/');
  await page.waitForLoadState('load');
  check(await markOf(page) === 'v1', 'bt://toolkit/ serves the updated start page');
  await app.close();

  // Restart with no internet: the update made after this build is still used.
  gh.down = true;
  app = await launch();
  page = await startPage(app);
  await page.waitForLoadState('load');
  check(await markOf(page) === 'v1', 'offline, the downloaded page is still used after a restart');
  await app.close();
  gh.down = false;

  // A window someone is using isn't reloaded under them.
  app = await launch();
  page = await startPage(app);
  check(await waitForMark(page, 'v1') === 'v1', 'restarted online: still the repo page');
  await page.mouse.click(5, 5);
  await page.keyboard.press('Shift');
  gh.files[START] = marked('v2');
  await app.evaluate(({ BrowserWindow, Menu, dialog }) => {
    // Ask for a check now with File > Page updates > Check for new pages now (its message box answered).
    const find = items => {
      for (const i of items) {
        if (i.label === 'Check for new pages now') return i;
        if (i.submenu) { const f = find(i.submenu.items); if (f) return f; }
      }
      return null;
    };
    const item = find(Menu.getApplicationMenu().items);
    dialog.showMessageBox = async () => ({ response: 0 });
    item.click(item, BrowserWindow.getAllWindows()[0]);
  });
  let fresh = false;
  for (let i = 0; i < 40 && !fresh; i++) {
    const st = JSON.parse(fs.readFileSync(path.join(userData, 'page-updates', 'state.json'), 'utf8'));
    fresh = st.pages[START] && st.pages[START].sha === blobSha(gh.files[START]);
    if (!fresh) await new Promise(r => setTimeout(r, 250));
  }
  check(fresh, 'Check for new pages now downloads the next update');
  await new Promise(r => setTimeout(r, 1000));
  check(await markOf(page) === 'v1', 'a window someone is using is left alone');
  await page.reload();
  await page.waitForLoadState('load');
  check(await markOf(page) === 'v2', 'it shows the new page once reloaded');

  // Built-in only: the repo is left alone.
  await app.evaluate(({ Menu }) => {
    const find = items => {
      for (const i of items) {
        if (i.label === 'Only use the pages built into the app') return i;
        if (i.submenu) { const f = find(i.submenu.items); if (f) return f; }
      }
      return null;
    };
    const item = find(Menu.getApplicationMenu().items);
    item.click(item);
  });
  await new Promise(r => setTimeout(r, 1500));
  page = await startPage(app);
  await page.waitForLoadState('load');
  check(await markOf(page) === null, '"Only use the pages built into the app" goes back to the built-in page');
  await app.close();

  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
  process.exit(failures ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
