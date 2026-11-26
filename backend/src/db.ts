import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from './generated/prisma/client.js';
import { todayIso } from './lib/dates.js';

export { Prisma };
export type Db = PrismaClient;
export type Tx = Prisma.TransactionClient;
export type DbOrTx = PrismaClient | Prisma.TransactionClient;

/**
 * One pool per process, sized for a single small API node (see DESIGN.md, capacity).
 *
 * `caCert` (PEM) is for providers whose server certificate is signed by their own CA
 * (Aiven): TLS stays on and the certificate is verified against that CA. The URL's
 * `sslmode` is dropped then, because node-postgres would let it override this setting.
 */
export function createDb(databaseUrl: string, caCert?: string): PrismaClient {
  let connectionString = databaseUrl;
  let ssl: { ca: string; rejectUnauthorized: true } | undefined;
  if (caCert) {
    const url = new URL(databaseUrl);
    for (const key of ['sslmode', 'sslrootcert', 'sslcert', 'sslkey', 'channel_binding']) url.searchParams.delete(key);
    connectionString = url.toString();
    ssl = { ca: caCert.replace(/\\n/g, '\n'), rejectUnauthorized: true };
  }
  const adapter = new PrismaPg({ connectionString, ...(ssl ? { ssl } : {}), max: 10, connectionTimeoutMillis: 10_000 });
  return new PrismaClient({ adapter });
}

/** Reference numbers are the year followed by six digits from a Postgres sequence. */
export type NumberKind = 'account' | 'request' | 'violation' | 'receipt' | 'incident';

export async function nextNumber(db: DbOrTx, kind: NumberKind): Promise<string> {
  const rows = await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT nextval('${kind}_no_seq') AS n`);
  const n = rows[0]?.n ?? 0n;
  return `${todayIso().slice(0, 4)}${String(n).padStart(6, '0')}`;
}

/** Licence numbers: category letter + 8 digits (sequence steps by 7, as in the mock). */
export async function nextLicenseNo(db: DbOrTx, category: 'A' | 'B'): Promise<string> {
  const rows = await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT nextval('license_no_seq') AS n`);
  return `${category}${String(rows[0]?.n ?? 0n).padStart(8, '0')}`;
}
