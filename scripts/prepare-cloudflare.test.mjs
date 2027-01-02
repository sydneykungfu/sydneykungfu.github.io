import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepare } from './prepare-cloudflare.mjs';

let dir;
const read = (f) => readFileSync(join(dir, f), 'utf8');

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'cf-site-'));
  mkdirSync(join(dir, 'blog'));
  for (const f of ['index.html', 'enroll.html', '404.html', 'blog/index.html', 'blog/a.en.html', 'README.md', 'CNAME']) {
    writeFileSync(join(dir, f), 'x');
  }
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test('writes one rule set per page type', () => {
  const result = prepare(dir);
  const rules = read('_redirects').trim().split('\n');
  assert.ok(rules.includes('/ /index.html 200'));
  assert.ok(rules.includes('/index /index.html 200'));
  assert.ok(rules.includes('/enroll /enroll.html 200'));
  assert.ok(rules.includes('/blog /blog/ 301'));
  assert.ok(rules.includes('/blog/ /blog/index.html 200'));
  assert.ok(rules.includes('/blog/index /blog/index.html 200'));
  assert.ok(rules.includes('/blog/a.en /blog/a.en.html 200'));
  assert.deepEqual(result, { pages: 5, rules: rules.length });
});

test('no rule starts from a .html URL', () => {
  prepare(dir);
  assert.ok(!read('_redirects').split('\n').some((l) => l.split(' ')[0].endsWith('.html')));
});

test('removes internal files', () => {
  prepare(dir);
  for (const f of ['README.md', 'CNAME']) assert.ok(!existsSync(join(dir, f)));
});

test('rejects a page path containing a space', () => {
  writeFileSync(join(dir, 'my page.html'), '');
  assert.throws(() => prepare(dir), /my page\.html/);
});

test('rejects more than 2000 rules', () => {
  for (let i = 0; i < 2001; i++) writeFileSync(join(dir, `p${i}.html`), '');
  assert.throws(() => prepare(dir), /2000/);
});

// _headers as { pattern: [lines] }
const headers = () => Object.fromEntries(read('_headers').trim().split('\n\n').map((block) => {
  const [pattern, ...lines] = block.split('\n');
  return [pattern, lines.map((l) => l.trim())];
}));
const typed = (type) => ['! Content-Type', `Content-Type: ${type}`];

test('sends security headers everywhere', () => {
  prepare(dir);
  assert.deepEqual(headers()['/*'], [
    'Strict-Transport-Security: max-age=31536000',
    'X-Content-Type-Options: nosniff',
    'X-Frame-Options: SAMEORIGIN',
    'Referrer-Policy: strict-origin-when-cross-origin',
  ]);
});

test('hides only the workers.dev address from search engines', () => {
  prepare(dir);
  const hidden = Object.entries(headers()).filter(([, lines]) => lines.some((l) => l.includes('noindex')));
  assert.deepEqual(hidden, [['https://sydneykungfu.rapid-union-88f3.workers.dev/*', ['X-Robots-Tag: noindex']]]);
});

test('labels every page address as UTF-8', () => {
  prepare(dir);
  for (const p of ['/', '/*/', '/:page', '/blog/:page']) {
    assert.deepEqual(headers()[p], typed('text/html; charset=utf-8'), p);
  }
  assert.deepEqual(headers()['/*.css'], typed('text/css; charset=utf-8'));
  assert.deepEqual(headers()['/*.js'], typed('text/javascript; charset=utf-8'));
});

test('keeps the right type for other files next to the home page', () => {
  for (const f of ['llms.txt', 'sitemap.xml']) writeFileSync(join(dir, f), 'x');
  prepare(dir);
  assert.deepEqual(headers()['/llms.txt'], typed('text/plain; charset=utf-8'));
  assert.deepEqual(headers()['/sitemap.xml'], typed('application/xml'));
});

test('rejects a file next to the home page whose type is unknown', () => {
  writeFileSync(join(dir, 'clip.xyz'), 'x');
  assert.throws(() => prepare(dir), /clip\.xyz/);
});

test('in a folder that mixes pages and other files, labels only the pages', () => {
  mkdirSync(join(dir, 'data'));
  for (const f of ['data/raw.html', 'data/list.json']) writeFileSync(join(dir, f), 'x');
  prepare(dir);
  assert.deepEqual(headers()['/data/raw'], typed('text/html; charset=utf-8'));
  assert.deepEqual(headers()['/data/raw.html'], typed('text/html; charset=utf-8'));
  assert.ok(!('/data/:page' in headers()));
});

test('rejects more than 100 header rules', () => {
  mkdirSync(join(dir, 'data'));
  writeFileSync(join(dir, 'data/list.json'), 'x');
  for (let n = 0; n < 60; n++) writeFileSync(join(dir, `data/p${n}.html`), 'x');
  assert.throws(() => prepare(dir), /header rules/);
});
