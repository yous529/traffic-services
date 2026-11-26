import { execSync } from 'node:child_process';
import mariadb from 'mariadb';
import { poolConfig } from '../src/db.js';
import { testEnv } from './env.js';

/**
 * Creates (once) and resets the `<db>_test` database, applies migrations and
 * loads the seed, so every run starts from the same known data.
 */
export default async function setup() {
  const env = testEnv();
  const { database, ...server } = poolConfig(env.DATABASE_URL);
  if (!database || !/^[\w-]+$/.test(database)) throw new Error('unexpected test database name');
  const conn = await mariadb.createConnection(server);
  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  } finally {
    await conn.end();
  }

  const childEnv = { ...process.env, ...env, SEED_FORCE: '1' };
  execSync('npx prisma migrate deploy', { env: childEnv, stdio: 'ignore' });
  execSync('npx tsx prisma/seed.ts', { env: childEnv, stdio: 'ignore' });
}
