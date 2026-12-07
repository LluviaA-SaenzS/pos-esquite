import Database from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedDatabase } from './seed.js';

const schemaPath = resolve(dirname(fileURLToPath(import.meta.url)), 'schema.sql');

export function openDatabase(databasePath: string): Database.Database {
  const absolutePath = databasePath === ':memory:' ? databasePath : resolve(databasePath);
  if (absolutePath !== ':memory:') mkdirSync(dirname(absolutePath), { recursive: true });

  const db = new Database(absolutePath);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  db.exec(readFileSync(schemaPath, 'utf8'));
  seedDatabase(db);
  return db;
}

export type AppDatabase = ReturnType<typeof openDatabase>;
