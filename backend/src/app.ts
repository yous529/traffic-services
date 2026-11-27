import { existsSync } from 'node:fs';
import path from 'node:path';
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { AppContext } from './context.js';
import { Prisma } from './db.js';
import { AppError, STATUS_OF, type ErrorCode } from './lib/errors.js';
import { MAX_UPLOAD_BYTES } from './lib/files.js';
import { publicRoutes } from './routes/public.js';
import { citizenRoutes } from './routes/citizen/index.js';
import { officerRoutes } from './routes/officer/index.js';
import { adminRoutes } from './routes/admin/index.js';

const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

function errorBody(code: ErrorCode, message: string, extra: Record<string, unknown> = {}) {
  return { code, message, ...extra };
}

export async function buildApp(ctx: AppContext): Promise<FastifyInstance> {
  const publicDir = path.resolve(ctx.config.PUBLIC_DIR);
  const staticRoot = existsSync(publicDir) ? publicDir : null;

  const app = Fastify({
    logger:
      ctx.config.NODE_ENV === 'test'
        ? false
        : {
            level: ctx.config.LOG_LEVEL,
            // Never log credentials or tokens.
            redact: ['req.headers.authorization', 'req.headers.cookie', 'req.body.password', 'req.body.newPassword', 'req.body.current', 'req.body.next'],
          },
    genReqId: () => crypto.randomUUID(),
    requestIdHeader: 'x-request-id',
    // Trust exactly one proxy hop (the platform's load balancer); a client-sent X-Forwarded-For is not trusted.
    trustProxy: ctx.config.TRUST_PROXY ? (_address: string, hop: number) => hop === 0 : false,
    bodyLimit: 256 * 1024,
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.decorate('ctx', ctx);
  app.decorateRequest('citizen', null);
  app.decorateRequest('officer', null);
  app.decorateRequest('principal', null);

  app.addHook('onSend', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });

  /* ------------------------------------------------------------ error contract */
  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.status).send(
        errorBody(error.code, error.message, {
          ...(error.details ? { details: error.details } : {}),
          ...(error.fields ? { fields: error.fields } : {}),
        }),
      );
    }
    if (hasZodFastifySchemaValidationErrors(error)) {
      const fields: Record<string, string> = {};
      for (const issue of error.validation) {
        const path = String(issue.instancePath ?? '').replace(/^\//, '').replace(/\//g, '.') || String(issue.params?.issue ? (issue.params.issue as { path?: unknown[] }).path?.join('.') ?? '' : '');
        fields[path || '_'] = issue.message ?? 'invalid';
      }
      return reply.status(400).send(errorBody('VALIDATION', 'invalid input', { fields }));
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') return reply.status(409).send(errorBody('CONFLICT', 'duplicate', { details: { reason: 'UNIQUE_VIOLATION' } }));
      if (error.code === 'P2025') return reply.status(404).send(errorBody('NOT_FOUND', 'not found'));
      if (error.code === 'P2003') return reply.status(409).send(errorBody('CONFLICT', 'reference', { details: { reason: 'FOREIGN_KEY' } }));
      if (error.code === 'P2034') return reply.status(409).send(errorBody('CONFLICT', 'retry', { details: { reason: 'WRITE_CONFLICT' } }));
    }
    // Database restarting or unreachable: retryable, not a bug.
    const cause = (error as { meta?: { driverAdapterError?: { cause?: { originalCode?: unknown; code?: unknown } } } }).meta?.driverAdapterError?.cause;
    const dbCode = String(cause?.originalCode ?? cause?.code ?? (error as { code?: string }).code ?? '');
    const unreachable = /^(ECONNREFUSED|ECONNRESET|ETIMEDOUT|ER_GET_CONNECTION_TIMEOUT|ER_CONNECTION_TIMEOUT|PROTOCOL_CONNECTION_LOST|1040|1053|2002|2003|2006|2013|P1001|P1017|P2024)$/.test(dbCode);
    if (unreachable || /pool timeout|retrieve a connection from pool/i.test(error.message ?? '')) {
      request.log.warn({ dbCode }, 'database unavailable');
      return reply.status(503).header('retry-after', '5').send(errorBody('SERVICE_UNAVAILABLE', 'database unavailable, retry shortly'));
    }
    const status = error.statusCode ?? 500;
    if (status === 413 || error.code === 'FST_REQ_FILE_TOO_LARGE') return reply.status(413).send(errorBody('FILE_TOO_LARGE', 'file too large'));
    if (status === 429) return reply.status(429).send(errorBody('RATE_LIMITED', 'too many requests'));
    if (status === 415) return reply.status(415).send(errorBody('BAD_FILE_TYPE', 'unsupported media type'));
    if (status >= 400 && status < 500) {
      const code: ErrorCode = status === 404 ? 'NOT_FOUND' : status === 401 ? 'UNAUTHORIZED' : status === 403 ? 'FORBIDDEN' : 'VALIDATION';
      return reply.status(STATUS_OF[code]).send(errorBody(code, error.message));
    }
    // Unexpected: log with the request id, return only the trace id.
    request.log.error({ err: error }, 'unhandled error');
    return reply.status(500).send(errorBody('INTERNAL', 'internal error', { traceId: request.id }));
  });

  app.setNotFoundHandler((request, reply) => {
    // Admin SPA: unknown /admin/* paths are client-side routes → serve its index.html.
    if (staticRoot && request.method === 'GET' && request.url.startsWith('/admin/') && existsSync(path.join(staticRoot, 'admin', 'index.html'))) {
      return reply.header('cache-control', 'no-cache').sendFile('index.html', path.join(staticRoot, 'admin'));
    }
    return reply.status(404).send(errorBody('NOT_FOUND', 'route not found'));
  });

  /* ---------------------------------------------------------------- plugins */
  await app.register(helmet, {
    // Images and PDFs are embedded by the admin web app on another origin.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
    // OpenStreetMap's tile policy requires a Referer; helmet's default (no-referrer)
    // gets map tiles blocked. This sends only the origin to other sites.
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  });
  const extraOrigins = ctx.config.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true); // native apps and curl send no Origin
      const allowed = extraOrigins.includes(origin) || (ctx.config.NODE_ENV !== 'production' && LOCAL_ORIGIN.test(origin));
      cb(null, allowed);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['authorization', 'content-type', 'idempotency-key', 'x-request-id'],
    exposedHeaders: ['x-request-id', 'content-disposition'],
    maxAge: 600,
  });
  await app.register(rateLimit, { global: true, max: 300, timeWindow: '1 minute' });
  await app.register(multipart, { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 4, parts: 6 } });
  await app.register(swagger, {
    openapi: {
      info: { title: 'Traffic services API', version: '1.0.0', description: 'Citizen, traffic-officer and admin endpoints.' },
      components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
    },
    transform: jsonSchemaTransform,
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  /* ----------------------------------------------------------------- routes */
  app.get('/health', { schema: { hide: true } }, async (_request, reply) => {
    try {
      await ctx.db.$queryRaw`SELECT 1`;
      return { status: 'ok', db: 'ok', time: new Date().toISOString() };
    } catch {
      return reply.status(503).send({ status: 'degraded', db: 'unreachable' });
    }
  });

  app.get(
    '/files/:id',
    {
      schema: {
        hide: true,
        params: z.object({ id: z.uuid() }),
        querystring: z.object({ exp: z.coerce.number().int(), sig: z.string().max(64) }),
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      if (!ctx.files.verify(id, request.query.exp, request.query.sig)) throw new AppError('FORBIDDEN', 'link expired or invalid');
      const upload = await ctx.db.upload.findUnique({ where: { id }, include: { blob: true } });
      if (!upload?.blob) throw new AppError('NOT_FOUND');
      reply
        .header('content-type', upload.mimeType)
        .header('cache-control', 'private, max-age=3600')
        .header('x-content-type-options', 'nosniff')
        .header('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox")
        .header('content-disposition', `inline; filename*=UTF-8''${encodeURIComponent(upload.fileName)}`);
      return reply.send(Buffer.from(upload.blob.data));
    },
  );

  /* ------------------------------------------------- web apps (same origin) */
  // The deployed build serves the admin platform and the web builds of both Flutter
  // apps from here, so one link opens everything and no CORS is involved.
  if (staticRoot) {
    await app.register(fastifyStatic, {
      root: staticRoot,
      prefix: '/',
      index: ['index.html'],
      wildcard: true,
      setHeaders: (res, filePath) => {
        // Entry pages must be re-checked; hashed assets can be cached.
        if (filePath.endsWith('.html') || filePath.endsWith('flutter_bootstrap.js') || filePath.endsWith('flutter_service_worker.js')) {
          res.header('cache-control', 'no-cache');
        }
      },
    });
    for (const appPath of ['admin', 'citizen', 'officer']) {
      app.get(`/${appPath}`, { schema: { hide: true } }, (_request, reply) => reply.redirect(`/${appPath}/`));
    }
  }

  await app.register(publicRoutes, { prefix: '/api/v1' });
  await app.register(citizenRoutes, { prefix: '/api/v1/citizen' });
  await app.register(officerRoutes, { prefix: '/api/v1/officer' });
  await app.register(adminRoutes, { prefix: '/api/v1/admin' });

  return app as unknown as FastifyInstance;
}
