/*
 * Page updates straight from the GitHub repo.
 *
 * The pages change far more often than the app around them, so the app doesn't wait for a new
 * installer to show them: it asks GitHub which pages are on the repo's main branch, downloads any
 * that differ from the ones built into the app, and keeps them in its own folder (user data,
 * "page-updates"). main.js serves those instead of the built-in copies.
 *
 * - One small request per check (the GitHub contents API for one folder of the repo), at start and
 *   every 3 hours. It sends the last answer's ETag, so when nothing changed GitHub sends nothing new.
 *   (Without a login every check still counts against GitHub's limit of 60 an hour for this PC.)
 * - If GitHub says that limit is reached (403 or 429 with its rate limit headers), the app doesn't
 *   ask again until the time GitHub gives, even after a restart. "Check for updates now" asks at most
 *   once a minute; clicking it again in that minute shows the last answer.
 * - Every download is checked against the file's git hash from that answer, so a page is used
 *   only if it is exactly what is on main.
 * - A copy kept from before this version of the app was built is not trusted while offline: the
 *   app's own pages may be newer. Online, the repo decides.
 *
 * No Electron in here (main.js passes in its fetch), so test/page-updates.js can run it in Node.
 */
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PAGE_NAME = /^[\w .()-]+\.html$/;
const MAX_WAIT = 24 * 3600 * 1000;

// When GitHub asks for a pause (rate limit), the time to ask again, or 0.
function waitFrom(res, now = Date.now()) {
  if (res.status !== 403 && res.status !== 429) return 0;
  const h = n => res.headers.get(n);
  const after = Number(h('retry-after'));
  let until = 0;
  if (Number.isFinite(after) && after > 0) until = now + after * 1000;
  else if (h('x-ratelimit-remaining') === '0' && Number(h('x-ratelimit-reset')) > 0) until = Number(h('x-ratelimit-reset')) * 1000;
  else if (res.status === 429) until = now + 3600 * 1000;
  return until > now ? Math.min(until, now + MAX_WAIT) : 0;
}

// The id git (and GitHub) gives a file's contents.
function blobSha(buf) {
  return crypto.createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
}

function looksLikePage(buf) {
  const head = buf.subarray(0, 512).toString('utf8').replace(/^\uFEFF/, '').trimStart().toLowerCase();
  return head.startsWith('<!doctype html') && buf.subarray(-4096).toString('utf8').toLowerCase().includes('</html>');
}

class PageUpdates {
  /**
   * @param {object} o
   * @param {string} o.repo      "owner/name"
   * @param {string} o.branch    usually "main"
   * @param {string} o.dir       folder in the repo that holds the pages
   * @param {Object<string,string>} o.builtin  page name -> git hash of the copy built into the app
   * @param {number} o.builtAt   when the app was built (ms)
   * @param {string} o.folder    where to keep downloaded pages
   * @param {Function} o.fetch   fetch(url, init) -> Response
   * @param {string} [o.api]     GitHub API address (tests point it at a local server)
   * @param {number} [o.manualGap] least time between two asked-for checks (ms, default a minute)
   * @param {Function} [o.log]
   */
  constructor(o) {
    this.repo = o.repo;
    this.branch = o.branch || 'main';
    this.dir = o.dir;
    this.builtin = o.builtin || {};
    this.builtAt = o.builtAt || 0;
    this.folder = o.folder;
    this.fetch = o.fetch;
    this.api = (o.api || 'https://api.github.com').replace(/\/+$/, '');
    this.log = o.log || (() => {});
    this.pagesDir = path.join(this.folder, 'pages');
    this.stateFile = path.join(this.folder, 'state.json');
    this.running = null;
    this.manualGap = o.manualGap === undefined ? 60000 : o.manualGap;
    this.lastManual = null; // { at, result } of the last asked-for check that reached GitHub
    this.lastError = null;
    this.state = this.readState();
  }

  readState() {
    try {
      const s = JSON.parse(fs.readFileSync(this.stateFile, 'utf8'));
      if (s && s.repo === this.repo && s.branch === this.branch && s.dir === this.dir) {
        return {
          etag: s.etag || null, checkedAt: s.checkedAt || 0, listing: s.listing || {}, pages: s.pages || {},
          waitUntil: Math.min(Number(s.waitUntil) || 0, Date.now() + MAX_WAIT),
        };
      }
    } catch (e) { /* first run, or unreadable: start over */ }
    return { etag: null, checkedAt: 0, listing: {}, pages: {}, waitUntil: 0 };
  }

  writeState() {
    fs.mkdirSync(this.folder, { recursive: true });
    const tmp = this.stateFile + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ repo: this.repo, branch: this.branch, dir: this.dir, ...this.state }, null, 2));
    fs.renameSync(tmp, this.stateFile);
  }

  names() {
    return Object.keys(this.builtin);
  }

  fileFor(name) {
    return path.join(this.pagesDir, name);
  }

  /** The downloaded copy to use for a page, or null for the built-in one. */
  current(name) {
    const entry = this.state.pages[name];
    if (!entry || !(name in this.builtin) || entry.sha === this.builtin[name]) return null;
    // Saved before this app was built (or never confirmed since): the built-in copy may be newer.
    if (!(this.state.checkedAt > this.builtAt)) return null;
    const file = this.fileFor(name);
    try {
      const st = fs.statSync(file);
      if (!st.isFile() || st.size !== entry.size) return null;
      return { file, sha: entry.sha, mtime: new Date(entry.savedAt || st.mtimeMs) };
    } catch (e) {
      return null;
    }
  }

  /**
   * Asks GitHub for the newest pages. Resolves to { ok, changed: [page names], error }.
   * { manual: true } is a check someone asked for: within manualGap of the last asked-for one it answers from that.
   */
  check(opts = {}) {
    if (this.running) return this.running;
    const now = Date.now();
    if (this.state.waitUntil > now) {
      return Promise.resolve({ ok: false, changed: [], error: this.waitMessage(), waiting: true });
    }
    if (opts.manual && this.lastManual && now - this.lastManual.at < this.manualGap) {
      return Promise.resolve({ ...this.lastManual.result, changed: [] });
    }
    this.running = this.runCheck()
      .then(result => { if (opts.manual) this.lastManual = { at: Date.now(), result }; return result; })
      .finally(() => { this.running = null; });
    return this.running;
  }

  waitMessage() {
    return `GitHub's limit for apps without a login was reached, so the app checks again after ${new Date(this.state.waitUntil).toLocaleTimeString()}`;
  }

  async runCheck() {
    const before = Object.fromEntries(this.names().map(n => [n, (this.current(n) || {}).sha || null]));
    try {
      const listing = await this.fetchListing();
      if (listing) this.state.listing = listing;
      for (const name of this.names()) {
        const sha = this.state.listing[name];
        if (!sha || sha === this.builtin[name]) {
          // Same as the built-in page (or gone from the repo): drop any old download.
          if (this.state.pages[name]) {
            delete this.state.pages[name];
            fs.rmSync(this.fileFor(name), { force: true });
          }
          continue;
        }
        const have = this.state.pages[name];
        if (have && have.sha === sha && this.fileOk(name, have)) continue;
        const buf = await this.download(name, sha);
        fs.mkdirSync(this.pagesDir, { recursive: true });
        const tmp = this.fileFor(name) + '.tmp';
        fs.writeFileSync(tmp, buf);
        fs.renameSync(tmp, this.fileFor(name));
        this.state.pages[name] = { sha, size: buf.length, savedAt: Date.now() };
        this.log(`page update: ${name} ${sha.slice(0, 7)} (${buf.length} bytes)`);
      }
      this.state.checkedAt = Date.now();
      this.lastError = null;
      this.writeState();
    } catch (e) {
      this.lastError = e.message || String(e);
      this.log(`page update check failed: ${this.lastError}`);
      try { this.writeState(); } catch (e2) { /* keep going with what we have */ }
      return { ok: false, changed: this.diff(before), error: this.lastError };
    }
    return { ok: true, changed: this.diff(before), error: null };
  }

  diff(before) {
    return this.names().filter(n => ((this.current(n) || {}).sha || null) !== before[n]);
  }

  fileOk(name, entry) {
    try { return fs.statSync(this.fileFor(name)).size === entry.size; } catch (e) { return false; }
  }

  headers(extra) {
    return { 'User-Agent': 'Bedrock-Toolkit-app', 'X-GitHub-Api-Version': '2022-11-28', ...extra };
  }

  // Returns { page name: git hash } for the pages in the repo folder, or null when unchanged since last time.
  async fetchListing() {
    const url = `${this.api}/repos/${this.repo}/contents/${this.dir.split('/').map(encodeURIComponent).join('/')}`
      + `?ref=${encodeURIComponent(this.branch)}`;
    const h = this.headers({ Accept: 'application/vnd.github+json' });
    if (this.state.etag && Object.keys(this.state.listing).length) h['If-None-Match'] = this.state.etag;
    const res = await this.fetch(url, { headers: h, cache: 'no-store' });
    if (res.status === 304) return null;
    const wait = waitFrom(res);
    if (wait) { this.state.waitUntil = wait; throw new Error(this.waitMessage()); }
    if (!res.ok) throw new Error(`GitHub said ${res.status} for the page list`);
    const items = await res.json();
    if (!Array.isArray(items)) throw new Error('unexpected page list from GitHub');
    const listing = {};
    for (const it of items) {
      if (it && it.type === 'file' && PAGE_NAME.test(it.name) && /^[0-9a-f]{40}$/.test(it.sha)) {
        listing[it.name] = it.sha;
        if (it.download_url) (this.urls = this.urls || {})[it.name] = it.download_url;
      }
    }
    this.state.etag = res.headers.get('etag') || null;
    return listing;
  }

  // The raw file first (no API limit); if that is a cached older copy, the exact version by its hash.
  async download(name, sha) {
    const tries = [];
    const raw = (this.urls && this.urls[name])
      || `https://raw.githubusercontent.com/${this.repo}/${encodeURIComponent(this.branch)}/${[...this.dir.split('/'), name].map(encodeURIComponent).join('/')}`;
    tries.push([raw, this.headers()]);
    tries.push([`${this.api}/repos/${this.repo}/git/blobs/${sha}`, this.headers({ Accept: 'application/vnd.github.raw' })]);
    let why = 'no download worked';
    for (const [url, headers] of tries) {
      try {
        const res = await this.fetch(url, { headers, cache: 'no-store' });
        if (!res.ok) { why = `${res.status} for ${name}`; continue; }
        const buf = Buffer.from(await res.arrayBuffer());
        if (blobSha(buf) !== sha) { why = `${name} didn't match the repo (cached copy?)`; continue; }
        if (!looksLikePage(buf)) throw new Error(`${name} on GitHub isn't a web page`);
        return buf;
      } catch (e) {
        if (/isn't a web page/.test(e.message)) throw e;
        why = e.message || String(e);
      }
    }
    throw new Error(why);
  }

  /** For "Which pages am I using?". */
  summary() {
    return {
      checkedAt: this.state.checkedAt ? new Date(this.state.checkedAt) : null,
      error: this.lastError,
    };
  }
}

module.exports = { PageUpdates, blobSha, looksLikePage, waitFrom };
