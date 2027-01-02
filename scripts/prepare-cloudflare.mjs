// Turns Jekyll's _site into what Cloudflare Workers should serve: same URLs as
// GitHub Pages, security headers, and no internal files.
import { readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const INTERNAL_FILES = [
  'CNAME', 'Dockerfile', 'README.md', 'convert-images.sh',
  'package.json', 'package-lock.json', 'tailwind.config.js',
];
const MAX_RULES = 2000; // Cloudflare's limit for static rules in _redirects

const HEADERS = `/*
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

export function prepare(siteDir) {
  const pages = readdirSync(siteDir, { recursive: true }).filter((f) => f.endsWith('.html')).sort();
  const spaced = pages.find((p) => /\s/.test(p));
  if (spaced) throw new Error(`Page path contains a space, which _redirects cannot express: ${spaced}`);

  const rules = pages.flatMap(rulesFor);
  if (rules.length > MAX_RULES) throw new Error(`${rules.length} rules exceeds Cloudflare's limit of ${MAX_RULES}`);

  for (const f of INTERNAL_FILES) rmSync(join(siteDir, f), { force: true });
  writeFileSync(join(siteDir, '_redirects'), rules.join('\n') + '\n');
  writeFileSync(join(siteDir, '_headers'), HEADERS);
  return { pages: pages.length, rules: rules.length };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { pages, rules } = prepare('_site');
  console.log(`${pages} pages, ${rules} rules`);
}
