// Compares two hosts serving this site, URL by URL. Needs a built _site for the list of files.
// Usage: node scripts/check-parity.mjs https://sydneykungfu.au http://localhost:8799
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { relative, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const EXTRA_PATHS = [
  '/nope-xyz', '/enroll/', '/Enroll.html', '/blog/nope.html',
  '/blog?utm=x', '/enroll.html?gclid=x', '/?utm=x',
];
const SAME_TYPE = { 'audio/mp3': 'audio/mpeg', 'application/javascript': 'text/javascript' };
const PARALLEL = 16;
const TIMEOUT_MS = 20000;

export function pathsFor(siteDir) {
  const files = readdirSync(siteDir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => '/' + relative(siteDir, join(e.parentPath, e.name)))
    .filter((f) => f !== '/_redirects' && f !== '/_headers');
  const paths = new Set([...files, ...EXTRA_PATHS]);
  for (const f of files.filter((f) => f.endsWith('.html'))) {
    paths.add(f.slice(0, -'.html'.length));
    if (f.endsWith('/index.html')) {
      const folder = f.slice(0, -'index.html'.length);
      paths.add(folder);
      if (folder !== '/') paths.add(folder.slice(0, -1));
    }
  }
  return [...paths].sort();
}

function normalType(header) {
  const [type, charset] = (header ?? '').toLowerCase().split(';').map((s) => s.trim());
  const name = SAME_TYPE[type] ?? type;
  const charsetOptional = name === 'application/json' || name === 'application/manifest+json';
  return charset && !charsetOptional ? `${name};${charset}` : name;
}

function normalBody(path, type, bytes) {
  if (path === '/sitemap.xml') {
    return [...bytes.toString().matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]).sort().join('\n');
  }
  if (type.startsWith('text/html')) {
    return bytes.toString().split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
  }
  return bytes;
}

async function fetchPage(base, path) {
  const res = await fetch(base + encodeURI(path), { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
  const bytes = Buffer.from(await res.arrayBuffer());
  const location = res.headers.get('location');
  const page = { status: res.status, location: location && location.replace(/^https?:\/\/[^/]+/, '') };
  if (res.status !== 200 && res.status !== 404) return page;
  const type = normalType(res.headers.get('content-type'));
  const body = createHash('sha256').update(normalBody(path, type, bytes)).digest('hex').slice(0, 12);
  return { ...page, type, body };
}

async function comparePath(baseA, baseB, path) {
  try {
    const [a, b] = await Promise.all([fetchPage(baseA, path), fetchPage(baseB, path)]);
    const changed = ['status', 'location', 'type', 'body'].filter((k) => a[k] !== b[k]);
    return changed.length ? [path, ...changed.map((k) => `${k}: ${a[k]} -> ${b[k]}`)].join(' | ') : null;
  } catch (err) {
    return `${path} | no answer: ${err.cause?.code ?? err.message}`;
  }
}

export async function compare(baseA, baseB, siteDir) {
  const paths = pathsFor(siteDir);
  const queue = [...paths];
  const differences = [];
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (queue.length) {
      const difference = await comparePath(baseA, baseB, queue.shift());
      if (difference) differences.push(difference);
    }
  }));
  return { checked: paths.length, differences: differences.sort() };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [baseA, baseB] = process.argv.slice(2).map((b) => b.replace(/\/$/, ''));
  if (!baseB) {
    console.error('Usage: node scripts/check-parity.mjs <baseA> <baseB>');
    process.exit(2);
  }
  const { checked, differences } = await compare(baseA, baseB, '_site');
  differences.forEach((d) => console.log(d));
  console.log(`${checked} checked, ${differences.length} different`);
  process.exitCode = differences.length ? 1 : 0;
}
