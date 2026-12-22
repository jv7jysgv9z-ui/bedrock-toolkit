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
  executableName: info.artifactBase,
  copyright: 'Fan-made. Not an official Minecraft product.',
  extraMetadata: { version: info.version, productName: info.productName },
  directories: { output: path.join('dist', info.flavor), buildResources: 'build-resources' },
  files: ['package.json', 'src/**/*', 'stage/pages/**/*', 'stage/build-info.json'],
  asar: true,
  compression: 'maximum',
  electronLanguages: ['en-US'],
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }, { target: 'zip', arch: ['x64'] }],
    icon: 'stage/icon.png',
    artifactName: `${info.artifactBase}-${info.version}-windows.\${ext}`,
  },
  nsis: {
    oneClick: true,
    perMachine: false,
    createDesktopShortcut: 'always',
    createStartMenuShortcut: true,
    shortcutName: info.productName,
    runAfterFinish: true,
    deleteAppDataOnUninstall: false,
    artifactName: `${info.artifactBase}-Setup-${info.version}.\${ext}`,
  },
  linux: { target: ['dir'], icon: 'stage/icon.png', category: 'Game' },
  publish: null,
};
