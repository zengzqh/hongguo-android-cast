CREATE TABLE IF NOT EXISTS web_playback_identity (
  user_id TEXT PRIMARY KEY REFERENCES web_users(id) ON DELETE CASCADE,
  generation INTEGER NOT NULL DEFAULT 0, device_id TEXT, iid TEXT, cdid TEXT, cookies TEXT NOT NULL DEFAULT '',
  created_at INTEGER, last_used_at INTEGER, served INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS web_playback_config (
  id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL, fetched_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS web_playback_media (
  user_id TEXT NOT NULL REFERENCES web_users(id) ON DELETE CASCADE, series_id TEXT NOT NULL, vid TEXT NOT NULL,
  url TEXT NOT NULL, source TEXT NOT NULL, content_key TEXT, variants TEXT NOT NULL DEFAULT '[]', expires_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, series_id, vid)
);
CREATE INDEX IF NOT EXISTS web_playback_media_expiry ON web_playback_media(expires_at);
