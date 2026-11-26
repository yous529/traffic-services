import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineConfig } from 'prisma/config';

try {
  process.loadEnvFile();
} catch {
  /* no .env file: rely on the real environment */
}

/**
 * URL for the Prisma CLI (migrations). The app connects through the MariaDB driver
 * (src/db.ts); the CLI has its own MySQL client with different TLS parameters:
 * - with DATABASE_CA_CERT (Aiven): TLS verified against that CA (`sslcert` + `sslaccept=strict`);
 * - with `ssl-mode=REQUIRED` only: encrypted, certificate not verified;
 * - a plain local URL is used as is.
 */
function cliUrl(): string {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL is not set');
  const url = new URL(raw);
  const sslMode = (url.searchParams.get('ssl-mode') ?? '').toUpperCase();
  url.searchParams.delete('ssl-mode');
  const ca = process.env.DATABASE_CA_CERT?.trim();
  if (ca) {
    const caFile = path.join(tmpdir(), 'traffic-db-ca.pem');
    writeFileSync(caFile, ca.replace(/\\n/g, '\n'), { mode: 0o600 });
    url.searchParams.set('sslcert', caFile);
    url.searchParams.set('sslaccept', 'strict');
  } else if (sslMode === 'REQUIRED') {
    url.searchParams.set('sslaccept', 'accept_invalid_certs');
  }
  return url.toString();
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: cliUrl(),
  },
});
