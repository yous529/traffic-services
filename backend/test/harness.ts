import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { TokenService } from '../src/auth/tokens.js';
import { loadConfig } from '../src/config.js';
import { createDb, type Db } from '../src/db.js';
import { configureDates } from '../src/lib/dates.js';
import { FileStore } from '../src/lib/files.js';
import { testEnv } from './env.js';

export interface Harness {
  app: FastifyInstance;
  db: Db;
  call: <T = any>(method: string, url: string, opts?: { token?: string; body?: unknown; headers?: Record<string, string> }) => Promise<{ status: number; body: T }>;
  login: (kind: 'admin' | 'citizen' | 'officer', user: string, password: string) => Promise<string>;
  upload: (token: string, purpose: 'REQUEST_DOCUMENT' | 'INCIDENT_PHOTO', bytes: Buffer, name?: string) => Promise<{ status: number; body: any }>;
  close: () => Promise<void>;
}

/** A minimal valid PNG (1×1). */
export const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');

export async function createHarness(): Promise<Harness> {
  const config = loadConfig({ ...process.env, ...testEnv() });
  configureDates(config.BUSINESS_TZ);
  const db = createDb(config.DATABASE_URL);
  const files = new FileStore(config.JWT_SECRET, config.PUBLIC_URL);
  const app = await buildApp({ config, db, tokens: new TokenService(config.JWT_SECRET), files });

  const call: Harness['call'] = async (method, url, opts = {}) => {
    const res = await app.inject({
      method: method as 'GET',
      url,
      headers: { ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}), ...opts.headers },
      ...(opts.body !== undefined ? { payload: opts.body as object } : {}),
    });
    return { status: res.statusCode, body: res.body ? res.json() : undefined };
  };

  const login: Harness['login'] = async (kind, user, password) => {
    const body =
      kind === 'admin' ? { username: user, password } : kind === 'officer' ? { employeeNo: user, password } : { identifier: user, password };
    const res = await call('POST', `/api/v1/${kind}/auth/login`, { body });
    if (res.status !== 200) throw new Error(`${kind} login failed: ${JSON.stringify(res.body)}`);
    return res.body.token as string;
  };

  const upload: Harness['upload'] = async (token, purpose, bytes, name = 'doc.png') => {
    const boundary = '----traffic-test-boundary';
    const payload = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: application/octet-stream\r\n\r\n`),
      bytes,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/citizen/uploads?purpose=${purpose}`,
      headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload,
    });
    return { status: res.statusCode, body: res.json() };
  };

  return { app, db, call, login, upload, close: async () => (await app.close(), await db.$disconnect()) };
}
