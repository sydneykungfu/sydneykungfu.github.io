// Turns Jekyll's _site into what Cloudflare Workers should serve: same URLs as
// GitHub Pages, security headers, and no internal files.
import { readdirSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const INTERNAL_FILES = [
  'CNAME', 'Dockerfile', 'README.md', 'convert-images.sh',
  'package.json', 'package-lock.json', 'tailwind.config.js',
];
const MAX_RULES = 2000; // Cloudflare's limit for static rules in _redirects

const MAX_HEADER_RULES = 100; // Cloudflare's limit for rules in _headers

const HTML = 'text/html; charset=utf-8';
const ROOT_TYPES = { '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };

const BASE_HEADERS = `/*
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin

https://sydneykungfu.rapid-union-88f3.workers.dev/*
  X-Robots-Tag: noindex
`;

// The .html URLs are served as files; these rules cover the other addresses GitHub Pages accepts.
function rulesFor(page) {
  if (page === 'index.html') return ['/ /index.html 200', '/index /index.html 200'];
  if (page.endsWith('/index.html')) {
    const folder = '/' + page.slice(0, -'index.html'.length);
    return [
      `${folder.slice(0, -1)} ${folder} 301`,
      `${folder} /${page} 200`,
      `${folder}index /${page} 200`,
    ];
  }
  return [`/${page.slice(0, -'.html'.length)} /${page} 200`];
}

// Cloudflare leaves "charset=utf-8" off, which GitHub Pages sends and the Chinese text relies on.
// One ":page" rule per folder keeps this under the rule limit. Cloudflare applies rules in
// alphabetical order, so "/llms.txt" overrides "/:page".
function typesFor(pages, files) {
  const types = new Map([
    ['/*.css', 'text/css; charset=utf-8'],
    ['/*.js', 'text/javascript; charset=utf-8'],
    ['/', HTML],
    ['/*/', HTML], // folders, and the 404 page for unknown ones
  ]);
  const folderOf = (f) => f.slice(0, f.lastIndexOf('/') + 1);
  const others = files.filter((f) => !f.endsWith('.html'));
  const mixed = new Set(others.map(folderOf));
  for (const page of pages) {
    const folder = folderOf(page);
    if (folder && mixed.has(folder)) {
      types.set(`/${page}`, HTML).set(`/${page.slice(0, -'.html'.length)}`, HTML);
    } else {
      types.set(`/${folder}:page`, HTML);
    }
  }
  for (const f of others.filter((f) => !f.includes('/'))) {
    const type = ROOT_TYPES[extname(f)];
    if (!type) throw new Error(`Add the type of this file to ROOT_TYPES: ${f}`);
    types.set(`/${f}`, type);
  }
  return types;
}

export function prepare(siteDir) {
  for (const f of [...INTERNAL_FILES, '_redirects', '_headers']) rmSync(join(siteDir, f), { force: true });
  const files = readdirSync(siteDir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(siteDir, join(e.parentPath, e.name)))
    .sort();
  const pages = files.filter((f) => f.endsWith('.html'));
  const spaced = pages.find((p) => /\s/.test(p));
  if (spaced) throw new Error(`Page path contains a space, which _redirects cannot express: ${spaced}`);

  const rules = pages.flatMap(rulesFor);
  if (rules.length > MAX_RULES) throw new Error(`${rules.length} rules exceeds Cloudflare's limit of ${MAX_RULES}`);

  const types = [...typesFor(pages, files)].map(([path, type]) => `${path}\n  ! Content-Type\n  Content-Type: ${type}\n`);
  const headerRules = types.length + 2; // plus the two in BASE_HEADERS
  if (headerRules > MAX_HEADER_RULES) throw new Error(`${headerRules} header rules exceeds Cloudflare's limit of ${MAX_HEADER_RULES}`);

  writeFileSync(join(siteDir, '_redirects'), rules.join('\n') + '\n');
  writeFileSync(join(siteDir, '_headers'), [BASE_HEADERS, ...types].join('\n'));
  return { pages: pages.length, rules: rules.length };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { pages, rules } = prepare('_site');
  console.log(`${pages} pages, ${rules} rules`);
}
