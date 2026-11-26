import type { FastifyBaseLogger } from 'fastify';
import type { Db } from '../db.js';
import { processScheduled } from '../services/licensing.js';

/** Arbitrary constant: identifies this job's Postgres advisory lock. */
const LOCK_KEY = 74_201_126;
const INTERVAL_MS = 60_000;

/**
 * Runs time-driven transitions every minute. A transaction-level advisory lock
 * makes it safe to run several API processes: only one does the work per tick,
 * the others skip. A missed tick is harmless — the next one catches up.
 */
export function startScheduler(db: Db, log: FastifyBaseLogger): () => void {
  let running = false;
  let lastSuccess: Date | null = null;

  const tick = async () => {
    if (running) return; // previous tick still in progress in this process
    running = true;
    const started = Date.now();
    try {
      // The lock lives as long as this (otherwise idle) transaction, on one pooled connection;
      // the work itself runs in its own short transactions.
      await db.$transaction(
        async (lockTx) => {
          const acquired = await lockTx.$queryRaw<{ ok: boolean }[]>`SELECT pg_try_advisory_xact_lock(${LOCK_KEY}) AS ok`;
          if (!acquired[0]?.ok) return;
          const result = await processScheduled(db);
          lastSuccess = new Date();
          if (result.issued || result.expired || result.failed.length) {
            log.info({ job: 'scheduler', issued: result.issued, expired: result.expired, failed: result.failed.length, ms: Date.now() - started }, 'scheduled transitions');
          }
          for (const f of result.failed) log.error({ job: 'scheduler', requestId: f.requestId, err: f.error }, 'scheduled issuance failed');
        },
        { timeout: 55_000, maxWait: 5_000 },
      );
    } catch (error) {
      log.error({ job: 'scheduler', err: error, lastSuccess }, 'scheduler tick failed');
    } finally {
      running = false;
    }
  };

  void tick();
  const timer = setInterval(() => void tick(), INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
