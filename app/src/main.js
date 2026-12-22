/*
 * Bedrock Toolkit desktop app: the main process.
 *
 * The pages (toolkit, Farm Schematics, World Viewer) are served from inside the app at
 * bt://toolkit/, so they share one origin and one set of saved data, links between them work
 * like on the website, and nothing needs the internet. Links to other sites open in the
 * normal browser. Downloads get a proper Save dialog, behavior packs can go straight into
 * Minecraft and data packs straight into a Java world. The first time it starts (or every time,
 * if you ask) it shows a start screen where you pick Bedrock or Java.
 */
'use strict';
const {
  app, BrowserWindow, Menu, clipboard, dialog, ipcMain, nativeTheme, net, protocol, screen, session, shell,
} = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { Notification } = require('electron');
const { PageUpdates } = require('./page-updates');
const { startAppUpdates } = require('./app-updates');

const SCHEME = 'bt';
const HOST = 'toolkit';
const ORIGIN = `${SCHEME}://${HOST}`;
const STAGE = path.join(__dirname, '..', 'stage');
const PAGES = path.join(STAGE, 'pages');
const INFO = JSON.parse(fs.readFileSync(path.join(STAGE, 'build-info.json'), 'utf8'));
const BUILT_AT = Date.parse(INFO.builtAt);

// The toolkit's tabs, in rail order (ids from the page's TABS list).
const TOOLS = [
  ['portal', 'Portals'], ['commands', 'Commands'], ['anvil', 'Anvil'], ['build', 'Build'],
  ['villagers', 'Trades'], ['brewing', 'Brewing'], ['farms', 'Farms'], ['mining', 'Mining'],
  ['combat', 'Combat'], ['redstone', 'Redstone'], ['world', 'World'],
];
const PACK_FILE = /\.(mcpack|mcaddon|mcworld|mctemplate)$/i;
const DATAPACK_FILE = /-datapack\.zip$/i; // the toolkit's Java data packs
const EDITIONS = ['bedrock', 'java'];
const PICKER = 'edition.html'; // the start screen (app/pages/edition.html)
const BG = { light: '#F3F1EC', dark: '#0F1216' };

// Tests point these somewhere disposable.
app.setName(INFO.productName);
// Saved data lives in %APPDATA%\<product name>, so your copy and the shareable copy never mix.
app.setPath('userData', process.env.BT_USER_DATA || path.join(app.getPath('appData'), INFO.productName));
if (process.env.BT_DOWNLOADS) app.setPath('downloads', process.env.BT_DOWNLOADS);
if (process.platform === 'win32') app.setAppUserModelId(INFO.appId);

protocol.registerSchemesAsPrivileged([{
  scheme: SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
}]);

/* ---------- settings (window size, zoom, theme, where pages come from) ---------- */

const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'app-settings.json');
let settings = {};
function loadSettings() {
  try { settings = JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf8')) || {}; } catch (e) { settings = {}; }
}
function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(SETTINGS_FILE()), { recursive: true });
    fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(settings, null, 2));
  } catch (e) { /* not worth bothering anyone about */ }
}

/* ---------- edition (Bedrock or Java) ---------- */

// The toolkit saves the edition itself (bt.edition) and shows it as data-edition on the page. The app keeps
// a copy so it can open the toolkit set up for it, tick the Edition menu and know when to show the start screen.
function edition() {
  return EDITIONS.includes(settings.edition) ? settings.edition : null;
}
function editionArg(argv) {
  const a = (argv.find(x => x.startsWith('--edition=')) || '').slice(10).toLowerCase();
  return EDITIONS.includes(a) ? a : null;
}
// The page reads ?edition= once, saves it and takes it off the address.
function toolkitUrl(hash) {
  const ed = edition();
  return `${ORIGIN}/${encodeURI(INFO.pages.start)}${ed ? '?edition=' + ed : ''}${hash ? '#' + hash : ''}`;
}
function pickerUrl(hash) {
  const q = new URLSearchParams();
  if (edition()) q.set('current', edition());
  if (settings.askEdition) q.set('ask', '1');
  const qs = q.toString();
  return `${ORIGIN}/${PICKER}${qs ? '?' + qs : ''}${hash ? '#' + hash : ''}`;
}
function rememberEdition(ed) {
  if (!EDITIONS.includes(ed) || settings.edition === ed) return;
  settings.edition = ed;
  saveSettings();
  buildMenu();
}
function hashOf(url) {
  try { return new URL(url).hash.slice(1); } catch (e) { return ''; }
}
// Every open toolkit window switches (the page saves the choice and reloads); the start screen goes on to the toolkit.
function switchEdition(ed) {
  rememberEdition(ed);
  const wins = BrowserWindow.getAllWindows().filter(w => [INFO.pages.start, PICKER].includes(pageOf(w.webContents.getURL())));
  if (!wins.length) {
    const w = mainWindow || createMainWindow();
    focusWindow(w);
    load(w, toolkitUrl());
    return;
  }
  for (const w of wins) {
    if (pageOf(w.webContents.getURL()) === PICKER) load(w, toolkitUrl(hashOf(w.webContents.getURL())));
    else w.webContents.executeJavaScript(`typeof setEdition==='function'?setEdition(${JSON.stringify(ed)}):location.reload()`).catch(() => {});
  }
}
function showPicker() {
  const w = windowShowing(INFO.pages.start) || mainWindow || createMainWindow();
  focusWindow(w);
  load(w, pickerUrl());
}

/* ---------- where each page comes from ---------- */

// 'auto'    the newest pages: the repo's copy on GitHub when it differs from this build's (see
//           page-updates.js), otherwise a copy in the folder (Downloads unless another was
//           picked) when it is newer than this build
// 'builtin' always use the pages built into the app
// 'folder'  always use the picked folder's copy when it has one
const UPDATES = INFO.updates || {};
// Builds made from main get updates; tests and branch builds keep their own pages. BT_NO_UPDATES stops them,
// BT_UPDATES=on turns them on in any build (tests, trying it out).
const updatesOn = () => (!!UPDATES.enabled || process.env.BT_UPDATES === 'on') && !process.env.BT_NO_UPDATES;
let pageUpdates = null; // set up once the app is ready (it needs the user data folder)
let appUpdates = null;

function pageSource() {
  if (!INFO.liveFiles.length && !updatesOn()) return 'builtin';
  const modes = INFO.liveFiles.length ? ['auto', 'builtin', 'folder'] : ['auto', 'builtin'];
  return modes.includes(settings.pageSource) ? settings.pageSource
    : (INFO.liveFolderDefault || updatesOn() ? 'auto' : 'builtin');
}
function liveFolder() {
  return settings.liveFolder && fs.existsSync(settings.liveFolder) ? settings.liveFolder : app.getPath('downloads');
}

// Returns the outside copy of a page to use instead of the built-in one, or null.
function livePage(rel) {
  return repoPage(rel) || folderPage(rel);
}

// The repo's newer copy of a page (downloaded by page-updates.js), or null.
function repoPage(rel) {
  if (!pageUpdates || pageSource() !== 'auto') return null;
  const cur = pageUpdates.current(rel);
  return cur ? { file: cur.file, mtime: cur.mtime, from: 'repo' } : null;
}

// A copy of the page in the folder (Downloads unless another was picked), or null.
function folderPage(rel) {
  const entry = INFO.liveFiles.find(f => f.name === rel);
  const mode = pageSource();
  if (!entry || mode === 'builtin') return null;
  const file = path.join(liveFolder(), entry.name);
  try {
    const st = fs.statSync(file);
    if (!st.isFile()) return null;
    if (mode === 'auto' && st.mtimeMs <= BUILT_AT) return null;
    // Only take it if it really is that page (same title near the top).
    const fd = fs.openSync(file, 'r');
    const head = Buffer.alloc(8192);
    const n = fs.readSync(fd, head, 0, head.length, 0);
    fs.closeSync(fd);
    if (!head.toString('utf8', 0, n).includes(`<title>${entry.title}</title>`)) return null;
    return { file, mtime: st.mtime, from: 'folder' };
  } catch (e) {
    return null;
  }
}

function describeSources() {
  const lines = [...new Set(Object.values(INFO.pages))].map(name => {
    const live = livePage(name);
    if (!live) return `${name}: built in`;
    return live.from === 'repo'
      ? `${name}: newer copy from GitHub (${live.mtime.toLocaleString()})`
      : `${name}: from ${path.dirname(live.file)} (${live.mtime.toLocaleString()})`;
  });
  if (pageUpdates && pageSource() === 'auto') {
    const s = pageUpdates.summary();
    lines.push('', s.checkedAt ? `Last checked GitHub for new pages: ${s.checkedAt.toLocaleString()}.` : 'Hasn\'t reached GitHub for new pages yet.');
    if (s.error) lines.push(`The last check didn't work: ${s.error}`);
  } else if (updatesOn()) {
    lines.push('', 'Page updates from GitHub are off (File > Page updates).');
  }
  return lines.join('\n');
}

/* ---------- updates from the repo ---------- */

function log(msg) {
  try {
    const f = path.join(app.getPath('userData'), 'updates.log');
    try { if (fs.statSync(f).size > 256 * 1024) fs.renameSync(f, f + '.old'); } catch (e) { /* no log yet */ }
    fs.appendFileSync(f, `${new Date().toISOString()} ${msg}\n`);
  } catch (e) { /* not worth bothering anyone about */ }
}

function notify(title, body, onClick) {
  try {
    if (!Notification.isSupported()) return;
    const n = new Notification({ title, body, icon: path.join(PAGES, 'app-icon.png') });
    if (onClick) n.on('click', onClick);
    n.show();
  } catch (e) { /* no notifications on this PC */ }
}

// Windows someone has clicked or typed in. Those aren't reloaded under them when new pages arrive.
const touched = new Set();

function startUpdates() {
  if (!updatesOn()) return;
  if (UPDATES.pages && UPDATES.repo) {
    pageUpdates = new PageUpdates({
      repo: UPDATES.repo,
      branch: UPDATES.branch,
      dir: UPDATES.dir,
      builtin: UPDATES.pages,
      builtAt: BUILT_AT,
      folder: path.join(app.getPath('userData'), 'page-updates'),
      fetch: (u, init) => net.fetch(u, init),
      api: process.env.BT_UPDATE_API, // tests only
      log,
    });
    checkPages();
    setInterval(checkPages, 3 * 3600 * 1000);
  }
  appUpdates = startAppUpdates({ channel: UPDATES.channel || 'latest', log, onState: appUpdateChanged });
}

async function checkPages() {
  if (!pageUpdates || pageSource() !== 'auto') return null;
  const result = await pageUpdates.check();
  if (result.changed.length) pagesChanged(result.changed);
  if (result.ok) mirrorToFolder();
  return result;
}

// New pages are in: windows nobody has used yet just reload; the rest get a note.
function pagesChanged(names) {
  buildMenu();
  const waiting = [];
  for (const w of BrowserWindow.getAllWindows()) {
    const c = w.webContents;
    const page = pageOf(c.getURL());
    log(`new pages (${names.join(', ')}): window on ${page || 'nothing yet'}${touched.has(c.id) ? ', in use' : ''}${c.isLoading() ? ', loading' : ''}`);
    if (page && !names.includes(page)) continue;
    if (touched.has(c.id)) {
      if (page) waiting.push(w);
    } else if (!page || c.isLoading()) {
      // Still opening (maybe with the old copy): look again once it's done.
      c.once('did-finish-load', () => {
        if (!touched.has(c.id) && names.includes(pageOf(c.getURL()))) c.reload();
      });
    } else {
      c.reload();
    }
  }
  if (waiting.length) {
    notify('New toolkit pages are ready', 'Press F5 (or click here) to load them.',
      () => waiting.forEach(w => { if (!w.isDestroyed()) w.webContents.reload(); }));
  }
}

// Your copy also keeps the toolkit pages already in Downloads (or the picked folder) the same as the
// repo, for opening them in a browser. Only files that are really those pages get replaced.
function mirrorToFolder() {
  if (!INFO.liveFiles.length || pageSource() !== 'auto' || settings.mirrorPages === false) return;
  for (const entry of INFO.liveFiles) {
    const cur = pageUpdates.current(entry.name);
    const source = cur ? cur.file
      : (pageUpdates.state.listing[entry.name] === UPDATES.pages[entry.name] ? path.join(PAGES, entry.name) : null);
    if (!source) continue;
    const target = path.join(liveFolder(), entry.name);
    try {
      const old = fs.readFileSync(target);
      if (!old.subarray(0, 8192).toString('utf8').includes(`<title>${entry.title}</title>`)) continue;
      const fresh = fs.readFileSync(source);
      if (old.equals(fresh)) continue;
      fs.writeFileSync(target + '.updating', fresh);
      fs.renameSync(target + '.updating', target);
      log(`brought ${target} up to date`);
    } catch (e) { /* not there, or open somewhere: leave it */ }
  }
}

function appUpdateChanged(s) {
  buildMenu();
  if (s.status === 'ready') {
    notify(`${INFO.productName} ${s.version} is ready`, 'It installs when you close the app. Click here to restart now.',
      () => appUpdates.installNow());
  } else if (s.status === 'available' && !s.installed && s.version !== settings.toldAboutVersion) {
    settings.toldAboutVersion = s.version;
    saveSettings();
    notify(`${INFO.productName} ${s.version} is out`, 'Click here to download it.', () => shell.openExternal(INFO.links.updates));
  }
}

async function checkForUpdatesNow() {
  const win = BrowserWindow.getFocusedWindow() || mainWindow || undefined;
  const [pages, own] = await Promise.all([checkPages(), appUpdates ? appUpdates.check() : null]);
  const lines = [];
  if (pages) {
    lines.push(!pages.ok ? `Couldn't reach GitHub for new pages (${pages.error}).`
      : pages.changed.length ? `New pages loaded: ${pages.changed.join(', ')}.` : 'The pages are the newest ones.');
  } else if (pageUpdates) {
    lines.push('Page updates are off (File > Page updates).');
  }
  if (own && own.status !== 'off') {
    lines.push({
      none: `${INFO.productName} ${INFO.version} is the newest version.`,
      checking: 'Still checking for a new version of the app.',
      downloading: `Downloading ${INFO.productName} ${own.version}. It installs when you close the app.`,
      ready: `${INFO.productName} ${own.version} is ready. It installs when you close the app (or Help > Restart to update).`,
      available: `${INFO.productName} ${own.version} is out: Help > Get the newest version.`,
      error: `Couldn't check for a new version of the app (${own.error}).`,
    }[own.status] || '');
  }
  dialog.showMessageBox(win, {
    type: 'info',
    title: 'Updates',
    message: 'Updates',
    detail: lines.filter(Boolean).join('\n\n') || 'Updates come from GitHub in the copies of the app published there.',
    buttons: ['OK'],
    noLink: true,
  });
}

/* ---------- serving the pages ---------- */

// The pages ask Google for their fonts; the app carries its own copies.
function localizeFonts(html) {
  return html
    .replace(/<link rel="preconnect" href="https:\/\/fonts\.(?:googleapis|gstatic)\.com"[^>]*>\n?/g, '')
    .replace(/<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" rel="stylesheet">/g,
      '<link href="fonts/fonts.css" rel="stylesheet">');
}

function notFound(rel) {
  const home = encodeURI(INFO.pages.start);
  return new Response(
    `<!doctype html><meta charset="utf-8"><title>Not found</title><body style="font:16px system-ui;padding:40px">` +
    `<h1>That page isn't in the app</h1><p>${rel.replace(/[<>&"]/g, '')}</p><p><a href="${home}">Back to the toolkit</a></p>`,
    { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

async function handleRequest(request) {
  const url = new URL(request.url);
  if (url.host !== HOST) return new Response('Not found', { status: 404 });
  let rel;
  try { rel = decodeURIComponent(url.pathname).replace(/^\/+/, ''); } catch (e) { return notFound(url.pathname); }
  if (rel === '' || rel.endsWith('/')) rel += INFO.pages.start; // the website's "./" home links
  rel = withExtension(rel);
  const builtin = path.resolve(PAGES, rel);
  if (!builtin.startsWith(PAGES + path.sep)) return notFound(rel);
  const live = livePage(rel);
  let file = live ? live.file : builtin;
  if (rel === 'favicon.ico' && !fs.existsSync(file)) file = path.join(PAGES, 'app-icon.png'); // the tab icon Chromium asks for
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return notFound(rel);
  if (/\.html?$/i.test(file)) {
    const html = localizeFonts(await fs.promises.readFile(file, 'utf8'));
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
  }
  return net.fetch(pathToFileURL(file).toString());
}

// The website's short links ("farms" for farms.html), which the public pages from the repo use.
function withExtension(rel) {
  if (path.extname(rel) || !/^[\w .()-]+$/.test(rel)) return rel;
  const html = rel + '.html';
  return (UPDATES.pages && html in UPDATES.pages) || fs.existsSync(path.join(PAGES, html)) ? html : rel;
}

function pageUrl(name, hash) {
  return `${ORIGIN}/${encodeURI(name)}${hash ? '#' + hash : ''}`;
}
// (URL.origin is "null" for custom schemes, so compare the parts.)
function isInternal(u) {
  try { const x = new URL(u); return x.protocol === SCHEME + ':' && x.host === HOST; } catch (e) { return false; }
}
function openOutside(u) {
  if (/^(https?|mailto):/i.test(u)) shell.openExternal(u);
}

/* ---------- windows ---------- */

let mainWindow = null;

function currentTheme() {
  const t = settings.theme;
  return t === 'light' || t === 'dark' ? t : (nativeTheme.shouldUseDarkColors ? 'dark' : 'light');
}

function windowOptions(extra) {
  return {
    width: 1360,
    height: 900,
    minWidth: 420,
    minHeight: 480,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: BG[currentTheme()],
    icon: path.join(PAGES, 'app-icon.png'),
    title: INFO.productName,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      webviewTag: false,
    },
    ...extra,
  };
}

function visibleBounds(b) {
  if (!b || !Number.isFinite(b.x) || !Number.isFinite(b.y)) return null;
  const onScreen = screen.getAllDisplays().some(d => {
    const a = d.workArea;
    return b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 60;
  });
  return onScreen ? b : null;
}

function createMainWindow(hash, pick) {
  const saved = settings.window || {};
  const bounds = visibleBounds(saved.bounds);
  const win = new BrowserWindow(windowOptions(bounds ? { ...bounds } : {}));
  mainWindow = win;
  if (saved.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('close', () => {
    settings.window = { bounds: win.getNormalBounds(), maximized: win.isMaximized() };
    saveSettings();
  });
  win.on('closed', () => { if (mainWindow === win) mainWindow = null; });
  load(win, pick ? pickerUrl(hash) : toolkitUrl(hash));
  return win;
}

// loadURL rejects when another navigation starts first; that's fine.
function load(win, url) {
  win.loadURL(url).catch(() => {});
}

function focusWindow(win) {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

// Which page a window shows ("bt://toolkit/" is the start page, like the website's "./" links).
function pageOf(url) {
  try {
    if (!isInternal(url)) return null;
    const rel = decodeURIComponent(new URL(url).pathname).replace(/^\/+/, '');
    return rel === '' || rel.endsWith('/') ? rel + INFO.pages.start : withExtension(rel);
  } catch (e) { return null; }
}
function windowShowing(name) {
  return BrowserWindow.getAllWindows().find(w => pageOf(w.webContents.getURL()) === name);
}

// Opens a toolkit tab, in the window that already shows the toolkit if there is one.
function openTool(id) {
  const win = windowShowing(INFO.pages.start) || mainWindow;
  if (!win) return createMainWindow(id);
  focusWindow(win);
  if (windowShowing(INFO.pages.start) === win) {
    win.webContents.executeJavaScript(`typeof showTab==='function'?showTab(${JSON.stringify(id)}):(location.hash=${JSON.stringify(id)})`).catch(() => {});
  } else {
    load(win, pageUrl(INFO.pages.start, id));
  }
  return win;
}

// Farm Schematics and the World Viewer open in their own window, like a new tab on the website.
function openPage(name, hash) {
  const open = windowShowing(name);
  if (open) {
    focusWindow(open);
    if (hash) load(open, pageUrl(name, hash));
    return open;
  }
  const win = new BrowserWindow(windowOptions());
  win.once('ready-to-show', () => win.show());
  load(win, pageUrl(name, hash));
  return win;
}

function toolkitWindow() {
  const win = windowShowing(INFO.pages.start);
  if (win) { focusWindow(win); return Promise.resolve(win); }
  const w = mainWindow || createMainWindow();
  focusWindow(w);
  load(w, pageUrl(INFO.pages.start, 'world'));
  return new Promise(resolve => w.webContents.once('did-finish-load', () => resolve(w)));
}

// Backup and restore live on the toolkit's World tab; show it so its messages are visible.
function clickInToolkit(selector) {
  return toolkitWindow().then(win => win.webContents.executeJavaScript(
    `(()=>{ if(typeof showTab==='function') showTab('world'); const e=document.querySelector(${JSON.stringify(selector)}); if(e) e.click(); return !!e; })()`,
    true).catch(() => false));
}

/* ---------- every page: links, menus, permissions ---------- */

function wireContents(contents) {
  contents.setWindowOpenHandler(({ url }) => {
    if (isInternal(url)) {
      return { action: 'allow', overrideBrowserWindowOptions: windowOptions({ show: true }) };
    }
    openOutside(url);
    return { action: 'deny' };
  });
  contents.on('will-navigate', (event, url) => {
    if (!isInternal(url)) { event.preventDefault(); openOutside(url); }
  });
  contents.on('will-attach-webview', event => event.preventDefault());
  const id = contents.id;
  contents.on('input-event', (event, input) => {
    if (!/^mouse(Move|Enter|Leave)$/.test(input.type)) touched.add(id);
  });
  contents.once('destroyed', () => touched.delete(id));
  contents.on('zoom-changed', (event, direction) => setZoom(contents.getZoomLevel() + (direction === 'in' ? 0.5 : -0.5)));
  contents.on('did-finish-load', () => {
    if (typeof settings.zoom === 'number') contents.setZoomLevel(settings.zoom);
  });
  contents.on('context-menu', (event, p) => {
    const items = [];
    if (p.linkURL && /^(bt|https?|mailto):/i.test(p.linkURL)) {
      items.push(isInternal(p.linkURL)
        ? { label: 'Open in a new window', click: () => load(new BrowserWindow(windowOptions({ show: true })), p.linkURL) }
        : { label: 'Open in your browser', click: () => openOutside(p.linkURL) });
      if (!isInternal(p.linkURL)) items.push({ label: 'Copy link', click: () => clipboard.writeText(p.linkURL) });
      items.push({ type: 'separator' });
    }
    if (p.isEditable) {
      items.push(
        { role: 'undo', enabled: p.editFlags.canUndo }, { role: 'redo', enabled: p.editFlags.canRedo }, { type: 'separator' },
        { role: 'cut', enabled: p.editFlags.canCut }, { role: 'copy', enabled: p.editFlags.canCopy },
        { role: 'paste', enabled: p.editFlags.canPaste }, { type: 'separator' }, { role: 'selectAll' });
    } else if (p.selectionText && p.selectionText.trim()) {
      items.push({ role: 'copy' });
    }
    if (p.mediaType === 'image' || p.mediaType === 'canvas') {
      items.push({ label: 'Copy picture', click: () => contents.copyImageAt(p.x, p.y) });
    }
    while (items.length && items[items.length - 1].type === 'separator') items.pop();
    if (items.length) Menu.buildFromTemplate(items).popup({ window: BrowserWindow.fromWebContents(contents) || undefined });
  });
}

function setZoom(level) {
  const z = Math.max(-3, Math.min(4, Math.round(level * 2) / 2));
  settings.zoom = z;
  saveSettings();
  for (const w of BrowserWindow.getAllWindows()) w.webContents.setZoomLevel(z);
}

function focusedContents() {
  const w = BrowserWindow.getFocusedWindow() || mainWindow;
  return w ? w.webContents : null;
}

/* ---------- downloads ---------- */

function uniquePath(dir, name) {
  const ext = path.extname(name);
  const base = name.slice(0, name.length - ext.length);
  let p = path.join(dir, name);
  for (let i = 2; fs.existsSync(p); i++) p = path.join(dir, `${base} (${i})${ext}`);
  return p;
}

function wireDownloads(ses) {
  ses.on('will-download', (event, item, contents) => {
    const name = item.getFilename();
    const win = BrowserWindow.fromWebContents(contents) || mainWindow || undefined;
    const downloads = app.getPath('downloads');

    if (DATAPACK_FILE.test(name)) {
      const choice = dialog.showMessageBoxSync(win, {
        type: 'question',
        title: 'Data pack',
        message: `Add ${name} to a Java world?`,
        detail: 'Pick the world\'s folder and the pack goes into its datapacks folder. Then open the world '
          + '(or type /reload if it\'s open) and run the pack\'s function, as the toolkit explains.',
        buttons: ['Pick a world…', 'Save as…', 'Cancel'],
        defaultId: 0,
        cancelId: 2,
        noLink: true,
      });
      if (choice === 2) { event.preventDefault(); return; }
      if (choice === 0) {
        const saves = process.env.BT_MC_SAVES || path.join(app.getPath('appData'), '.minecraft', 'saves');
        const picked = dialog.showOpenDialogSync(win, {
          title: 'Pick your world\'s folder (in .minecraft\\saves)',
          defaultPath: fs.existsSync(saves) ? saves : app.getPath('appData'),
          properties: ['openDirectory'],
        });
        const world = picked && picked[0];
        if (!world) { event.preventDefault(); return; }
        if (fs.existsSync(path.join(world, 'level.dat'))) {
          const dir = path.join(world, 'datapacks');
          fs.mkdirSync(dir, { recursive: true });
          const target = path.join(dir, name); // a newer copy of the same pack replaces the old one
          item.setSavePath(target);
          item.once('done', (e, state) => {
            if (state !== 'completed') return;
            dialog.showMessageBox(win, {
              type: 'info',
              title: 'Data pack added',
              message: `${name} is in ${path.basename(world)}'s datapacks folder`,
              detail: 'Open the world, or type /reload if it\'s already open. /datapack list shows it as file/' + name + '.',
            });
          });
          return;
        }
        dialog.showMessageBoxSync(win, {
          type: 'warning',
          title: 'Not a world folder',
          message: 'That folder isn\'t a Minecraft world',
          detail: 'A world folder has a file called level.dat in it. Your worlds are in .minecraft\\saves. Pick where to save the pack instead.',
          buttons: ['OK'],
          noLink: true,
        });
      }
    }

    if (PACK_FILE.test(name)) {
      const choice = dialog.showMessageBoxSync(win, {
        type: 'question',
        title: 'Behavior pack',
        message: `Add ${name} to Minecraft?`,
        detail: 'Minecraft opens and imports the pack, and a copy is kept in your Downloads folder. '
          + 'Then turn the pack on in your world\'s settings and run its function, as the toolkit explains.',
        buttons: ['Open in Minecraft', 'Save as…', 'Cancel'],
        defaultId: 0,
        cancelId: 2,
        noLink: true,
      });
      if (choice === 2) { event.preventDefault(); return; }
      if (choice === 0) {
        const target = uniquePath(downloads, name);
        item.setSavePath(target);
        item.once('done', (e, state) => {
          if (state !== 'completed') return;
          shell.openPath(target).then(err => {
            if (!err) return;
            dialog.showMessageBox(win, {
              type: 'info',
              title: 'Saved',
              message: `${name} is in your Downloads folder`,
              detail: `Windows couldn't open it (${err}). Is Minecraft Bedrock installed? You can double-click the file later.`,
            });
          });
        });
        return;
      }
    }

    if (process.env.BT_TEST_SAVE_DIR) { item.setSavePath(uniquePath(process.env.BT_TEST_SAVE_DIR, name)); return; }
    const ext = path.extname(name).slice(1);
    item.setSaveDialogOptions({
      title: 'Save',
      defaultPath: path.join(downloads, name),
      filters: ext ? [{ name: ext.toUpperCase() + ' file', extensions: [ext] }, { name: 'All files', extensions: ['*'] }] : [],
    });
  });
}

/* ---------- menus ---------- */

function chooseFolder() {
  const picked = dialog.showOpenDialogSync(BrowserWindow.getFocusedWindow() || mainWindow, {
    title: 'Folder with your toolkit pages',
    defaultPath: liveFolder(),
    properties: ['openDirectory'],
  });
  if (!picked || !picked[0]) return;
  settings.liveFolder = picked[0];
  settings.pageSource = 'folder';
  saveSettings();
  reloadAll();
}

function setPageSource(mode) {
  settings.pageSource = mode;
  saveSettings();
  reloadAll();
  if (mode === 'auto') checkPages();
}

function reloadAll() {
  buildMenu();
  for (const w of BrowserWindow.getAllWindows()) w.webContents.reload();
}

function showAbout() {
  dialog.showMessageBox(BrowserWindow.getFocusedWindow() || mainWindow, {
    type: 'info',
    title: `About ${INFO.productName}`,
    message: `${INFO.productName} ${INFO.version}`,
    detail: [
      `Built ${new Date(INFO.builtAt).toLocaleString()}.`,
      '',
      describeSources(),
      '',
      'Everything works offline. Your portals, maps and settings are saved on this PC.',
      '',
      'NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.',
    ].join('\n'),
    buttons: ['OK'],
    noLink: true,
  });
}

function buildMenu() {
  const mode = pageSource();
  const fileMenu = [
    { label: 'New window', accelerator: 'CmdOrCtrl+N', click: () => load(new BrowserWindow(windowOptions({ show: true })), pageUrl(INFO.pages.start)) },
    { type: 'separator' },
    { label: 'Back up everything…', click: () => clickInToolkit('#bkAll') },
    { label: 'Restore a backup…', click: () => clickInToolkit('#bkLoad') },
  ];
  if (INFO.liveFiles.length || updatesOn()) {
    const folder = INFO.liveFiles.length > 0;
    const newest = !updatesOn() ? 'Use the newest copy (built in or in Downloads)'
      : folder ? 'Use the newest pages (from GitHub, or newer ones in Downloads)' : 'Use the newest pages from GitHub';
    const submenu = [
      { label: newest, type: 'radio', checked: mode === 'auto', click: () => setPageSource('auto') },
      { label: 'Only use the pages built into the app', type: 'radio', checked: mode === 'builtin', click: () => setPageSource('builtin') },
    ];
    if (folder) submenu.push({ label: 'Always use the pages in a folder…', type: 'radio', checked: mode === 'folder', click: chooseFolder });
    if (folder && updatesOn()) {
      submenu.push({ type: 'separator' }, {
        label: 'Keep the toolkit pages in Downloads up to date',
        type: 'checkbox',
        checked: settings.mirrorPages !== false,
        enabled: mode === 'auto',
        click: item => { settings.mirrorPages = item.checked; saveSettings(); if (item.checked) checkPages(); },
      });
    }
    submenu.push({ type: 'separator' });
    if (updatesOn()) submenu.push({ label: 'Check for new pages now', enabled: mode === 'auto', click: checkForUpdatesNow });
    submenu.push({ label: 'Which pages am I using?', click: showAbout });
    fileMenu.push({ type: 'separator' }, { label: 'Page updates', submenu });
  }
  fileMenu.push({ type: 'separator' }, { role: 'close', label: 'Close window' }, { role: 'quit', label: 'Exit' });

  const template = [
    { label: 'File', submenu: fileMenu },
    { role: 'editMenu' },
    {
      label: 'Go',
      submenu: [
        ...TOOLS.map(([id, label], i) => ({ label, accelerator: i < 9 ? `CmdOrCtrl+${i + 1}` : undefined, click: () => openTool(id) })),
        { type: 'separator' },
        { label: 'Farm Schematics', accelerator: 'CmdOrCtrl+Shift+F', click: () => openPage(INFO.pages.farm) },
        { label: 'World Viewer', accelerator: 'CmdOrCtrl+Shift+O', click: () => openPage(INFO.pages.world) },
        { type: 'separator' },
        { label: 'Back', accelerator: 'Alt+Left', click: () => { const c = focusedContents(); if (c && c.navigationHistory.canGoBack()) c.navigationHistory.goBack(); } },
        { label: 'Forward', accelerator: 'Alt+Right', click: () => { const c = focusedContents(); if (c && c.navigationHistory.canGoForward()) c.navigationHistory.goForward(); } },
      ],
    },
    {
      label: 'Edition',
      submenu: [
        { label: 'Bedrock Edition', type: 'radio', checked: edition() !== 'java', click: () => switchEdition('bedrock') },
        { label: 'Java Edition', type: 'radio', checked: edition() === 'java', click: () => switchEdition('java') },
        { type: 'separator' },
        { label: 'Ask which edition when the app starts', type: 'checkbox', checked: !!settings.askEdition, click: item => { settings.askEdition = item.checked; saveSettings(); } },
        { label: 'Show the edition start screen', click: showPicker },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { label: 'Reload', accelerator: 'F5', visible: false, click: () => { const c = focusedContents(); if (c) c.reload(); } },
        { type: 'separator' },
        { label: 'Actual size', accelerator: 'CmdOrCtrl+0', click: () => setZoom(0) },
        { label: 'Zoom in', accelerator: 'CmdOrCtrl+=', click: () => setZoom((settings.zoom || 0) + 0.5) },
        { label: 'Zoom in', accelerator: 'CmdOrCtrl+Plus', visible: false, click: () => setZoom((settings.zoom || 0) + 0.5) },
        { label: 'Zoom out', accelerator: 'CmdOrCtrl+-', click: () => setZoom((settings.zoom || 0) - 0.5) },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { role: 'toggleDevTools', label: 'Developer tools' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Bedrock Toolkit website', click: () => shell.openExternal(INFO.links.website) },
        { label: 'Get the newest version', click: () => shell.openExternal(INFO.links.updates) },
        ...(updatesOn() ? [{ label: 'Check for updates', click: checkForUpdatesNow }] : []),
        ...(appUpdates && appUpdates.state.status === 'ready'
          ? [{ label: `Restart to update to ${appUpdates.state.version}`, click: () => appUpdates.installNow() }] : []),
        { type: 'separator' },
        { label: `About ${INFO.productName}`, click: showAbout },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// Right-click the taskbar icon for these.
function setJumpList() {
  if (process.platform !== 'win32') return;
  const task = (title, arg, description) => ({
    program: process.execPath, arguments: arg, title, description, iconPath: process.execPath, iconIndex: 0,
  });
  app.setUserTasks([
    task('Bedrock Edition tools', '--edition=bedrock', 'Open the toolkit set up for Bedrock'),
    task('Java Edition tools', '--edition=java', 'Open the toolkit set up for Java'),
    task('Portals', '--open=portal', 'Nether portals and hubs'),
    task('Commands', '--open=commands', 'Command builder'),
    task('Farm Schematics', '--open=farm', 'Farm, redstone and TNT build plans'),
    task('World Viewer', '--open=world-viewer', 'Open a world in 2D and 3D'),
  ]);
}

function openFromArgs(argv) {
  const ed = editionArg(argv);
  if (ed) switchEdition(ed);
  const arg = (argv.find(a => a.startsWith('--open=')) || '').slice(7);
  if (!arg) return !!ed;
  if (arg === 'farm') openPage(INFO.pages.farm);
  else if (arg === 'world-viewer') openPage(INFO.pages.world);
  else if (TOOLS.some(([id]) => id === arg)) openTool(arg);
  else return false;
  return true;
}

/* ---------- start ---------- */

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (event, argv) => {
    if (!mainWindow) createMainWindow();
    if (!openFromArgs(argv)) focusWindow(mainWindow);
  });

  app.on('web-contents-created', (event, contents) => wireContents(contents));

  app.whenReady().then(() => {
    loadSettings();
    if (settings.theme === 'light' || settings.theme === 'dark') nativeTheme.themeSource = settings.theme;

    protocol.handle(SCHEME, handleRequest);
    const ses = session.defaultSession;
    ses.setSpellCheckerEnabled(false); // also stops Chromium fetching dictionaries
    wireDownloads(ses);
    startUpdates(); // new pages from the repo, new versions of the app from its releases
    ses.setPermissionRequestHandler((contents, permission, callback) => {
      callback(['clipboard-sanitized-write', 'clipboard-read', 'fullscreen', 'fileSystem'].includes(permission)
        && !!contents && isInternal(contents.getURL()));
    });

    // The page's theme button (auto, light, dark) also sets the window frame's colors.
    ipcMain.on('bt:theme', (event, theme) => {
      if (!isInternal(event.senderFrame && event.senderFrame.url)) return;
      const t = theme === 'light' || theme === 'dark' ? theme : 'system';
      if (nativeTheme.themeSource !== t) nativeTheme.themeSource = t;
      if (settings.theme !== t) { settings.theme = t; saveSettings(); }
    });

    // The toolkit's Bedrock / Java switch keeps the Edition menu in step.
    ipcMain.on('bt:edition', (event, ed) => {
      if (!isInternal(event.senderFrame && event.senderFrame.url)) return;
      rememberEdition(ed);
    });
    // The start screen's "Ask me every time the app starts" box.
    ipcMain.on('bt:ask-edition', (event, every) => {
      if (!isInternal(event.senderFrame && event.senderFrame.url)) return;
      if (settings.askEdition !== !!every) { settings.askEdition = !!every; saveSettings(); buildMenu(); }
    });

    // A jump list entry can name the edition; otherwise the start screen shows the first time (or every time, if asked).
    const startEd = editionArg(process.argv);
    if (startEd) { settings.edition = startEd; saveSettings(); }
    buildMenu();
    setJumpList();
    const startArg = (process.argv.find(a => a.startsWith('--open=')) || '').slice(7);
    const pick = !startEd && (!edition() || !!settings.askEdition);
    createMainWindow(TOOLS.some(([id]) => id === startArg) ? startArg : undefined, pick);
    if (startArg === 'farm' || startArg === 'world-viewer') openFromArgs(process.argv);
  });

  app.on('window-all-closed', () => app.quit());
}
