import { createServer } from 'node:http';
import { createApiHandler } from './api.mjs';
import { staticHandler } from './static.mjs';

export async function createWoopServer({ database, directory, siteOrigin, google }) {
  const serve = await staticHandler(directory);
  const api = createApiHandler({ database, siteOrigin, google });
  return createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.setHeader('X-Frame-Options', 'DENY');
    if (new URL(request.url, siteOrigin).pathname.startsWith('/api/')) return api(request, response);
    return serve(request, response);
  });
}
