#!/usr/bin/env node
/*
 * Checks src/page-updates.js (new pages straight from the repo) against a pretend GitHub on this
 * PC: downloads only what differs from the built-in pages, checks every download against its git
 * hash, falls back to the exact version when the raw file is an old cached copy, costs nothing
 * when nothing changed, never trusts an old download over a newer app while offline, waits as long
 * as GitHub asks when its limit is reached, and asks at most once a minute when someone clicks
 * "Check for updates now".
 *
 *   node test/page-updates.js
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { PageUpdates, blobSha } = require('../src/page-updates');

const page = (title, extra = '') => Buffer.from(`<!DOCTYPE html>\n<html><head><title>${title}</title></head><body>${extra}</body></html>\n`);

let failures = 0;
async function check(what, fn) {
  try {
    await fn();
    console.log(`ok   ${what}`);
  } catch (e) {
    failures++;
    console.log(`FAIL ${what}\n     ${e.stack.split('\n').slice(0, 3).join('\n     ')}`);
  }
}

// A pretend GitHub: the contents API, raw files and the blobs API for one folder.
function fakeGitHub() {
  const gh = {
    files: {},          // name -> Buffer (what is on main)
    stale: {},          // name -> Buffer the raw server hands out instead (an old cached copy)
    hits: [],
    down: false,
    limited: false,     // answer like GitHub does when the hourly limit is used up
    etag: () => '"' + blobSha(Buffer.from(JSON.stringify(Object.entries(gh.files).map(([n, b]) => [n, blobSha(b)])))) + '"',
  };
  gh.server = http.createServer((req, res) => {
    gh.hits.push(req.url);
    if (gh.down) { req.socket.destroy(); return; }
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/api/repos/me/kit/contents/site/pages') {
      assert.strictEqual(url.searchParams.get('ref'), 'main');
      if (gh.limited) {
        res.writeHead(403, { 'content-type': 'application/json', 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 1800) });
        res.end('{"message":"API rate limit exceeded"}');
        return;
      }
      if (req.headers['if-none-match'] === gh.etag()) { res.writeHead(304); res.end(); return; }
      const base = `http://127.0.0.1:${gh.server.address().port}`;
      const list = Object.entries(gh.files).map(([name, buf]) => ({
        name, type: 'file', sha: blobSha(buf), size: buf.length,
        download_url: `${base}/raw/me/kit/main/site/pages/${encodeURIComponent(name)}`,
      }));
      list.push({ name: 'notes.json', type: 'file', sha: 'f'.repeat(40) }, { name: 'src', type: 'dir', sha: 'e'.repeat(40) });
      res.writeHead(200, { 'content-type': 'application/json', etag: gh.etag() });
      res.end(JSON.stringify(list));
      return;
    }
    let m = url.pathname.match(/^\/raw\/me\/kit\/main\/site\/pages\/(.+)$/);
    if (m) {
      const name = decodeURIComponent(m[1]);
      const buf = gh.stale[name] || gh.files[name];
      if (!buf) { res.writeHead(404); res.end(); return; }
      res.writeHead(200); res.end(buf);
      return;
    }
    m = url.pathname.match(/^\/api\/repos\/me\/kit\/git\/blobs\/([0-9a-f]{40})$/);
    if (m) {
      assert.strictEqual(req.headers.accept, 'application/vnd.github.raw');
      const buf = Object.values(gh.files).find(b => blobSha(b) === m[1]);
      if (!buf) { res.writeHead(404); res.end(); return; }
      res.writeHead(200); res.end(buf);
      return;
    }
    res.writeHead(404); res.end();
  });
  return new Promise(resolve => gh.server.listen(0, '127.0.0.1', () => resolve(gh)));
}

async function main() {
  const gh = await fakeGitHub();
  const api = `http://127.0.0.1:${gh.server.address().port}/api`;
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-page-updates-'));
  const builtA = page('Toolkit'), builtB = page('Farms'), builtC = page('World');
  const builtin = { 'Toolkit.html': blobSha(builtA), 'Farms.html': blobSha(builtB), 'World.html': blobSha(builtC) };
  const builtAt = Date.now() - 60000;
  const make = (o = {}) => new PageUpdates({
    repo: 'me/kit', branch: 'main', dir: 'site/pages', builtin, builtAt, folder, fetch, api, ...o,
  });

  const newA = page('Toolkit', 'new tools');
  gh.files = { 'Toolkit.html': newA, 'Farms.html': builtB, 'World.html': builtC, 'Other.html': page('Other') };

  let u = make();
  await check('nothing is used before the first check', () => {
    assert.strictEqual(u.current('Toolkit.html'), null);
  });

  await check('a page that differs from the built-in one is downloaded and used', async () => {
    const r = await u.check();
    assert.deepStrictEqual(r, { ok: true, changed: ['Toolkit.html'], error: null });
    const cur = u.current('Toolkit.html');
    assert.ok(cur && fs.readFileSync(cur.file).equals(newA));
  });

  await check('pages the same as the built-in ones, and pages the app doesn\'t have, are not downloaded', () => {
    assert.strictEqual(u.current('Farms.html'), null);
    assert.strictEqual(u.current('Other.html'), null);
    assert.ok(!gh.hits.some(h => /Farms|World|Other|notes/.test(h)), gh.hits.join(' '));
  });

  await check('a check where nothing changed costs no download (ETag, 304)', async () => {
    gh.hits = [];
    const r = await u.check();
    assert.deepStrictEqual(r.changed, []);
    assert.deepStrictEqual(gh.hits.length, 1);
    assert.ok(u.current('Toolkit.html'));
  });

  await check('the app started again uses the saved download', () => {
    u = make();
    assert.ok(u.current('Toolkit.html'));
  });

  await check('an old cached raw file is caught and the exact version is fetched by its hash', async () => {
    const newB = page('Farms', 'new farm');
    gh.files['Farms.html'] = newB;
    gh.stale['Farms.html'] = builtB;
    gh.hits = [];
    const r = await u.check();
    assert.deepStrictEqual(r.changed, ['Farms.html']);
    assert.ok(fs.readFileSync(u.current('Farms.html').file).equals(newB));
    assert.ok(gh.hits.some(h => h.includes('/git/blobs/' + blobSha(newB))));
    delete gh.stale['Farms.html'];
  });

  await check('a download that isn\'t exactly what is on main is never used', async () => {
    const newC = page('World', 'new viewer');
    gh.files['World.html'] = newC;
    gh.stale['World.html'] = page('World', 'tampered');
    // The blobs API can't find it either: the check fails and the built-in page stays.
    const sha = blobSha(newC);
    const orig = gh.server.listeners('request')[0];
    gh.server.removeAllListeners('request');
    gh.server.on('request', (req, res) => (req.url.includes(sha) ? (res.writeHead(404), res.end()) : orig(req, res)));
    const r = await u.check();
    assert.strictEqual(r.ok, false);
    assert.strictEqual(u.current('World.html'), null);
    gh.server.removeAllListeners('request');
    gh.server.on('request', orig);
    delete gh.stale['World.html'];
    const r2 = await u.check();
    assert.ok(r2.ok && r2.changed.includes('World.html'));
  });

  await check('offline: the downloads from after this build are still used', async () => {
    gh.down = true;
    const r = await u.check();
    assert.strictEqual(r.ok, false);
    assert.ok(u.current('Toolkit.html'));
    gh.down = false;
  });

  await check('offline with a newer app: old downloads are not trusted over its built-in pages', async () => {
    gh.down = true;
    const newer = make({ builtAt: Date.now() + 1000 });
    await newer.check();
    assert.strictEqual(newer.current('Toolkit.html'), null);
    gh.down = false;
  });

  await check('online with a newer app that has the same page built in: the old download is dropped', async () => {
    const newer = make({ builtAt: Date.now() + 1000, builtin: { ...builtin, 'Toolkit.html': blobSha(newA) } });
    await new Promise(r => setTimeout(r, 1100)); // the check has to happen after that build
    const r = await newer.check();
    assert.ok(r.ok);
    assert.strictEqual(newer.current('Toolkit.html'), null);
    assert.ok(!fs.existsSync(path.join(folder, 'pages', 'Toolkit.html')));
  });

  await check('a file on GitHub that isn\'t a web page is refused', async () => {
    const odd = make();
    gh.files['Toolkit.html'] = Buffer.from('{"not":"a page"}');
    const r = await odd.check();
    assert.strictEqual(r.ok, false);
    assert.match(r.error, /isn't a web page/);
    assert.strictEqual(odd.current('Toolkit.html'), null);
  });

  await check('saved state for another repo folder is ignored', () => {
    const other = make({ dir: 'elsewhere' });
    assert.strictEqual(other.current('Farms.html'), null);
  });

  await check('two checks at once share one request', async () => {
    gh.files['Toolkit.html'] = newA;
    const u2 = make();
    const [a, b] = await Promise.all([u2.check(), u2.check()]);
    assert.strictEqual(a, b);
  });

  await check('"Check for updates now" asks GitHub at most once a minute', async () => {
    const u3 = make();
    await u3.check(); // the check at start doesn't hold back the first click
    gh.hits = [];
    const a = await u3.check({ manual: true });
    const b = await u3.check({ manual: true });
    assert.ok(a.ok && b.ok);
    assert.strictEqual(gh.hits.filter(h => h.includes('/contents/')).length, 1);
    assert.deepStrictEqual(b.changed, []);
    const c = await u3.check(); // the 3-hourly check isn't held back
    assert.ok(c.ok);
    assert.strictEqual(gh.hits.filter(h => h.includes('/contents/')).length, 2);
  });

  await check('when GitHub says its limit is reached, the app waits until the time GitHub gives, even after a restart', async () => {
    const u4 = make();
    gh.limited = true;
    gh.hits = [];
    const r = await u4.check();
    assert.strictEqual(r.ok, false);
    assert.match(r.error, /limit/);
    assert.ok(u4.state.waitUntil > Date.now() + 1700 * 1000 && u4.state.waitUntil < Date.now() + 1900 * 1000);
    gh.limited = false;
    const again = await u4.check();
    assert.ok(again.waiting && !again.ok);
    const restarted = make();
    assert.ok((await restarted.check()).waiting);
    assert.strictEqual(gh.hits.length, 1, gh.hits.join(' '));
    assert.ok(u4.current('Toolkit.html'), 'pages already downloaded stay in use while waiting');
    restarted.state.waitUntil = Date.now() - 1; // the time has come
    assert.ok((await restarted.check()).ok);
  });

  await check('GitHub\'s wait headers are read the way GitHub documents them', () => {
    const { waitFrom } = require('../src/page-updates');
    const res = (status, h) => ({ status, headers: { get: n => (n in h ? String(h[n]) : null) } });
    const now = 1e12;
    assert.strictEqual(waitFrom(res(403, { 'retry-after': 120 }), now), now + 120000);
    assert.strictEqual(waitFrom(res(403, { 'x-ratelimit-remaining': 0, 'x-ratelimit-reset': now / 1000 + 600 }), now), now + 600000);
    assert.strictEqual(waitFrom(res(429, {}), now), now + 3600000);
    assert.strictEqual(waitFrom(res(403, {}), now), 0, 'a plain 403 is not a rate limit');
    assert.strictEqual(waitFrom(res(200, { 'retry-after': 5 }), now), 0);
    assert.strictEqual(waitFrom(res(429, { 'retry-after': 10 * 86400 }), now), now + 86400000, 'never more than a day');
  });

  gh.server.close();
  fs.rmSync(folder, { recursive: true, force: true });
  console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
  process.exit(failures ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
