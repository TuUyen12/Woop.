import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { createWoopServer } from '../server/app.mjs';
import { initializeDatabase, localDatabase, tursoDatabase } from '../server/database.mjs';
import { songs } from '../src/data/songs.js';

const database = await localDatabase(':memory:');
await initializeDatabase(database);
const siteOrigin = 'https://woop.example';
const server = await createWoopServer({ database, directory: new URL('../src/', import.meta.url), siteOrigin });
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const local = `http://127.0.0.1:${server.address().port}`;
const first = { username: 'listener_one', password: 'precise-demo-password' };
const second = { username: 'listener_two', password: 'another-demo-password' };
const songId = songs[0].id;
const playlistId = `local:${randomUUID()}`;

async function request(path, { body, cookie, origin = siteOrigin } = {}) {
  const response = await fetch(`${local}/api/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body === undefined ? {} : { Origin: origin, 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie') };
}
const sessionCookie = ({ cookie }) => cookie.split(';')[0];

try {
  assert.equal((await request('library')).status, 401);
  assert.equal((await request('register', { body: first, origin: 'https://another.example' })).status, 403);
  const firstAccount = await request('register', { body: first });
  assert.equal(firstAccount.status, 201);
  assert.match(firstAccount.cookie, /^__Host-woop-session=[\w-]{43}; Path=\/; Max-Age=\d+; HttpOnly; SameSite=Lax; Secure$/);
  const firstCookie = sessionCookie(firstAccount);
  const firstId = firstAccount.data.user.id;
  assert.equal((await request('register', { body: { ...first, username: first.username.toUpperCase() } })).status, 409);
  assert.equal((await request('login', { body: { ...first, password: 'wrong-password-123' } })).status, 401);
  const [stored] = await database.query('SELECT password_hash FROM woop_users WHERE id=?', [firstId]);
  assert.match(stored.password_hash, /^[a-f0-9]{32}:[a-f0-9]{64}$/);
  const [session] = await database.query('SELECT token_hash FROM woop_sessions WHERE user_id=?', [firstId]);
  assert.match(session.token_hash, /^[a-f0-9]{64}$/);
  assert.ok(!firstCookie.includes(session.token_hash));

  const playlist = { title: 'Nhạc của tôi', description: 'Một bản nghe thử', trackIds: [songId] };
  const edits = [{ kind: 'favorite', id: songId, remove: false }, { kind: 'playlist', id: playlistId, remove: false, playlist }];
  const saved = await request('library', { cookie: firstCookie, body: { userId: firstId, edits } });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.data.library.favorites, [songId]);
  assert.deepEqual(saved.data.library.own, [{ id: playlistId, ...playlist }]);

  const secondAccount = await request('register', { body: second });
  assert.equal(secondAccount.status, 201);
  const secondCookie = sessionCookie(secondAccount);
  const secondId = secondAccount.data.user.id;
  assert.deepEqual((await request('library', { cookie: secondCookie })).data.library, { favorites: [], own: [], saved: [], liked: [] });
  assert.equal((await request('library', { cookie: secondCookie, body: { userId: firstId, edits: [{ kind: 'playlist', id: playlistId, remove: true }] } })).status, 409);
  await request('library', { cookie: secondCookie, body: { userId: secondId, edits: [{ kind: 'playlist', id: playlistId, remove: true }] } });

  const otherDevice = await request('login', { body: first });
  assert.equal(otherDevice.status, 200);
  const otherCookie = sessionCookie(otherDevice);
  assert.notEqual(otherCookie, firstCookie);
  assert.deepEqual((await request('library', { cookie: otherCookie })).data.library, saved.data.library);
  assert.equal((await request('library', { cookie: otherCookie, body: { userId: firstId, edits: [{ kind: 'favorite', id: 'not-a-song', remove: false }] } })).status, 400);

  const logout = await request('logout', { cookie: firstCookie, body: {} });
  assert.equal(logout.status, 200);
  assert.match(logout.cookie, /Max-Age=0/);
  assert.equal((await request('library', { cookie: firstCookie })).status, 401);
  assert.equal((await request('library', { cookie: otherCookie })).status, 200);

  const remote = tursoDatabase('libsql://demo.turso.io', 'server-token', async (endpoint, options) => {
    assert.equal(endpoint.href, 'https://demo.turso.io/v2/pipeline');
    assert.equal(options.headers.Authorization, 'Bearer server-token');
    assert.deepEqual(JSON.parse(options.body).requests[0].stmt.args, [{ type: 'text', value: firstId }]);
    return Response.json({ results: [{ type: 'ok', response: { type: 'execute', result: { cols: [{ name: 'id' }], rows: [[{ type: 'text', value: firstId }]] } } }] });
  });
  assert.deepEqual(await remote.query('SELECT id FROM woop_users WHERE id=?', [firstId]), [{ id: firstId }]);
  console.log('Account tests passed: registration, login, session cookies, password hashing, isolated libraries, cross-device sign-in and Turso protocol.');
} finally {
  await new Promise((resolve) => server.close(resolve));
  database.close();
}
