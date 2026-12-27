import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { SCHEMA } from './schema.mjs';

const databases = new Map();

export async function localDatabase(filename = process.env.HONGGUO_WEB_DB || path.resolve('.wrangler/web-local.sqlite')) {
  if (filename !== ':memory:') mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });
  if (databases.has(filename)) return databases.get(filename);
  const ready = import('node:sqlite').then(({ DatabaseSync }) => {
    const database = new DatabaseSync(filename);
    database.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    for (const statement of SCHEMA) database.exec(statement);
    return database;
  });
  databases.set(filename, ready);
  ready.catch(() => databases.delete(filename));
  return ready;
}
