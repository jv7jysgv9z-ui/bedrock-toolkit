/*
 * Updates of the app itself (the window around the pages), from the repo's Releases page.
 *
 * Every push to main that changes the app publishes a release with both installers and one small
 * file per copy that says which version is newest: personal.yml for "My Bedrock Toolkit",
 * latest.yml for the shareable "Bedrock Toolkit" (see electron-builder.config.js). electron-updater
 * reads that file from the newest release, downloads the new installer in the background, checks
 * it against the file's sha512 and installs it quietly when the app closes.
 *
 * Copies run from the .zip (not installed) only get told that a new version is out, since
 * installing would put a second copy on the PC.
 *
 * Only works in the packaged Windows app built from main (build-info updates.enabled).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DAY = 86400000;

// Test switches that change where updates come from (BT_UPDATE_API, BT_APP_UPDATE_URL) only count when they
// point at this PC, where the tests run their pretend GitHub, so no setting can send the app to another server.
function localOnly(u) {
  if (!u) return undefined;
  try {
    const x = new URL(u);
    return /^https?:$/.test(x.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(x.hostname) ? u : undefined;
  } catch (e) {
    return undefined;
  }
}

function installed() {
  // The NSIS installer puts "Uninstall <name>.exe" next to the app; the zip doesn't have one.
  try {
    return fs.readdirSync(path.dirname(process.execPath)).some(f => /^Uninstall .*\.exe$/i.test(f));
  } catch (e) {
    return false;
  }
}

/**
 * @param {object} o
 * @param {string} o.channel    personal or latest (build-info updates.channel)
 * @param {Function} o.log
 * @param {Function} o.onState  called with { status, version, error } when something changes:
 *                              status = 'checking' | 'none' | 'available' | 'downloading' | 'ready' | 'error'
 */
function startAppUpdates(o) {
  const state = { status: 'off', version: null, error: null, installed: false, lastCheck: null };
  const api = {
    state,
    check: () => Promise.resolve(state),
    installNow: () => {},
  };
  if (!app.isPackaged || process.platform !== 'win32' || process.env.BT_NO_APP_UPDATES) return api;
  if (!fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'))) return api;

  let autoUpdater;
  try {
    ({ autoUpdater } = require('electron-updater'));
  } catch (e) {
    o.log(`app updates unavailable: ${e.message}`);
    return api;
  }
  const test = localOnly(process.env.BT_APP_UPDATE_URL); // test/updates-app.js: a pretend release on this PC
  state.installed = installed() || (!!test && process.env.BT_TEST_INSTALLED === '1');
  autoUpdater.logger = { info: m => o.log(`updater: ${m}`), warn: m => o.log(`updater warning: ${m}`), error: m => o.log(`updater error: ${m}`), debug: () => {} };
  autoUpdater.autoDownload = state.installed;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowDowngrade = false;
  autoUpdater.allowPrerelease = false;
  // The installers are served from "the newest release", so the old version's block map (needed
  // for a partial download) isn't there; skip straight to the full download.
  autoUpdater.disableDifferentialDownload = true;
  if (test) {
    autoUpdater.setFeedURL({ provider: 'generic', url: test, channel: o.channel });
    autoUpdater.autoInstallOnAppQuit = false; // the pretend installer must never run
  }

  const set = (status, extra) => {
    Object.assign(state, { status, error: null }, extra);
    o.onState(state);
  };
  autoUpdater.on('checking-for-update', () => set('checking'));
  autoUpdater.on('update-not-available', () => set('none', { lastCheck: new Date() }));
  autoUpdater.on('update-available', info => set(state.installed ? 'downloading' : 'available', { version: info.version, lastCheck: new Date() }));
  autoUpdater.on('update-downloaded', info => set('ready', { version: info.version }));
  autoUpdater.on('error', e => {
    // Offline, GitHub busy, or the newest release is still uploading: try again later.
    if (state.status !== 'ready') set('error', { error: (e && e.message) || String(e) });
  });

  let askedAt = 0;
  // manual: "Check for updates now"; clicked again within a minute it shows the last answer.
  api.check = manual => {
    if (state.status === 'ready' || state.status === 'downloading') return Promise.resolve(state);
    if (manual && Date.now() - askedAt < 60000) return Promise.resolve(state);
    askedAt = Date.now();
    return autoUpdater.checkForUpdates().then(() => state, () => state);
  };
  api.installNow = () => {
    if (state.status === 'ready') setImmediate(() => autoUpdater.quitAndInstall(true, true));
  };

  setTimeout(() => api.check(), test ? 500 : 8000); // let the window open first
  setInterval(() => api.check(), DAY / 4);
  return api;
}

module.exports = { startAppUpdates, localOnly };
