import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const keyOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const lifetime = 30 * 24 * 60 * 60;
const blankSalt = '00000000000000000000000000000000';
const digest = (value) => createHash('sha256').update(value).digest('hex');
const publicUser = (user) => ({ id: user.id, username: user.username, ...(user.display_name ? { displayName: user.display_name } : {}) });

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

export function createAccounts(database, secure, { clientAddress = (request) => request.socket?.remoteAddress || 'unknown' } = {}) {
  const cookieName = secure ? '__Host-woop-session' : 'woop-session';
  let hashing = 0;

  async function limit(key, maximum) {
    const now = Date.now();
    // Atomic counters survive cold starts and are shared by all Vercel instances.
    const [entry] = await database.query(`INSERT INTO woop_auth_attempts (key, count, until) VALUES (?, 1, ?)
      ON CONFLICT(key) DO UPDATE SET
        count = CASE WHEN until <= ? THEN 1 ELSE count + 1 END,
        until = CASE WHEN until <= ? THEN excluded.until ELSE until END
      RETURNING count`, [digest(key), now + 60_000, now, now]);
    if (entry.count > maximum) throw new HttpError(429, 'Bạn đã thử quá nhiều lần. Hãy đợi một phút rồi thử lại.');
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
    return { user: publicUser(user), cookie: cookie(token, lifetime) };
  }

  return {
    async limitGoogle(request) { await limit(`google:ip:${clientAddress(request)}`, 30); },
    async googleIdentity({ subject, displayName }, request) {
      // Stable IDs keep simultaneous first logins on separate Vercel instances together.
      // Google accounts never link to password accounts by email or display name.
      const identity = digest(`google:${subject}`);
      const id = `google_${identity}`;
      await database.query(`INSERT INTO woop_users (id, username, password_hash) VALUES (?, ?, 'google')
        ON CONFLICT(id) DO NOTHING`, [id, `g.${identity.slice(0, 20)}`]);
      await database.query(`INSERT INTO woop_identities (provider, subject, user_id, display_name)
        VALUES ('google', ?, ?, ?) ON CONFLICT(provider, subject) DO UPDATE SET display_name = excluded.display_name`,
      [subject, id, displayName]);
      const [user] = await database.query(`SELECT u.id, u.username, i.display_name FROM woop_identities i
        JOIN woop_users u ON u.id = i.user_id WHERE i.provider = 'google' AND i.subject = ?`, [subject]);
      return start(user, request);
    },
    async authenticate(body, request, register) {
      await database.query('DELETE FROM woop_auth_attempts WHERE until <= ?', [Date.now()]);
      await limit(`ip:${clientAddress(request)}`, 100);
      const { username, password } = credentialValues(body);
      await limit(`name:${username}`, 8);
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
      const passwordAccount = /^[a-f0-9]{32}:[a-f0-9]{64}$/.test(user?.password_hash || '');
      const [salt, value] = passwordAccount ? user.password_hash.split(':') : [blankSalt, '0'.repeat(64)];
      const result = await hash(password, salt);
      if (!timingSafeEqual(result, Buffer.from(value, 'hex')) || !passwordAccount) throw new HttpError(401, 'Tên đăng nhập hoặc mật khẩu không đúng.');
      return start(user, request);
    },
    async current(request) {
      const token = readToken(request);
      if (!token) return null;
      const [user] = await database.query(`SELECT u.id, u.username, i.display_name FROM woop_sessions s
        JOIN woop_users u ON u.id = s.user_id
        LEFT JOIN woop_identities i ON i.user_id = u.id AND i.provider = 'google'
        WHERE s.token_hash = ? AND s.expires_at > ?`, [digest(token), Date.now()]);
      return user ? publicUser(user) : null;
    },
    async logout(request) {
      const token = readToken(request);
      if (token) await database.query('DELETE FROM woop_sessions WHERE token_hash = ?', [digest(token)]);
      return cookie('', 0);
    }
  };
}
