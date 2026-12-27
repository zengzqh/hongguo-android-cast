import { SCHEMA } from './schema.mjs';
import { BUILTIN_ADMIN } from './builtin-admin.mjs';

const initialized = new WeakMap();

async function seedBuiltinAdmin(store) {
  const marker = await store.query('SELECT key FROM web_account_bootstrap WHERE key = ?', [BUILTIN_ADMIN.seedKey]).first();
  if (marker) return;
  const now = Date.now();
  // Never overwrite a claimed email or silently elevate an unverified ordinary account.
  let existing = await userByEmail(store, BUILTIN_ADMIN.email);
  if (!existing) {
    await store.query(`INSERT INTO web_users (id, email, name, password_hash, role, active, preferences, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'admin', 1, '{}', ?, ?) ON CONFLICT(email) DO NOTHING`, [crypto.randomUUID(), BUILTIN_ADMIN.email, BUILTIN_ADMIN.name, BUILTIN_ADMIN.passwordHash, now, now]).run();
    existing = await userByEmail(store, BUILTIN_ADMIN.email);
  }
  if (existing?.role === 'admin') await store.query('INSERT INTO web_account_bootstrap (key, applied_at) VALUES (?, ?) ON CONFLICT(key) DO NOTHING', [BUILTIN_ADMIN.seedKey, now]).run();
}

export function accountStore(database) {
  if (!database) return null;
  const native = typeof database.prepare === 'function' && typeof database.exec === 'function' && typeof database.batch !== 'function';
  const query = (sql, params = []) => {
    if (native) {
      const statement = database.prepare(sql);
      return {
        first: async () => statement.get(...params) || null,
        all: async () => statement.all(...params),
        run: async () => { const result = statement.run(...params); return { changes: Number(result.changes || 0) }; },
      };
    }
    const statement = database.prepare(sql).bind(...params);
    return {
      first: async () => await statement.first() || null,
      all: async () => (await statement.all()).results || [],
      run: async () => { const result = await statement.run(); return { changes: Number(result.meta?.changes || 0) }; },
    };
  };
  const ensure = () => {
    if (!initialized.has(database)) {
      const ready = Promise.resolve().then(async () => {
        if (native) { for (const statement of SCHEMA) database.exec(statement); }
        else await database.batch(SCHEMA.map(sql => database.prepare(sql)));
        await seedBuiltinAdmin({ query });
      });
      ready.catch(() => initialized.delete(database));
      initialized.set(database, ready);
    }
    return initialized.get(database);
  };
  return { query, ensure, database };
}

export async function userByEmail(store, email) {
  return store.query('SELECT * FROM web_users WHERE email = ? COLLATE NOCASE', [email]).first();
}

export async function userById(store, id) {
  return store.query('SELECT * FROM web_users WHERE id = ?', [id]).first();
}

export async function createUser(store, user) {
  const columns = 'id, email, name, password_hash, role, active, preferences, created_at, updated_at';
  const params = [user.id, user.email, user.name, user.passwordHash, user.role || 'user', '{}', user.now, user.now];
  const result = await store.query(`INSERT INTO web_users (${columns}) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?) ON CONFLICT(email) DO NOTHING`, params).run();
  return result.changes > 0;
}

export async function activeAdmins(store) {
  return Number((await store.query("SELECT COUNT(*) AS count FROM web_users WHERE role = 'admin' AND active = 1").first())?.count || 0);
}

export async function listUsers(store, search, offset, limit) {
  const term = search.toLowerCase();
  const where = term ? 'WHERE instr(lower(email), ?) > 0 OR instr(lower(name), ?) > 0' : '';
  const params = term ? [term, term] : [];
  const total = Number((await store.query(`SELECT COUNT(*) AS count FROM web_users ${where}`, params).first())?.count || 0);
  const items = await store.query(`SELECT id, email, name, role, active, created_at, updated_at, last_login_at FROM web_users ${where} ORDER BY created_at DESC, email ASC LIMIT ? OFFSET ?`, [...params, limit, offset]).all();
  const stats = await store.query("SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN active = 1 THEN 1 ELSE 0 END), 0) AS active, COALESCE(SUM(CASE WHEN active = 0 THEN 1 ELSE 0 END), 0) AS disabled, COALESCE(SUM(CASE WHEN role = 'admin' AND active = 1 THEN 1 ELSE 0 END), 0) AS admins FROM web_users").first();
  return { items, total, stats };
}

export async function setUser(store, id, values, now) {
  const role = values.role || null;
  const active = typeof values.active === 'boolean' ? Number(values.active) : null;
  const result = await store.query(`UPDATE web_users SET role = COALESCE(?, role), active = COALESCE(?, active), updated_at = ? WHERE id = ?
    AND NOT (role = 'admin' AND active = 1 AND (COALESCE(?, role) != 'admin' OR COALESCE(?, active) != 1)
      AND (SELECT COUNT(*) FROM web_users WHERE role = 'admin' AND active = 1 AND id != ?) = 0)`, [role, active, now, id, role, active, id]).run();
  return result.changes > 0;
}

export async function deleteUser(store, id) {
  const result = await store.query(`DELETE FROM web_users WHERE id = ? AND NOT (role = 'admin' AND active = 1
    AND (SELECT COUNT(*) FROM web_users WHERE role = 'admin' AND active = 1 AND id != ?) = 0)`, [id, id]).run();
  if (result.changes) await revokeSessions(store, id);
  return result.changes > 0;
}

export async function updateProfile(store, id, name, now) {
  await store.query('UPDATE web_users SET name = ?, updated_at = ? WHERE id = ?', [name, now, id]).run();
}

export async function updatePreferences(store, id, preferences, now) {
  await store.query('UPDATE web_users SET preferences = ?, updated_at = ? WHERE id = ?', [JSON.stringify(preferences), now, id]).run();
}

export async function updatePassword(store, id, passwordHash, now) {
  await store.query('UPDATE web_users SET password_hash = ?, updated_at = ? WHERE id = ?', [passwordHash, now, id]).run();
  await revokeSessions(store, id);
}

export async function recordLogin(store, id, now) {
  await store.query('UPDATE web_users SET last_login_at = ?, updated_at = ? WHERE id = ?', [now, now, id]).run();
}

export async function createSession(store, tokenHash, userId, now, lifetime) {
  await store.query('INSERT INTO web_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)', [tokenHash, userId, now + lifetime, now]).run();
}

export async function getSession(store, tokenHash, now) {
  return store.query('SELECT u.* FROM web_sessions s JOIN web_users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1', [tokenHash, now]).first();
}

export async function revokeSession(store, tokenHash) {
  if (tokenHash) await store.query('DELETE FROM web_sessions WHERE token_hash = ?', [tokenHash]).run();
}

export async function revokeSessions(store, userId) {
  await store.query('DELETE FROM web_sessions WHERE user_id = ?', [userId]).run();
}

export async function attempt(store, key, now, window) {
  await store.query(`INSERT INTO web_auth_attempts (key, count, reset_at) VALUES (?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET count = CASE WHEN reset_at <= ? THEN 1 ELSE count + 1 END,
    reset_at = CASE WHEN reset_at <= ? THEN ? ELSE reset_at END`, [key, now + window, now, now, now + window]).run();
  const row = await store.query('SELECT count, reset_at FROM web_auth_attempts WHERE key = ?', [key]).first();
  if (Math.random() < 0.05) {
    try { await store.query('DELETE FROM web_auth_attempts WHERE reset_at < ?', [now]).run(); }
    catch (error) { console.warn('Account rate limit cleanup failed', error); }
  }
  return row;
}
