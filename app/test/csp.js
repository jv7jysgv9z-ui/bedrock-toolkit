#!/usr/bin/env node
/*
 * Checks src/csp.js, the Content-Security-Policy the app sends with every page: each inline script
 * is allowed by its exact hash and nothing else inline may run, nothing loads from outside the app,
 * and the pages the app ships keep working under it (no onclick="..." style handlers or javascript:
 * links, which the policy would block).
 *
 *   node test/csp.js
 */
'use strict';
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { pagePolicy, scriptHashes } = require('../src/csp');

const ORIGIN = 'bt://toolkit';
const sha = s => `'sha256-${crypto.createHash('sha256').update(s, 'utf8').digest('base64')}'`;
const directives = policy => Object.fromEntries(policy.split('; ').map(d => {
  const [name, ...values] = d.split(' ');
  return [name, values];
}));

let failures = 0;
function check(what, fn) {
  try {
    fn();
    console.log(`ok   ${what}`);
  } catch (e) {
    failures++;
    console.log(`FAIL ${what}\n     ${e.message.split('\n').join('\n     ')}`);
  }
}

check('each inline script is allowed by its own hash, and scripts with src= are not hashed', () => {
  const a = 'console.log(1)';
  const b = '\n  window.x = "é";\n';
  const html = `<!doctype html><script>${a}</script><script type="module">${b}</script>` +
    `<script src="x.js"></script><script>${a}</script>`;
  assert.deepStrictEqual(scriptHashes(html), [sha(a), sha(b)].sort());
});

check('pages with Windows line endings get the hash the browser works out (CRLF and CR read as LF)', () => {
  const html = '<!doctype html>\r\n<script>\r\nconst a = 1;\r\nwindow.b = 2;\r</script>\r\n';
  assert.deepStrictEqual(scriptHashes(html), [sha('\nconst a = 1;\nwindow.b = 2;\n')]);
});

check('the policy lets only the app itself and those hashes run code', () => {
  const html = '<script>go()</script>';
  const d = directives(pagePolicy(html, ORIGIN));
  assert.deepStrictEqual(d['script-src'], ["'self'", ORIGIN, sha('go()')]);
  for (const name of Object.keys(d)) {
    for (const v of d[name]) {
      assert.ok(!/^https?:|^\*$/.test(v), `${name} allows ${v}`);
      if (name !== 'style-src') assert.ok(v !== "'unsafe-inline'" && v !== "'unsafe-eval'", `${name} allows ${v}`);
    }
  }
  assert.deepStrictEqual(d['object-src'], ["'none'"]);
  assert.deepStrictEqual(d['frame-ancestors'], ["'self'", ORIGIN]);
  assert.deepStrictEqual(d['base-uri'], ["'self'", ORIGIN]);
  assert.ok(d['worker-src'].includes('blob:'), 'the World Viewer worker starts from a blob');
});

const pages = [
  ...['Bedrock Toolkit.html', 'Farm Schematics.html', 'World Viewer.html']
    .map(f => path.join(__dirname, '..', '..', 'bedrock-toolkit', f)),
  path.join(__dirname, '..', 'pages', 'edition.html'),
].filter(f => fs.existsSync(f));

for (const file of pages) {
  check(`${path.basename(file)} works under the policy (no inline handlers or javascript: links)`, () => {
    const html = fs.readFileSync(file, 'utf8');
    const handlers = html.match(/<[a-z][^>]*\son[a-z]+\s*=/gi) || [];
    assert.strictEqual(handlers.length, 0, `inline handlers: ${handlers.slice(0, 3).join(' | ')}`);
    assert.ok(!/(?:href|src|action)\s*=\s*["']?\s*javascript:/i.test(html), 'javascript: link');
    assert.ok(scriptHashes(html).length > 0, 'expected the page to have inline scripts');
  });
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
