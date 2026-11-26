import { execSync } from 'node:child_process';
import pg from 'pg';
import { testEnv } from './env.js';

/**
 * Creates (once) and resets the `<db>_test` database, applies migrations and
 * loads the seed, so every run starts from the same known data.
 */
export default async function setup() {
  const env = testEnv();
  const url = new URL(env.DATABASE_URL);
  const dbName = url.pathname.slice(1);
  const admin = new URL(env.DATABASE_URL);
  admin.pathname = '/postgres';
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  if (exists.rowCount === 0) await client.query(`CREATE DATABASE "${dbName}"`);
  await client.end();

  const childEnv = { ...process.env, ...env, SEED_FORCE: '1' };
  execSync('npx prisma migrate deploy', { env: childEnv, stdio: 'ignore' });
  execSync('npx tsx prisma/seed.ts', { env: childEnv, stdio: 'ignore' });
}
