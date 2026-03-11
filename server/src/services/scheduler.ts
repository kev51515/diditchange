import cron from 'node-cron';
import { CheckInterval } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { runCheck } from './checker';

const INTERVAL_MS: Record<CheckInterval, number> = {
  m30: 30 * 60 * 1000,
  h1: 60 * 60 * 1000,
  h8: 8 * 60 * 60 * 1000,
  d1: 24 * 60 * 60 * 1000,
  w1: 7 * 24 * 60 * 60 * 1000,
};

export function computeNextCheckAt(interval: CheckInterval): Date {
  return new Date(Date.now() + INTERVAL_MS[interval]);
}

const CONCURRENCY = 5;

async function processDueMonitors(): Promise<void> {
  const due = await prisma.monitor.findMany({
    where: {
      isActive: true,
      nextCheckAt: { lte: new Date() },
    },
    select: { id: true },
    take: 50,
  });

  if (due.length === 0) return;

  // Process in batches of CONCURRENCY
  for (let i = 0; i < due.length; i += CONCURRENCY) {
    const batch = due.slice(i, i + CONCURRENCY);
    await Promise.allSettled(batch.map((m) => runCheck(m.id)));
  }
}

export function startScheduler(): void {
  // Run every minute
  cron.schedule('* * * * *', async () => {
    try {
      await processDueMonitors();
    } catch (err) {
      console.error('Scheduler error:', err);
    }
  });

  console.log('✅ Scheduler started (polling every minute)');
}
