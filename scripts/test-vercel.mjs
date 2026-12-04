import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createVercelHandler } from '../server/vercel.mjs';
import { localDatabase } from '../server/database.mjs';
import { songs } from '../src/data/songs.js';

const database = await localDatabase(':memory:');
const siteOrigin = 'https://woop.example';
const env = { TURSO_DATABASE_URL: 'libsql://test.turso.io', TURSO_AUTH_TOKEN: 'test-only-token', WOOP_ORIGIN: siteOrigin };
let initializations = 0;
const databaseFactory = (url, token) => {
  assert.equal(url, env.TURSO_DATABASE_URL);
  assert.equal(token, env.TURSO_AUTH_TOKEN);
  initializations++;
  return database;
};
const handlers = {
  first: createVercelHandler({ env, databaseFactory }),
  second: createVercelHandler({ env, databaseFactory }),
  production: createVercelHandler({ env: { ...env, WOOP_ORIGIN: undefined, VERCEL_ENV: 'production', VERCEL_PROJECT_PRODUCTION_URL: 'woop.example', VERCEL_URL: 'unique-build.example' }, databaseFactory }),
  preview: createVercelHandler({ env: { ...env, WOOP_ORIGIN: undefined, VERCEL_ENV: 'preview', VERCEL_URL: 'preview.example' }, databaseFactory }),
  missing: createVercelHandler({ env: { WOOP_ORIGIN: siteOrigin } }),
  insecure: createVercelHandler({ env: { ...env, WOOP_ORIGIN: 'http://woop.example' }, databaseFactory })
};
let failInitialization = true;
handlers.retry = createVercelHandler({ env, databaseFactory: () => ({
  query(...args) {
    if (failInitialization) { failInitialization = false; throw new Error('test initialization failure'); }
    return database.query(...args);
  }
}) });

// Emulate Vercel's lazy body getter while exercising real HTTP requests and cookies.
const server = createServer(async (request, response) => {
  const parts = [];
  for await (const part of request) parts.push(part);
  const text = Buffer.concat(parts).toString('utf8');
  if (text) Object.defineProperty(request, 'body', { get: () => JSON.parse(text) });
  return (handlers[request.headers['x-test-handler']] || handlers.first)(request, response);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const local = `http://127.0.0.1:${server.address().port}`;
async function request(path, { body, raw, cookie, origin = siteOrigin, handler = 'first', contentType = 'application/json' } = {}) {
  const payload = raw ?? (body === undefined ? undefined : JSON.stringify(body));
  const response = await fetch(`${local}/api/${path}`, {
    method: payload === undefined ? 'GET' : 'POST',
    headers: {
      'x-test-handler': handler, 'x-vercel-forwarded-for': '203.0.113.20',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(payload === undefined ? {} : { 'Content-Type': contentType, ...(origin ? { Origin: origin } : {}) })
    },
    body: payload
  });
  return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie'), headers: response.headers };
}

try {
  const credentials = { username: 'serverless_listener', password: 'a-real-test-password' };
  const registered = await request('register', { body: credentials });
  assert.equal(registered.status, 201);
  assert.match(registered.cookie, /^__Host-woop-session=[\w-]{43}; Path=\/; Max-Age=\d+; HttpOnly; SameSite=Lax; Secure$/);
  assert.equal(registered.headers.get('cache-control'), 'no-store');
  const cookie = registered.cookie.split(';')[0];
  const user = registered.data.user;
  assert.deepEqual((await request('session', { cookie, handler: 'second' })).data.user, user, 'Sessions survive another function instance');
  const edit = { kind: 'favorite', id: songs[0].id, remove: false };
  assert.equal((await request('library', { cookie, body: { userId: user.id, edits: [edit] } })).status, 200);
  assert.deepEqual((await request('library', { cookie, handler: 'second' })).data.library.favorites, [songs[0].id]);
  const login = await request('login', { body: credentials, handler: 'second' });
  assert.equal(login.status, 200);
  assert.equal(initializations, 2, 'Warm requests reuse initialized handlers');
  assert.equal((await request('logout', { cookie, body: {}, handler: 'second' })).status, 200);
  assert.equal((await request('session', { cookie })).data.user, null);

  assert.equal((await request('register', { body: credentials, origin: 'https://attacker.example' })).status, 403);
  assert.equal((await request('register', { body: credentials, origin: null })).status, 403);
  assert.equal((await request('register', { body: credentials, contentType: 'text/plain' })).status, 415);
  assert.equal((await request('register', { raw: '{broken-json' })).status, 400);
  assert.equal((await request('register', { body: { ...credentials, username: 'bad name' } })).status, 400);
  assert.equal((await request('register', { body: { ...credentials, password: 'short' } })).status, 400);
  assert.equal((await request('register', { body: { value: 'x'.repeat(256_001) } })).status, 413);
  assert.equal((await request('unknown')).status, 404);

  const limited = { username: 'limited_listener', password: 'incorrect-password' };
  for (let i = 0; i < 7; i++) {
    assert.equal((await request('login', { body: limited, handler: i % 2 ? 'second' : 'first' })).status, 401);
  }
  const concurrent = await Promise.all(['first', 'second'].map((handler) => request('login', { body: limited, handler })));
  assert.deepEqual(concurrent.map(({ status }) => status).sort(), [401, 429], 'Rate limits are atomic across function instances');
  const storedKeys = await database.query('SELECT key FROM woop_auth_attempts');
  assert.ok(storedKeys.every(({ key }) => /^[a-f0-9]{64}$/.test(key)), 'Rate-limit keys do not store usernames or IP addresses as plaintext');
  await database.query('UPDATE woop_auth_attempts SET until = ?', [Date.now() - 1]);
  assert.equal((await request('login', { body: limited })).status, 401, 'Expired rate limits allow another attempt');

  assert.equal((await request('login', { body: credentials, handler: 'production' })).status, 200);
  assert.equal((await request('login', { body: credentials, handler: 'preview', origin: 'https://preview.example' })).status, 200);
  for (const handler of ['missing', 'insecure']) {
    const unavailable = await request('session', { handler });
    assert.equal(unavailable.status, 503);
    assert.equal(unavailable.headers.get('cache-control'), 'no-store');
    assert.ok(!JSON.stringify(unavailable.data).includes(env.TURSO_AUTH_TOKEN));
  }
  assert.equal((await request('health', { handler: 'retry' })).status, 503);
  assert.equal((await request('health', { handler: 'retry' })).status, 200, 'A temporary initialization failure is retried');
  console.log('Vercel account tests passed: parsed request bodies, shared sessions/libraries, atomic rate limits, origin checks, validation, deployment origins and cold-start recovery.');
} finally {
  await new Promise((resolve) => server.close(resolve));
  database.close();
}
