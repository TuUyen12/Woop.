import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const keyOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const lifetime = 30 * 24 * 60 * 60;
const blankSalt = '00000000000000000000000000000000';
const digest = (value) => createHash('sha256').update(value).digest('hex');

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function credentialValues(body) {
  const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = body?.password;
  if (!/^[a-z0-9_]{3,24}$/.test(username) || typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new HttpError(400, 'Tên đăng nhập cần 3–24 chữ cái không dấu, số hoặc dấu _, và mật khẩu cần 12–128 ký tự.');
  }
  return { username, password };
}

export function createAccounts(database, secure) {
  const cookieName = secure ? '__Host-woop-session' : 'woop-session';
  const attempts = new Map();
  let hashing = 0;

  function limit(key, count) {
    const now = Date.now();
    if (attempts.size >= 2048) {
      for (const [entry, value] of attempts) if (value.until <= now) attempts.delete(entry);
      if (attempts.size >= 2048 && !attempts.has(key)) throw new HttpError(429, 'Hãy thử lại sau ít phút.');
    }
    let entry = attempts.get(key);
    if (!entry || entry.until <= now) attempts.set(key, entry = { count: 0, until: now + 60_000 });
    if (++entry.count > count) throw new HttpError(429, 'Bạn đã thử quá nhiều lần. Hãy đợi một phút rồi thử lại.');
  }

  async function hash(password, salt) {
    if (hashing >= 4) throw new HttpError(429, 'Máy chủ đang bận. Hãy thử lại sau ít phút.');
    hashing++;
    try { return await derive(password, Buffer.from(salt, 'hex'), 32, keyOptions); }
    finally { hashing--; }
  }

  function cookie(token, age) {
    return `${cookieName}=${token}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
  }

  function readToken(request) {
    const part = request.headers.cookie?.split(';').map((value) => value.trim()).find((value) => value.startsWith(`${cookieName}=`));
    const token = part?.slice(cookieName.length + 1);
    return /^[A-Za-z0-9_-]{43}$/.test(token || '') ? token : null;
  }

  async function start(user, request) {
    const token = randomBytes(32).toString('base64url');
    const oldToken = readToken(request);
    if (oldToken) await database.query('DELETE FROM woop_sessions WHERE token_hash = ?', [digest(oldToken)]);
    await database.query('DELETE FROM woop_sessions WHERE expires_at <= ?', [Date.now()]);
    await database.query('INSERT INTO woop_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [digest(token), user.id, Date.now() + lifetime * 1000]);
    return { user: { id: user.id, username: user.username }, cookie: cookie(token, lifetime) };
  }

  return {
    async authenticate(body, request, register) {
      const { username, password } = credentialValues(body);
      limit(`name:${username}`, 8);
      limit(`ip:${request.socket.remoteAddress || 'unknown'}`, 100);
      if (register) {
        const salt = randomBytes(16).toString('hex');
        const passwordHash = `${salt}:${(await hash(password, salt)).toString('hex')}`;
        const [user] = await database.query(
          'INSERT INTO woop_users (id, username, password_hash) VALUES (?, ?, ?) ON CONFLICT(username) DO NOTHING RETURNING id, username',
          [randomUUID(), username, passwordHash]
        );
        if (!user) throw new HttpError(409, 'Tên đăng nhập này đã được dùng.');
        return start(user, request);
      }
      const [user] = await database.query('SELECT id, username, password_hash FROM woop_users WHERE username = ?', [username]);
      const [salt, value] = user?.password_hash.split(':') || [blankSalt, '0'.repeat(64)];
      const result = await hash(password, salt);
      if (!timingSafeEqual(result, Buffer.from(value, 'hex')) || !user) throw new HttpError(401, 'Tên đăng nhập hoặc mật khẩu không đúng.');
      return start(user, request);
    },
    async current(request) {
      const token = readToken(request);
      if (!token) return null;
      const [user] = await database.query(`SELECT u.id, u.username FROM woop_sessions s
        JOIN woop_users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`, [digest(token), Date.now()]);
      return user || null;
    },
    async logout(request) {
      const token = readToken(request);
      if (token) await database.query('DELETE FROM woop_sessions WHERE token_hash = ?', [digest(token)]);
      return cookie('', 0);
    }
  };
}
