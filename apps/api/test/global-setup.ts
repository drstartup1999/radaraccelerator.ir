import { execSync } from 'node:child_process';
import path from 'node:path';
import pg from 'pg';

/**
 * Integration tests run against a real, dedicated PostgreSQL database (TEST_DATABASE_URL).
 * Its name must end in "_test"; the schema is emptied, migrated and seeded on every run.
 */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://radar:radar@localhost:5432/radar_test';
  const dbName = new URL(url).pathname.slice(1);
  if (!dbName.endsWith('_test')) throw new Error(`Refusing to reset "${dbName}": test database names must end in _test`);

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await client.end();

  const dbDir = path.resolve(import.meta.dirname, '../../../packages/db');
  const env = { ...process.env, DATABASE_URL: url };
  execSync('npx prisma migrate deploy', { cwd: dbDir, env, stdio: 'inherit' });
  execSync('npx tsx src/seed.ts', { cwd: dbDir, env, stdio: 'inherit' });
}
