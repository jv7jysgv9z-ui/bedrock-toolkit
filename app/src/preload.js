/*
 * Runs in each page before its own scripts, with no access to Node or the PC.
 * It tells the app which theme the page picked (its auto / light / dark button), so the window
 * frame can match, and which edition the toolkit is set to (its Bedrock / Java switch), so the
 * Edition menu matches. The edition start screen can also tell the app whether to show itself
 * every time the app starts. A card's pop-out button asks the app for an overlay window, and an
 * overlay's own buttons (see-through, keep on top, click-through, close) talk to the app here.
 */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const plain = o => JSON.parse(JSON.stringify(o === undefined ? null : o));

contextBridge.exposeInMainWorld('btApp', {
  askEdition: every => ipcRenderer.send('bt:ask-edition', !!every),
  // { page: 'toolkit' | 'farm', key, title, hash, w, h }
  popOut: spec => ipcRenderer.send('bt:popout', plain(spec)),
  // The toolkit's cards, for Overlay > Pop out a card.
  widgets: (page, list) => ipcRenderer.send('bt:widgets', plain({ page, list })),
  overlay: {
    state: () => ipcRenderer.invoke('bt:overlay', { action: 'state' }),
    set: (key, value) => ipcRenderer.invoke('bt:overlay', plain({ action: 'set', key, value })),
    passThrough: on => ipcRenderer.send('bt:overlay-pass', !!on),
    close: () => ipcRenderer.send('bt:overlay-close'),
    openFull: where => ipcRenderer.send('bt:open-full', plain(where)),
    onState: fn => { ipcRenderer.on('bt:overlay-state', (event, s) => fn(s)); },
  },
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
