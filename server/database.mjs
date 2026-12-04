const schema = [
  `CREATE TABLE IF NOT EXISTS woop_users (
    id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS woop_sessions (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES woop_users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS woop_session_expiry ON woop_sessions(expires_at)',
  `CREATE TABLE IF NOT EXISTS woop_auth_attempts (
    key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS woop_auth_attempt_expiry ON woop_auth_attempts(until)',
  `CREATE TABLE IF NOT EXISTS woop_identities (
    provider TEXT NOT NULL, subject TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES woop_users(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL, PRIMARY KEY (provider, subject)
  )`,
  `CREATE TABLE IF NOT EXISTS woop_oauth_states (
    state_hash TEXT PRIMARY KEY, verifier TEXT NOT NULL, nonce TEXT NOT NULL,
    return_path TEXT NOT NULL, expires_at INTEGER NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS woop_oauth_expiry ON woop_oauth_states(expires_at)',
  `CREATE TABLE IF NOT EXISTS woop_library (
    user_id TEXT NOT NULL REFERENCES woop_users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('favorite','playlist','saved','liked')),
    item_id TEXT NOT NULL, payload TEXT, updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, kind, item_id)
  )`
];

export function tursoDatabase(url, token, fetcher = fetch) {
  const address = new URL(url.replace(/^(libsql|turso):\/\//, 'https://'));
  if (address.protocol !== 'https:' || address.username || address.password || address.pathname !== '/' || address.search || address.hash) {
    throw new Error('TURSO_DATABASE_URL must contain a Turso database origin.');
  }
  const endpoint = new URL('/v2/pipeline', address);
  return {
    async query(sql, args = []) {
      const stmt = { sql, args: args.map((value) => {
        if (value === null) return { type: 'null' };
        if (Number.isSafeInteger(value)) return { type: 'integer', value: String(value) };
        return { type: 'text', value: String(value) };
      }), want_rows: true };
      const response = await fetcher(endpoint, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests: [{ type: 'execute', stmt }, { type: 'close' }] })
      });
      if (!response.ok) throw new Error(`Turso replied with status ${response.status}.`);
      const [operation] = (await response.json()).results || [];
      if (operation?.type !== 'ok' || operation.response?.type !== 'execute') throw new Error('Turso could not run a database operation.');
      const { cols, rows } = operation.response.result;
      return rows.map((row) => Object.fromEntries(row.map(({ type, value }, index) => [
        cols[index].name, type === 'null' ? null : type === 'integer' ? Number(value) : value
      ])));
    }
  };
}

export async function localDatabase(path) {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  return { query: async (sql, args = []) => db.prepare(sql).all(...args), close: () => db.close() };
}

export async function initializeDatabase(database) {
  for (const statement of schema) await database.query(statement);
}
