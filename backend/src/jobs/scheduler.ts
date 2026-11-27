import type { FastifyBaseLogger } from 'fastify';
import type { Db } from '../db.js';
import { assignWaitingIncidents } from '../services/dispatch.js';
import { processScheduled } from '../services/licensing.js';

/** Name of this job's MySQL named lock (GET_LOCK). */
const LOCK_NAME = 'traffic.scheduler';
const INTERVAL_MS = 60_000;

/**
 * Runs time-driven transitions every minute. A MySQL named lock makes it safe to
 * run several API processes: only one does the work per tick, the others skip.
 * A missed tick is harmless — the next one catches up.
 */
export function startScheduler(db: Db, log: FastifyBaseLogger): () => void {
  let running = false;
  let lastSuccess: Date | null = null;

  const work = async () => {
    const started = Date.now();
    const result = await processScheduled(db);
    const dispatched = await assignWaitingIncidents(db);
    if (dispatched) log.info({ job: 'scheduler', dispatched }, 'waiting incidents assigned');
    lastSuccess = new Date();
    if (result.issued || result.expired || result.failed.length) {
      log.info({ job: 'scheduler', issued: result.issued, expired: result.expired, failed: result.failed.length, ms: Date.now() - started }, 'scheduled transitions');
    }
    for (const f of result.failed) log.error({ job: 'scheduler', requestId: f.requestId, err: f.error }, 'scheduled issuance failed');
  };

  const tick = async () => {
    if (running) return; // previous tick still in progress in this process
    running = true;
    try {
      // GET_LOCK belongs to a connection: taking and releasing it inside one
      // (otherwise idle) transaction keeps both on the same pooled connection.
      // The work itself runs in its own short transactions.
      await db.$transaction(
        async (lockTx) => {
          const acquired = await lockTx.$queryRaw<{ ok: number | bigint | null }[]>`SELECT GET_LOCK(${LOCK_NAME}, 0) AS ok`;
          if (Number(acquired[0]?.ok ?? 0) !== 1) return;
          try {
            await work();
          } finally {
            await lockTx.$queryRaw`SELECT RELEASE_LOCK(${LOCK_NAME}) AS released`;
          }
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
