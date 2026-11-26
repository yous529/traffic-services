import { buildApp } from './app.js';
import { TokenService } from './auth/tokens.js';
import { loadConfig } from './config.js';
import { createDb } from './db.js';
import { startScheduler } from './jobs/scheduler.js';
import { configureDates } from './lib/dates.js';
import { FileStore } from './lib/files.js';

try {
  process.loadEnvFile();
} catch {
  /* no .env file: use the real environment */
}

const config = loadConfig();
configureDates(config.BUSINESS_TZ);
const db = createDb(config.DATABASE_URL);
const files = new FileStore(config.JWT_SECRET, config.PUBLIC_URL);
const app = await buildApp({ config, db, tokens: new TokenService(config.JWT_SECRET), files });

const stopScheduler = config.SCHEDULER === 'on' ? startScheduler(db, app.log) : () => undefined;

const shutdown = async (signal: string) => {
  app.log.info({ signal }, 'shutting down');
  stopScheduler();
  await app.close();
  await db.$disconnect();
  process.exit(0);
};
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

await app.listen({ host: config.HOST, port: config.PORT });
