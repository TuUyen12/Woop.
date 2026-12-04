import { createAccounts, HttpError } from './accounts.mjs';
import { createLibraryDatabase } from './library.mjs';
import { createGoogleAuth } from './google.mjs';

export function json(response, status, data) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY'
  });
  response.end(JSON.stringify(data));
}

async function readJson(request) {
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new HttpError(415, 'Yêu cầu không đúng định dạng.');
  }
  const maximum = 256_000;
  if (Number(request.headers['content-length']) > maximum) throw new HttpError(413, 'Yêu cầu vượt giới hạn dung lượng.');
  // Vercel exposes a lazy, already-parsed body; a native Node request is a stream.
  let body;
  try { body = request.body; }
  catch { throw new HttpError(400, 'Yêu cầu không đúng định dạng.'); }
  if (body !== undefined) {
    if (Buffer.byteLength(JSON.stringify(body), 'utf8') > maximum) throw new HttpError(413, 'Yêu cầu vượt giới hạn dung lượng.');
    return body;
  }
  const parts = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > maximum) throw new HttpError(413, 'Yêu cầu vượt giới hạn dung lượng.');
    parts.push(part);
  }
  try { return JSON.parse(Buffer.concat(parts).toString('utf8')); }
  catch { throw new HttpError(400, 'Yêu cầu không đúng định dạng.'); }
}

export function createApiHandler({ database, siteOrigin, clientAddress, google = {} }) {
  const accounts = createAccounts(database, siteOrigin.startsWith('https:'), { clientAddress });
  const library = createLibraryDatabase(database);
  const googleAuth = createGoogleAuth({ ...google, database, accounts, siteOrigin });
  return async (request, response) => {
    try {
      const path = new URL(request.url, siteOrigin).pathname;
      const method = request.method;
      if (method === 'POST' && request.headers.origin !== siteOrigin) throw new HttpError(403, 'Nguồn yêu cầu không hợp lệ.');
      if (path === '/api/health' && method === 'GET') return json(response, 200, { ok: true });
      if (path === '/api/auth-config' && method === 'GET') return json(response, 200, { google: googleAuth.enabled });
      if (path === '/api/google-start' && method === 'GET') return await googleAuth.start(request, response);
      if (path === '/api/google-callback' && method === 'GET') return await googleAuth.callback(request, response);
      if (path === '/api/session' && method === 'GET') return json(response, 200, { user: await accounts.current(request) });
      if ((path === '/api/register' || path === '/api/login') && method === 'POST') {
        const result = await accounts.authenticate(await readJson(request), request, path === '/api/register');
        response.setHeader('Set-Cookie', result.cookie);
        return json(response, path === '/api/register' ? 201 : 200, { user: result.user });
      }
      if (path === '/api/logout' && method === 'POST') {
        response.setHeader('Set-Cookie', await accounts.logout(request));
        return json(response, 200, { user: null });
      }
      if (path === '/api/library' && ['GET', 'POST'].includes(method)) {
        const user = await accounts.current(request);
        if (!user) throw new HttpError(401, 'Hãy đăng nhập để mở thư viện tài khoản.');
        if (method === 'POST') {
          const body = await readJson(request);
          if (body?.userId !== user.id) throw new HttpError(409, 'Tài khoản đã thay đổi. Vui lòng tải lại trang.');
          await library.write(user.id, body.edits);
        }
        return json(response, 200, { user, library: await library.read(user.id) });
      }
      return json(response, 404, { error: 'Không tìm thấy yêu cầu.' });
    } catch (error) {
      if (response.headersSent || response.destroyed) return;
      if (error instanceof HttpError) return json(response, error.status, { error: error.message });
      console.error('Woop API request failed:', error.code || error.name);
      return json(response, 503, { error: 'Chưa kết nối được dữ liệu. Vui lòng thử lại.' });
    }
  };
}
