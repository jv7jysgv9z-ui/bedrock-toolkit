#!/usr/bin/env node
/*
 * After a Windows build, checks the files the app's own updates depend on (src/app-updates.js):
 *
 *   - app-update.yml inside the app points at this repo's newest release, with the right channel
 *     and an updater folder of its own for each copy;
 *   - personal.yml (your copy) or latest.yml (shareable copy) sits next to the installer, names
 *     that installer and has its real sha512 and size, and the version being built;
 *   - the names copies installed before the rename to Hotbar Tools rely on are unchanged: app id
 *     (same app, updated in place), program file (taskbar pins) and saved-data folder.
 *
 *   node scripts/check-update-files.js personal|public
 */
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const APP = path.resolve(__dirname, '..');
const flavor = process.argv[2];
const dist = path.join(APP, 'dist', flavor || '');
const info = JSON.parse(fs.readFileSync(path.join(APP, 'stage', 'build-info.json'), 'utf8'));
let failures = 0;
function check(ok, what, extra) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${extra ? ' (' + extra + ')' : ''}`);
  if (!ok) failures++;
}
// The few top-level "key: value" lines these files have.
function yamlValue(text, key) {
  const m = text.match(new RegExp(`^${key}: *['"]?([^'"\\n]*)['"]?$`, 'm'));
  return m ? m[1].trim() : null;
}

if (info.flavor !== flavor) {
  console.error(`stage/ holds the ${info.flavor} build, not ${flavor}`);
  process.exit(1);
}
// Copies installed while the app was called Bedrock Toolkit must keep updating in place and keep their saved data.
const KEEP = {
  personal: { appId: 'dev.bedrocktoolkit.personal', exeBase: 'My-Bedrock-Toolkit', dataFolder: 'My Bedrock Toolkit' },
  public: { appId: 'dev.bedrocktoolkit.app', exeBase: 'Bedrock-Toolkit', dataFolder: 'Bedrock Toolkit' },
}[flavor];
for (const [key, want] of Object.entries(KEEP)) {
  check(info[key] === want, `${key} is still ${want}, as in copies installed before the rename`, info[key]);
}
const exe = path.join(dist, 'win-unpacked', `${KEEP.exeBase}.exe`);
check(fs.existsSync(exe), `the program file is still ${KEEP.exeBase}.exe`, path.relative(APP, exe));

const channel = info.updates.channel;
const repoUrl = `https://github.com/${info.updates.repo}/releases/latest/download`;

const inApp = path.join(dist, 'win-unpacked', 'resources', 'app-update.yml');
const appYml = fs.existsSync(inApp) ? fs.readFileSync(inApp, 'utf8') : '';
check(!!appYml, 'app-update.yml is inside the app');
check(yamlValue(appYml, 'provider') === 'generic', 'it uses the generic provider', yamlValue(appYml, 'provider'));
check(yamlValue(appYml, 'url') === repoUrl, 'it reads the newest release of the repo', yamlValue(appYml, 'url'));
check(yamlValue(appYml, 'channel') === channel, `its channel is ${channel}`, yamlValue(appYml, 'channel'));
check(yamlValue(appYml, 'updaterCacheDirName') === `${info.exeBase.toLowerCase()}-updater`,
  'each copy downloads into a folder of its own', yamlValue(appYml, 'updaterCacheDirName'));

const feed = path.join(dist, `${channel}.yml`);
const feedYml = fs.existsSync(feed) ? fs.readFileSync(feed, 'utf8') : '';
check(!!feedYml, `${channel}.yml is next to the installer`);
check(yamlValue(feedYml, 'version') === info.version, `it says version ${info.version}`, yamlValue(feedYml, 'version'));
const setup = yamlValue(feedYml, 'path');
const setupFile = setup ? path.join(dist, setup) : null;
check(!!setup && setup === `${info.fileBase}-Setup-${info.version}.exe` && fs.existsSync(setupFile),
  'it names the installer that was built', setup);
if (setupFile && fs.existsSync(setupFile)) {
  const buf = fs.readFileSync(setupFile);
  check(yamlValue(feedYml, 'sha512') === crypto.createHash('sha512').update(buf).digest('base64'), 'its sha512 matches the installer');
  check(new RegExp(`^ +size: ${buf.length}$`, 'm').test(feedYml), 'its size matches the installer');
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
