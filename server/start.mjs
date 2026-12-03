import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeDatabase, localDatabase, tursoDatabase } from './database.mjs';
import { createWoopServer } from './app.mjs';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const directory = process.argv[2] === 'src' ? 'src' : 'dist';
const onRender = process.env.RENDER === 'true';
const hosted = onRender || process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT || (onRender ? 10000 : 5173));
const host = onRender ? '0.0.0.0' : '127.0.0.1';
const siteOrigin = new URL(process.env.WOOP_ORIGIN || process.env.RENDER_EXTERNAL_URL || `http://127.0.0.1:${port}`).origin;
const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: token } = process.env;

if (Boolean(url) !== Boolean(token) || (hosted && !url)) throw new Error('Configure TURSO_DATABASE_URL and TURSO_AUTH_TOKEN together for hosted Woop.');
if (hosted && !siteOrigin.startsWith('https:')) throw new Error('Hosted Woop requires its public HTTPS origin.');

let database;
if (url) database = tursoDatabase(url, token);
else {
  const localState = resolve(project, '.woop');
  await mkdir(localState, { recursive: true });
  database = await localDatabase(resolve(localState, 'library.sqlite'));
}
await initializeDatabase(database);
const server = await createWoopServer({ database, directory: resolve(project, directory), siteOrigin });
server.listen(port, host, () => console.log(`Woop ready on port ${port} with ${url ? 'Turso' : 'local SQLite'}.`));
