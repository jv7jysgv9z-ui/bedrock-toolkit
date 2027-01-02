/*
 * Packaging settings for electron-builder. Run scripts/stage.js first: it writes
 * stage/build-info.json, which says which copy (personal or public) is being built.
 */
'use strict';
const path = require('path');
const fs = require('fs');

const infoFile = path.join(__dirname, 'stage', 'build-info.json');
if (!fs.existsSync(infoFile)) throw new Error('run "node scripts/stage.js personal" (or public) first');
const info = JSON.parse(fs.readFileSync(infoFile, 'utf8'));

module.exports = {
  appId: info.appId,
  productName: info.productName,
  // exeBase and appId keep the names from before the rename (see scripts/stage.js), so updates install in place.
  executableName: info.exeBase,
  copyright: 'Fan-made. Not an official Minecraft product.',
  // Each copy gets its own package name, so their update downloads (%LOCALAPPDATA%\<name>-updater) never mix.
  // It also names the install folder (%LOCALAPPDATA%\Programs\<name>).
  extraMetadata: { version: info.version, productName: info.productName, name: info.exeBase.toLowerCase() },
  directories: { output: path.join('dist', info.flavor), buildResources: 'build-resources' },
  files: ['package.json', 'src/**/*', 'stage/pages/**/*', 'stage/build-info.json'],
  asar: true,
  compression: 'maximum',
  electronLanguages: ['en-US'],
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }, { target: 'zip', arch: ['x64'] }],
    icon: 'stage/icon.png',
    artifactName: `${info.fileBase}-${info.version}-windows.\${ext}`,
  },
  nsis: {
    oneClick: true,
    perMachine: false,
    createDesktopShortcut: 'always',
    createStartMenuShortcut: true,
    shortcutName: info.productName,
    runAfterFinish: true,
    deleteAppDataOnUninstall: false,
    artifactName: `${info.fileBase}-Setup-${info.version}.\${ext}`,
  },
  linux: { target: ['dir'], icon: 'stage/icon.png', category: 'Game' },
  // For the app's own updates (src/app-updates.js): the build writes personal.yml or latest.yml next
  // to the installer and app-update.yml into the app. The workflow puts the .yml in the release;
  // the installed app reads it from the newest release.
  publish: info.updates && info.updates.channel ? [{
    provider: 'generic',
    url: `https://github.com/${info.updates.repo}/releases/latest/download`,
    channel: info.updates.channel,
  }] : null,
};
