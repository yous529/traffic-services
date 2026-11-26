import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  PUBLIC_URL: z.url().default('http://localhost:4000'),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  QR_SECRET: z.string().min(32),
  CORS_ORIGINS: z.string().default(''),
  OTP_DEV_CODE: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.string().regex(/^\d{6}$/).optional()),
  BUSINESS_TZ: z.string().default('Africa/Tripoli'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  SCHEDULER: z.enum(['on', 'off']).default('on'),
  /** PEM of the database provider's CA (Aiven: Overview → CA certificate). `\n` escapes are accepted. */
  DATABASE_CA_CERT: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : undefined)),
  /** Folder with the built web apps (admin/, citizen/, officer/); served when it exists. */
  PUBLIC_DIR: z.string().default('public'),
  /** `true` behind one reverse proxy (Render, Railway…), so rate limits see the real client IP. */
  TRUST_PROXY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

export type Config = z.infer<typeof schema>;

/** Reads and validates the environment once at start-up; fails loudly on bad config. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid configuration: ${issues}`);
  }
  if (parsed.data.NODE_ENV === 'production') {
    if (parsed.data.OTP_DEV_CODE) throw new Error('Invalid configuration: OTP_DEV_CODE must not be set in production');
    if (/change-me/.test(parsed.data.JWT_SECRET + parsed.data.QR_SECRET)) throw new Error('Invalid configuration: replace the example secrets');
    if (parsed.data.JWT_SECRET === parsed.data.QR_SECRET) throw new Error('Invalid configuration: JWT_SECRET and QR_SECRET must differ');
  }
  return parsed.data;
}
