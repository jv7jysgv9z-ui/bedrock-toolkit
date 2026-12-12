/*
 * Runs in each page before its own scripts, with no access to Node or the PC.
 * It only tells the app which theme the page picked (its auto / light / dark button), so the
 * window frame can match.
 */
'use strict';
const { ipcRenderer } = require('electron');

function sendTheme() {
  const t = document.documentElement.getAttribute('data-theme');
  ipcRenderer.send('bt:theme', t === 'light' || t === 'dark' ? t : 'system');
}

window.addEventListener('DOMContentLoaded', () => {
  sendTheme();
  new MutationObserver(sendTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
});
