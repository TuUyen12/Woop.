import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'src');
const output = join(root, 'dist');

// Only clean the known build directory inside this checkout.
if (dirname(output) !== root || output !== join(root, 'dist')) {
  throw new Error('Build output must be the project dist directory.');
}
await readdir(source);
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(source, output, { recursive: true });
console.log('Built src/ into dist/');
