/*
 * Runs in each page before its own scripts, with no access to Node or the PC.
 * It tells the app which theme the page picked (its auto / light / dark button), so the window
 * frame can match, and which edition the toolkit is set to (its Bedrock / Java switch), so the
 * Edition menu matches. The edition start screen can also tell the app whether to show itself
 * every time the app starts.
 */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('btApp', {
  askEdition: every => ipcRenderer.send('bt:ask-edition', !!every),
});

function sendTheme() {
  const t = document.documentElement.getAttribute('data-theme');
  ipcRenderer.send('bt:theme', t === 'light' || t === 'dark' ? t : 'system');
}
function sendEdition() {
  const e = document.documentElement.getAttribute('data-edition');
  if (e === 'java' || e === 'bedrock') ipcRenderer.send('bt:edition', e);
}

window.addEventListener('DOMContentLoaded', () => {
  sendTheme();
  sendEdition();
  new MutationObserver(sendTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  new MutationObserver(sendEdition).observe(document.documentElement, { attributes: true, attributeFilter: ['data-edition'] });
});
