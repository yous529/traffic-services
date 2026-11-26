import { defineConfig, env } from 'prisma/config';

try {
  process.loadEnvFile();
} catch {
  /* no .env file: rely on the real environment */
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
