/** Test configuration: the development database URL with a `_test` suffix, scheduler off, fixed OTP. */
export function testEnv(): Record<string, string> {
  try {
    process.loadEnvFile();
  } catch {
    /* rely on the environment */
  }
  const devUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!devUrl) throw new Error('DATABASE_URL (or TEST_DATABASE_URL) is required for tests');
  const url = new URL(devUrl);
  if (!process.env.TEST_DATABASE_URL) url.pathname = `${url.pathname}_test`;
  return {
    NODE_ENV: 'test',
    DATABASE_URL: url.toString(),
    JWT_SECRET: process.env.JWT_SECRET ?? 'test-secret-test-secret-test-secret-123',
    QR_SECRET: process.env.QR_SECRET ?? 'test-qr-secret-test-qr-secret-test-qr-12',
    OTP_DEV_CODE: '123456',
    SCHEDULER: 'off',
    PUBLIC_URL: 'http://localhost:4000',
  };
}
