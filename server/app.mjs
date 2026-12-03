import { createServer } from 'node:http';
import { createAccounts, HttpError } from './accounts.mjs';
import { createLibraryDatabase } from './library.mjs';
import { staticHandler } from './static.mjs';

function json(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data));
}

async function readJson(request) {
  if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new HttpError(415, 'Yêu cầu không đúng định dạng.');
  }
  const parts = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > 256_000) throw new HttpError(413, 'Yêu cầu vượt giới hạn dung lượng.');
    parts.push(part);
  }
  try { return JSON.parse(Buffer.concat(parts).toString('utf8')); }
  catch { throw new HttpError(400, 'Yêu cầu không đúng định dạng.'); }
}

export async function createWoopServer({ database, directory, siteOrigin }) {
  const serve = await staticHandler(directory);
  const secure = siteOrigin.startsWith('https:');
  const accounts = createAccounts(database, secure);
  const library = createLibraryDatabase(database);

  return createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.setHeader('X-Frame-Options', 'DENY');
    try {
      const path = new URL(request.url, siteOrigin).pathname;
      if (!path.startsWith('/api/')) return await serve(request, response);
      const method = request.method;
      if (method === 'POST' && request.headers.origin !== siteOrigin) throw new HttpError(403, 'Nguồn yêu cầu không hợp lệ.');
      if (path === '/api/health' && method === 'GET') return json(response, 200, { ok: true });
      if (path === '/api/session' && method === 'GET') {
        return json(response, 200, { user: await accounts.current(request) });
      }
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
  });
}
