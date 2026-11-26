import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import type { PoolConfig } from 'mariadb';
import { Prisma, PrismaClient } from './generated/prisma/client.js';
import { todayIso } from './lib/dates.js';

export { Prisma };
export type Db = PrismaClient;
export type Tx = Prisma.TransactionClient;
export type DbOrTx = PrismaClient | Prisma.TransactionClient;

/**
 * MySQL pool settings from a `mysql://user:pass@host:port/db?ssl-mode=REQUIRED` URL.
 *
 * TLS: with `caCert` (Aiven: Overview → CA certificate) the server certificate is
 * verified against that CA. Without it, `ssl-mode=REQUIRED` still encrypts but cannot
 * verify the server. A plain local server (no ssl-mode) uses no TLS.
 */
export function poolConfig(databaseUrl: string, caCert?: string): PoolConfig {
  const url = new URL(databaseUrl);
  if (url.protocol !== 'mysql:' && url.protocol !== 'mariadb:') throw new Error('DATABASE_URL must be a mysql:// URL');
  const sslMode = (url.searchParams.get('ssl-mode') ?? url.searchParams.get('sslmode') ?? '').toUpperCase();
  const wantsTls = Boolean(caCert) || ['REQUIRED', 'REQUIRE', 'VERIFY_CA', 'VERIFY_IDENTITY'].includes(sslMode);
  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\//, '')),
    connectionLimit: 10,
    acquireTimeout: 10_000,
    connectTimeout: 10_000,
    // Dates are stored and read as UTC (Prisma's convention).
    timezone: 'Z',
    ...(wantsTls
      ? { ssl: caCert ? { ca: caCert.replace(/\\n/g, '\n'), rejectUnauthorized: true } : { rejectUnauthorized: false } }
      : // Local MySQL 8 without TLS: caching_sha2_password needs the server's RSA key.
        { allowPublicKeyRetrieval: true }),
  };
}

/** One pool per process, sized for a single small API node (see DESIGN.md, capacity). */
export function createDb(databaseUrl: string, caCert?: string): PrismaClient {
  const adapter = new PrismaMariaDb(poolConfig(databaseUrl, caCert));
  return new PrismaClient({ adapter });
}

/** Reference numbers are the year followed by six digits from a counter row. */
export type NumberKind = 'account' | 'request' | 'violation' | 'receipt' | 'incident';

/**
 * Increments a counter under a row lock. Inside a caller's transaction the lock is
 * held until it commits (numbers never repeat; a rolled-back transaction gives its
 * number back). Called with the root client, it runs in its own short transaction.
 */
async function nextValue(db: DbOrTx, name: NumberKind | 'license'): Promise<bigint> {
  const run = async (tx: Tx) => {
    // The UPDATE takes the row lock; the read in the same transaction sees our own value.
    const changed = await tx.$executeRaw`UPDATE NumberSequence SET value = value + step WHERE name = ${name}`;
    if (changed !== 1) throw new Error(`counter ${name} missing: run the migrations`);
    return (await tx.numberSequence.findUniqueOrThrow({ where: { name }, select: { value: true } })).value;
  };
  return '$transaction' in db ? db.$transaction(run) : run(db);
}

export async function nextNumber(db: DbOrTx, kind: NumberKind): Promise<string> {
  const n = await nextValue(db, kind);
  return `${todayIso().slice(0, 4)}${String(n).padStart(6, '0')}`;
}

/** Licence numbers: category letter + 8 digits (counter steps by 7, as in the mock). */
export async function nextLicenseNo(db: DbOrTx, category: 'A' | 'B'): Promise<string> {
  return `${category}${String(await nextValue(db, 'license')).padStart(8, '0')}`;
}
