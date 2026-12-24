/*
 * The Content-Security-Policy the app sends with every page. Only the page's own inline scripts may run
 * (each one allowed by its sha256, worked out from the page as it is served, so pages that arrive from the
 * repo get the right list too), and nothing may load from outside the app. If text ever got into a page
 * as HTML, it still couldn't run code. The website sends the same kind of policy (website/build_public.py).
 */
'use strict';
const crypto = require('crypto');

const INLINE_SCRIPT = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;

function scriptHashes(html) {
  const out = new Set();
  for (const m of html.matchAll(INLINE_SCRIPT)) {
    out.add(`'sha256-${crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
  }
  return [...out].sort();
}

/** @param {string} html the page as served  @param {string} origin the app's origin, bt://toolkit */
function pagePolicy(html, origin) {
  const self = `'self' ${origin}`;
  return [
    `default-src ${self}`,
    [`script-src ${self}`, ...scriptHashes(html)].join(' '),
    `style-src ${self} 'unsafe-inline'`,
    `img-src ${self} data: blob:`,
    `font-src ${self} data:`,
    `connect-src ${self}`,
    `worker-src ${self} blob:`,
    `frame-src ${self}`,
    `frame-ancestors ${self}`,
    "object-src 'none'",
    `base-uri ${self}`,
    `form-action ${self}`,
  ].join('; ');
}

module.exports = { pagePolicy, scriptHashes };
