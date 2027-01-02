import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compare, pathsFor } from './check-parity.mjs';

const page = (body, type = 'text/html; charset=utf-8') => ({ status: 200, type, body });
const LIVE = {
  '/index.html': page('<h1>Home</h1>\n<p>Hi</p>'),
  '/': page('<h1>Home</h1>\n<p>Hi</p>'),
  '/index': page('<h1>Home</h1>\n<p>Hi</p>'),
  '/blog/index.html': page('blog'),
  '/blog/index': page('blog'),
  '/blog/': page('blog'),
  '/blog': { status: 301, location: '/blog/' },
  '/blog?utm=x': { status: 301, location: '/blog/?utm=x' },
  '/?utm=x': page('<h1>Home</h1>\n<p>Hi</p>'),
  '/a.mp3': page('sound', 'audio/mp3'),
  '/a.js': page('code', 'application/javascript; charset=utf-8'),
  '/a.json': page('{}', 'application/json; charset=utf-8'),
  '/sitemap.xml': page('<url><loc>/a</loc><lastmod>1</lastmod></url><url><loc>/b</loc></url>', 'application/xml'),
};

let dir, servers;
beforeEach(() => {
  servers = [];
  dir = mkdtempSync(join(tmpdir(), 'parity-'));
  mkdirSync(join(dir, 'blog'));
  for (const f of ['index.html', 'blog/index.html', 'a.mp3', 'a.js', 'a.json', 'sitemap.xml', '_redirects', '_headers']) {
    writeFileSync(join(dir, f), '');
  }
});
afterEach(() => {
  servers.forEach((s) => s.close());
  rmSync(dir, { recursive: true, force: true });
});

async function serve(overrides = {}) {
  const routes = { ...LIVE, ...overrides };
  const server = createServer((req, res) => {
    const r = routes[req.url] ?? { status: 404, body: 'gone' };
    const headers = {};
    if (r.type) headers['content-type'] = r.type;
    if (r.location) headers.location = `http://${req.headers.host}${r.location}`;
    res.writeHead(r.status, headers).end(r.body);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  servers.push(server);
  return `http://127.0.0.1:${server.address().port}`;
}
const diffs = async (overrides) => (await compare(await serve(), await serve(overrides), dir)).differences;

test('lists every address form, and skips Cloudflare config files', () => {
  const paths = pathsFor(dir);
  for (const p of ['/', '/index', '/index.html', '/blog', '/blog/', '/blog/index', '/a.mp3',
    '/nope-xyz', '/enroll/', '/Enroll.html', '/blog/nope.html', '/blog?utm=x', '/enroll.html?gclid=x', '/?utm=x']) {
    assert.ok(paths.includes(p), p);
  }
  assert.ok(!paths.includes('/_redirects') && !paths.includes('/_headers'));
});

test('identical hosts have no differences', async () => {
  const result = await compare(await serve(), await serve(), dir);
  assert.deepEqual(result.differences, []);
  assert.equal(result.checked, pathsFor(dir).length);
});

test('reports a page that went missing', async () => {
  assert.match((await diffs({ '/index': { status: 404 } })).join(), /\/index \| status: 200 -> 404/);
});

test('reports a redirect that loses its ad tag', async () => {
  const found = await diffs({ '/blog?utm=x': { status: 301, location: '/blog/' } });
  assert.match(found.join(), /\/blog\?utm=x \| location: \/blog\/\?utm=x -> \/blog\//);
});

test('reports changed page text but not changed line whitespace', async () => {
  assert.deepEqual(await diffs({ '/index.html': page('  <h1>Home</h1>  \r\n\n<p>Hi</p>\n') }), []);
  assert.match((await diffs({ '/index.html': page('<h1>Home</h1>\n<p>Bye</p>') })).join(), /\/index\.html \| body/);
});

test('accepts equivalent content types but not a changed file or wrong type', async () => {
  assert.deepEqual(await diffs({
    '/a.mp3': page('sound', 'audio/mpeg'),
    '/a.js': page('code', 'text/javascript; charset=utf-8'),
    '/a.json': page('{}', 'application/json'),
  }), []);
  assert.match((await diffs({ '/a.mp3': page('noise', 'audio/mpeg') })).join(), /\/a\.mp3 \| body/);
  assert.match((await diffs({ '/index.html': page(LIVE['/'].body, 'text/html') })).join(), /\/index\.html \| type/);
});

test('sitemap: ignores order and dates, reports a missing URL', async () => {
  const reordered = '<url><loc>/b</loc></url><url><loc>/a</loc><lastmod>2</lastmod></url>';
  assert.deepEqual(await diffs({ '/sitemap.xml': page(reordered, 'application/xml') }), []);
  assert.match((await diffs({ '/sitemap.xml': page('<loc>/a</loc>', 'application/xml') })).join(), /\/sitemap\.xml \| body/);
});

test('reports a different 404 page', async () => {
  const found = await diffs({ '/nope-xyz': { status: 404, body: 'other' } });
  assert.match(found.join(), /\/nope-xyz \| body/);
});

test('reports a host that does not answer', async () => {
  const { differences } = await compare(await serve(), 'http://127.0.0.1:1', dir);
  assert.equal(differences.length, pathsFor(dir).length);
});
