import { isIP } from 'node:net';
import { createApiHandler, json } from './api.mjs';
import { initializeDatabase, tursoDatabase } from './database.mjs';

function publicOrigin(env) {
  const domain = env.VERCEL_ENV === 'production'
    ? env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL : env.VERCEL_URL;
  const address = new URL(env.WOOP_ORIGIN || (domain ? `https://${domain}` : ''));
  if (address.protocol !== 'https:' || address.username || address.password || address.pathname !== '/' || address.search || address.hash) {
    throw new Error('WOOP_ORIGIN must be the public HTTPS origin of this deployment.');
  }
  return address.origin;
}

function clientAddress(request) {
  // Vercel supplies this header. Local Node servers use the socket address instead.
  const forwarded = request.headers['x-vercel-forwarded-for'];
  const address = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '';
  return isIP(address) ? address : request.socket?.remoteAddress || 'unknown';
}

export function createVercelHandler({ env = process.env, databaseFactory = tursoDatabase } = {}) {
  let ready;
  async function initialize() {
    const siteOrigin = publicOrigin(env);
    if (!env.TURSO_DATABASE_URL || !env.TURSO_AUTH_TOKEN) throw new Error('Configure both Turso environment variables.');
    const database = databaseFactory(env.TURSO_DATABASE_URL, env.TURSO_AUTH_TOKEN);
    await initializeDatabase(database);
    return createApiHandler({ database, siteOrigin, clientAddress,
      google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } });
  }
  return async (request, response) => {
    let api;
    try {
      ready ??= initialize().catch((error) => { ready = undefined; throw error; });
      api = await ready;
    } catch (error) {
      console.error('Woop account initialization failed:', error.code || error.name);
      return json(response, 503, { error: 'Tài khoản tạm thời chưa khả dụng. Vui lòng thử lại sau.' });
    }
    return api(request, response);
  };
}
