import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { OAuth2Client } from 'google-auth-library';
import { createApiHandler } from '../server/api.mjs';
import { initializeDatabase, localDatabase } from '../server/database.mjs';
import { songs } from '../src/data/songs.js';

const database = await localDatabase(':memory:');
await initializeDatabase(database);
const siteOrigin = 'https://woop.example';
const clientId = 'test-client.apps.googleusercontent.com';
const authorizations = new Map();
const identities = new Map();
let exchanges = 0;
let verifications = 0;
function clientFactory(options) {
  assert.equal(options.redirectUri, `${siteOrigin}/api/google-callback`);
  const realClient = new OAuth2Client(options);
  return {
    generateAuthUrl(values) {
      authorizations.set(values.state, values);
      return realClient.generateAuthUrl(values);
    },
    async getToken({ code, codeVerifier }) {
      exchanges++;
      const identity = identities.get(code);
      assert.ok(identity);
      assert.equal(createHash('sha256').update(codeVerifier).digest('base64url'),
        authorizations.get(identity.state).code_challenge, 'PKCE verifier matches the authorization challenge');
      return { tokens: { id_token: code } };
    },
    async verifyIdToken({ idToken, audience }) {
      verifications++;
      assert.equal(audience, clientId, 'ID token validation is bound to this Google client');
      const identity = identities.get(idToken);
      if (identity.invalid) throw new Error('invalid token signature');
      return { getPayload: () => identity.claims };
    }
  };
}
const google = { clientId, clientSecret: 'test-secret-not-public', clientFactory };
const first = createApiHandler({ database, siteOrigin, google });
const second = createApiHandler({ database, siteOrigin, google });
const disabled = createApiHandler({ database, siteOrigin });
const server = createServer((request, response) =>
  (request.headers['x-handler'] === 'disabled' ? disabled : request.headers['x-handler'] === 'second' ? second : first)(request, response));
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const local = `http://127.0.0.1:${server.address().port}`;
async function request(path, { cookie, body, handler } = {}) {
  const response = await fetch(`${local}/api/${path}`, { redirect: 'manual',
    method: body ? 'POST' : 'GET',
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(handler ? { 'x-handler': handler } : {}),
      ...(body ? { Origin: siteOrigin, 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, location: response.headers.get('location'),
    cookies: response.headers.getSetCookie(), text: await response.text() };
}
async function begin(next = '/albums.html?genre=pop#collection') {
  const response = await request(`google-start?next=${encodeURIComponent(next)}`);
  assert.equal(response.status, 303);
  const url = new URL(response.location);
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('client_id'), clientId);
  assert.equal(url.searchParams.get('redirect_uri'), `${siteOrigin}/api/google-callback`);
  assert.equal(url.searchParams.get('scope'), 'openid email profile');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('access_type'), null, 'No offline Google access requested');
  assert.ok(url.searchParams.get('nonce'));
  assert.match(response.cookies[0], /^__Host-woop-google=[\w-]{43}; Path=\/; Max-Age=600; HttpOnly; SameSite=Lax; Secure$/);
  return { state: url.searchParams.get('state'), nonce: url.searchParams.get('nonce'), cookie: response.cookies[0].split(';')[0] };
}
let sequence = 0;
async function finish(flow, { claims = {}, invalid = false, cookie = flow.cookie, handler = 'second', extra = '' } = {}) {
  const code = `test-code-${++sequence}`;
  identities.set(code, { state: flow.state, invalid, claims: {
    sub: 'verified-google-subject', name: 'existing_listener', email_verified: true,
    nonce: flow.nonce, ...claims } });
  return request(`google-callback?state=${flow.state}&code=${code}${extra}`, { cookie, handler });
}
const sessionCookie = (result) => result.cookies.find((value) => value.startsWith('__Host-woop-session='))?.split(';')[0];
try {
  assert.deepEqual(JSON.parse((await request('auth-config')).text), { google: true });
  assert.deepEqual(JSON.parse((await request('auth-config', { handler: 'disabled' })).text), { google: false });
  const unavailable = await request('google-start', { handler: 'disabled' });
  assert.equal(new URL(unavailable.location).searchParams.get('auth'), 'google_unavailable');

  const passwordUser = JSON.parse((await request('register', { body: { username: 'existing_listener', password: 'password-only-test-123' } })).text).user;
  const flow = await begin();
  const noCookie = await finish(flow, { cookie: '' });
  assert.equal(new URL(noCookie.location).searchParams.get('auth'), 'google_failed');
  assert.equal(exchanges, 0, 'A callback without the same browser cookie never exchanges a code');
  const signedIn = await finish(flow);
  assert.equal(signedIn.location, `${siteOrigin}/albums.html?genre=pop#collection`);
  assert.ok(sessionCookie(signedIn));
  assert.match(signedIn.cookies[0], /Max-Age=0/);
  const session = JSON.parse((await request('session', { cookie: sessionCookie(signedIn) })).text).user;
  assert.equal(session.displayName, 'existing_listener');
  assert.notEqual(session.id, passwordUser.id, 'Google identities do not merge with matching password accounts');
  assert.equal(verifications, 1, 'Tokens must be verified before starting a WOOP session');

  const edit = { kind: 'favorite', id: songs[0].id, remove: false };
  assert.equal((await request('library', { cookie: sessionCookie(signedIn), body: { userId: session.id, edits: [edit] } })).status, 200);
  const repeat = await finish(await begin('/index.html#playlists'), { claims: { name: 'Tên mới' } });
  const returning = JSON.parse((await request('library', { cookie: sessionCookie(repeat) })).text);
  assert.equal(returning.user.id, session.id);
  assert.equal(returning.user.displayName, 'Tên mới');
  assert.deepEqual(returning.library.favorites, [songs[0].id], 'The same Google subject keeps its private library');
  const count = exchanges;
  assert.equal(new URL((await finish(flow)).location).searchParams.get('auth'), 'google_failed');
  assert.equal(exchanges, count, 'Consumed state cannot be replayed');

  for (const scenario of [ { invalid: true }, { claims: { nonce: 'wrong-nonce' } },
    { claims: { email_verified: false } }, { claims: { sub: '' } } ]) {
    const rejected = await finish(await begin(), scenario);
    assert.equal(new URL(rejected.location).searchParams.get('auth'), 'google_failed');
    assert.equal(sessionCookie(rejected), undefined, 'Invalid identities never get a WOOP session');
  }
  const expired = await begin();
  await database.query('UPDATE woop_oauth_states SET expires_at = 0');
  const beforeExpired = exchanges;
  assert.equal(new URL((await finish(expired)).location).searchParams.get('auth'), 'google_failed');
  assert.equal(exchanges, beforeExpired);
  const cancelled = await begin('/albums.html');
  const cancellation = await request(`google-callback?state=${cancelled.state}&error=access_denied`, { cookie: cancelled.cookie });
  assert.equal(new URL(cancellation.location).searchParams.get('auth'), 'google_cancelled');
  assert.equal(new URL(cancellation.location).searchParams.get('next'), '/albums.html');
  const openRedirect = await finish(await begin('https://untrusted.example/steal'));
  assert.equal(openRedirect.location, `${siteOrigin}/index.html`, 'External return links are never followed');
  const downgraded = await request('login', { body: { username: session.username, password: 'password-only-test-123' } });
  assert.equal(sessionCookie(downgraded), undefined, 'Google-only users cannot authenticate with a local password');
  assert.equal((await request('logout', { cookie: sessionCookie(repeat), body: {} })).status, 200);
  assert.equal(JSON.parse((await request('session', { cookie: sessionCookie(repeat) })).text).user, null);
  console.log('Google OAuth checks passed: PKCE, browser state, token verification, replay/expiry, cancellation, separate identities, shared library and logout.');
} finally {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  database.close();
}
