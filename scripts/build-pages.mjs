import './build.mjs';
import { writeFile } from 'node:fs/promises';
import { redirectDocument } from './pages-redirect.mjs';

for (const page of ['index.html', 'albums.html', 'login.html']) {
  await writeFile(new URL(`../dist/${page}`, import.meta.url), redirectDocument(page));
}
console.log('GitHub Pages entry points redirect to the full WOOP website on Vercel.');
