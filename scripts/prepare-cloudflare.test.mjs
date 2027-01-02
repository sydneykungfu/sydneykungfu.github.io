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

test('hides only the workers.dev address from search engines', () => {
  prepare(dir);
  const [site, testHost] = read('_headers').split('\n\n');
  assert.match(site, /^\/\*\n/);
  for (const h of [
    'Strict-Transport-Security: max-age=31536000',
    'X-Content-Type-Options: nosniff',
    'X-Frame-Options: SAMEORIGIN',
    'Referrer-Policy: strict-origin-when-cross-origin',
  ]) assert.ok(site.includes(h));
  assert.ok(!site.includes('noindex'));
  assert.match(testHost, /^https:\/\/sydneykungfu\.rapid-union-88f3\.workers\.dev\/\*\n {2}X-Robots-Tag: noindex/);
});
