import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { accountReturnUrl } from '../src/utils/account-navigation.js';

const digest = (value) => createHash('sha256').update(value).digest('hex');
const random = () => randomBytes(32).toString('base64url');
const validState = (value) => /^[\w-]{43}$/.test(value || '');

export function createGoogleAuth({ database, accounts, siteOrigin, clientId, clientSecret,
  clientFactory = (options) => new OAuth2Client(options) }) {
  const enabled = Boolean(clientId && clientSecret);
  const secure = siteOrigin.startsWith('https:');
  const name = secure ? '__Host-woop-google' : 'woop-google';
  const loginPage = new URL('/login.html', siteOrigin);
  const client = enabled ? clientFactory({ clientId, clientSecret,
    redirectUri: new URL('/api/google-callback', siteOrigin).href,
    transporterOptions: { timeout: 10000 } }) : null;
  const cookie = (value, age) => `${name}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
  function redirect(response, location, cookies) {
    response.writeHead(303, { Location: location, 'Set-Cookie': cookies,
      'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' });
    response.end();
  }
  function failed(response, reason, next) {
    const target = new URL(loginPage);
    target.searchParams.set('auth', reason);
    const destination = new URL(accountReturnUrl(next, loginPage));
    target.searchParams.set('next', destination.pathname + destination.search + destination.hash);
    redirect(response, target.href, [cookie('', 0)]);
  }
  return {
    enabled,
    async start(request, response) {
      const url = new URL(request.url, siteOrigin);
      if (!enabled) return failed(response, 'google_unavailable', url.searchParams.get('next'));
      await accounts.limitGoogle(request);
      const state = random();
      const verifier = random();
      const nonce = random();
      const target = new URL(accountReturnUrl(url.searchParams.get('next'), loginPage));
      await database.query('DELETE FROM woop_oauth_states WHERE expires_at <= ?', [Date.now()]);
      await database.query(`INSERT INTO woop_oauth_states (state_hash, verifier, nonce, return_path, expires_at)
        VALUES (?, ?, ?, ?, ?)`, [digest(state), verifier, nonce,
      target.pathname + target.search + target.hash, Date.now() + 600_000]);
      const address = client.generateAuthUrl({ scope: ['openid', 'email', 'profile'], state, nonce,
        prompt: 'select_account', code_challenge_method: 'S256',
        code_challenge: createHash('sha256').update(verifier).digest('base64url') });
      return redirect(response, address, [cookie(state, 600)]);
    },
    async callback(request, response) {
      if (!enabled) return failed(response, 'google_unavailable');
      const url = new URL(request.url, siteOrigin);
      const state = url.searchParams.get('state');
      const stored = request.headers.cookie?.split(';').map((value) => value.trim())
        .find((value) => value.startsWith(`${name}=`))?.slice(name.length + 1);
      if (!validState(state) || !validState(stored) || !timingSafeEqual(Buffer.from(state), Buffer.from(stored))) {
        return failed(response, 'google_failed');
      }
      const [pending] = await database.query(`DELETE FROM woop_oauth_states
        WHERE state_hash = ? AND expires_at > ? RETURNING verifier, nonce, return_path`, [digest(state), Date.now()]);
      if (!pending) return failed(response, 'google_failed');
      if (url.searchParams.get('error')) return failed(response,
        url.searchParams.get('error') === 'access_denied' ? 'google_cancelled' : 'google_failed', pending.return_path);
      const code = url.searchParams.get('code');
      if (!code || code.length > 4096) return failed(response, 'google_failed', pending.return_path);
      try {
        const { tokens } = await client.getToken({ code, codeVerifier: pending.verifier });
        if (!tokens.id_token) throw new Error('Missing identity token');
        const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
        const claims = ticket.getPayload();
        if (!claims || claims.nonce !== pending.nonce || typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255 || claims.email_verified !== true) {
          throw new Error('Invalid identity claims');
        }
        const result = await accounts.googleIdentity({ subject: claims.sub,
          displayName: typeof claims.name === 'string' && claims.name.trim() ? claims.name.trim().slice(0, 100) : 'Người nghe WOOP' }, request);
        return redirect(response, accountReturnUrl(pending.return_path, loginPage), [cookie('', 0), result.cookie]);
      } catch {
        // Never log authorization codes, Google tokens, profile data or client secrets.
        return failed(response, 'google_failed', pending.return_path);
      }
    }
  };
}
