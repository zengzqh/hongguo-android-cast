import { createHash, pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';
import { accountStore, createSession, createUser, userByEmail } from '../api/account-store.mjs';
import { BUILTIN_ADMIN } from '../api/builtin-admin.mjs';

export const TEST_PASSWORD = 'StrongPass123!';

export function fixtureHash(password, salt = randomBytes(16).toString('hex')) {
  return `pbkdf2$210000$${salt}$${pbkdf2Sync(password, salt, 210000, 32, 'sha256').toString('hex')}`;
}

export async function fixtureSession(db, email) {
  const store = accountStore(db); await store.ensure();
  const user = await userByEmail(store, email);
  if (!user) throw new Error('Fixture account not found');
  const token = randomBytes(32).toString('hex');
  await createSession(store, createHash('sha256').update(token).digest('hex'), user.id, Date.now(), 7 * 24 * 60 * 60 * 1000);
  return { cookie: `hg_session=${token}`, user };
}

export async function fixtureUser(db, { email, name = email.split('@')[0], password = TEST_PASSWORD, role = 'user' }) {
  const store = accountStore(db); await store.ensure();
  const id = randomUUID(), now = Date.now();
  if (!await createUser(store, { id, email, name, passwordHash: fixtureHash(password), role, now })) throw new Error('Fixture account already exists');
  return fixtureSession(db, email);
}

export async function fixtureAdmin(db) { return fixtureSession(db, BUILTIN_ADMIN.email); }
