// Verifies that every internal href/src in the built site resolves to a file in dist/.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

const DIST = resolve('dist');
const BASE = '/CharlesMcGowenBlog';
if (!existsSync(DIST)) {
  console.error('dist/ not found. Run `npm run build` first.');
  process.exit(2);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const htmlFiles = walk(DIST).filter((f) => f.endsWith('.html'));
const attr = /\b(?:href|src)=["']([^"']+)["']/g;
const broken = [];
let checked = 0;

function resolves(target) {
  const clean = target.split('#')[0].split('?')[0];
  if (!clean) return true;
  let rel;
  if (clean.startsWith('/')) {
    if (!BASE) {
      rel = clean;
    } else if (clean === BASE) {
      rel = '/';
    } else if (clean.startsWith(`${BASE}/`)) {
      rel = clean.slice(BASE.length);
    } else {
      return false;
    }
  } else {
    rel = join('/', dirname(relativeFromDist(current)), clean);
  }
  const base = join(DIST, rel);
  if (existsSync(base) && statSync(base).isFile()) return true;
  if (existsSync(join(base, 'index.html'))) return true;
  return false;
}

let current = '';
function relativeFromDist(f) {
  return f.slice(DIST.length).replace(/\\/g, '/');
}

for (const file of htmlFiles) {
  current = file;
  const html = readFileSync(file, 'utf8');
  for (const m of html.matchAll(attr)) {
    const url = m[1];
    if (/^(https?:)?\/\//.test(url) || /^(mailto:|tel:|data:|javascript:)/.test(url) || url.startsWith('#')) continue;
    checked++;
    if (!resolves(url)) broken.push(`${relativeFromDist(file)} -> ${url}`);
  }
}

console.log(`Checked ${checked} internal links/assets across ${htmlFiles.length} pages.`);
if (broken.length) {
  console.error(`\n${broken.length} BROKEN:\n` + broken.map((b) => '  ' + b).join('\n'));
  process.exit(1);
}
console.log('No broken internal links.');
