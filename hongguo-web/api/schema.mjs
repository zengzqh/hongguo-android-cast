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
  `CREATE TABLE IF NOT EXISTS web_playback_identity (
    user_id TEXT PRIMARY KEY REFERENCES web_users(id) ON DELETE CASCADE,
    generation INTEGER NOT NULL DEFAULT 0, device_id TEXT, iid TEXT, cdid TEXT, cookies TEXT NOT NULL DEFAULT '',
    created_at INTEGER, last_used_at INTEGER, served INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS web_playback_config (
    id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL, fetched_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS web_playback_media (
    user_id TEXT NOT NULL REFERENCES web_users(id) ON DELETE CASCADE, series_id TEXT NOT NULL, vid TEXT NOT NULL,
    url TEXT NOT NULL, source TEXT NOT NULL, content_key TEXT, variants TEXT NOT NULL DEFAULT '[]', expires_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, series_id, vid)
  )`,
  'CREATE INDEX IF NOT EXISTS web_playback_media_expiry ON web_playback_media(expires_at)',
  `CREATE TABLE IF NOT EXISTS web_account_bootstrap (
    key TEXT PRIMARY KEY, applied_at INTEGER NOT NULL
  )`,
];
