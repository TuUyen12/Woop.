import { readdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
for (const directory of ['src', 'scripts', 'server', 'api']) {
  const files = await readdir(join(root, directory), { recursive: true });
  for (const file of files.filter((name) => /\.(?:js|mjs)$/.test(name))) {
    const result = spawnSync(process.execPath, ['--check', join(root, directory, file)], { stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}
console.log('JavaScript syntax checks passed.');
const checks = (await readdir(join(root, 'scripts'))).filter((name) => /^check-.+\.mjs$/.test(name)).sort();
for (const check of checks) {
  const result = spawnSync(process.execPath, [join(root, 'scripts', check)], { stdio: 'inherit', cwd: root });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
