export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS web_users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL COLLATE NOCASE UNIQUE, name TEXT NOT NULL,
    password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)), preferences TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, last_login_at INTEGER
  )`,
  'CREATE INDEX IF NOT EXISTS web_users_role_active ON web_users(role, active)',
  `CREATE TABLE IF NOT EXISTS web_sessions (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES web_users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS web_sessions_user ON web_sessions(user_id)',
  'CREATE INDEX IF NOT EXISTS web_sessions_expiry ON web_sessions(expires_at)',
  `CREATE TABLE IF NOT EXISTS web_auth_attempts (
    key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at INTEGER NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS web_auth_attempts_expiry ON web_auth_attempts(reset_at)',
];
