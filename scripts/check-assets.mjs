import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const source = new URL('../src/', import.meta.url);
const files = (await readdir(source, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => pathToFileURL(join(entry.parentPath, entry.name)));
const names = new Set(files.map((file) => file.href));
const visited = new Set();
const fragments = [];

async function visit(url, from) {
  const hash = url.hash;
  url = new URL(url);
  url.hash = '';
  url.search = '';
  assert.ok(names.has(url.href), `Missing file or incorrect filename case: ${url.pathname} (from ${from})`);
  if (hash && url.pathname.endsWith('.html')) fragments.push({ url, hash });
  if (visited.has(url.href)) return;
  visited.add(url.href);
  if (!/\.(?:html|css|js|json)$/.test(url.pathname)) return;
  const text = await readFile(url, 'utf8');
  if (url.pathname.endsWith('.json')) JSON.parse(text);
  const references = [];
  if (url.pathname.endsWith('.html')) {
    const ids = [...text.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, `Duplicate IDs in ${url.pathname}`);
    for (const [, value] of text.matchAll(/\b(?:src|href)="([^"]+)"/g)) references.push(new URL(value, url));
  }
  if (url.pathname.endsWith('.css')) {
    for (const match of text.matchAll(/url\(\s*(?:'([^']*)'|"([^"]*)"|([^'"\s)]+))\s*\)/g)) {
      const value = match[1] ?? match[2] ?? match[3];
      if (!value.startsWith('#')) references.push(new URL(value, url));
    }
  }
  if (url.pathname.endsWith('.js')) {
    for (const [, value] of text.matchAll(/(?:import|export)\s+(?:[^;'"\n]*?\s+from\s*)?['"](\.[^'"]+)['"]/g)) references.push(new URL(value, url));
    for (const [, value] of text.matchAll(/new URL\(['"]([^'"]+)['"],\s*import\.meta\.url\)/g)) references.push(new URL(value, url));
  }
  // Catalog artwork paths are relative to the HTML document, not the data module.
  for (const [, value] of text.matchAll(/['"](\.\/assets\/[^'"]+)['"]/g)) references.push(new URL(value, source));
  for (const reference of references.filter((item) => item.protocol === 'file:')) await visit(reference, url.pathname);
}

for (const file of files.filter((url) => url.pathname.endsWith('.html'))) await visit(file, 'page entry');
// Retain the original chart metadata for provenance; validate its artwork too.
await visit(new URL('data/trending-source.json', source), 'chart provenance');
for (const { url, hash } of fragments) {
  const text = await readFile(url, 'utf8');
  assert.ok(text.includes(`id="${decodeURIComponent(hash.slice(1))}"`), `Missing anchor ${hash} in ${url.pathname}`);
}
for (const file of files) assert.ok(visited.has(file.href), `Unreferenced source file: ${file.pathname}`);
console.log(`Asset checks passed: ${files.length} source files, local imports, artwork, page anchors and no unused files.`);
