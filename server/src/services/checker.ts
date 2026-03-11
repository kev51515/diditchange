import { Monitor } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { fetchPage } from './fetcher';
import { extractContent, Keyword } from './extractor';
import { diffContent } from './differ';
import { dispatchNotifications } from './notifier';
import { sha256 } from '../utils/hash';
import { computeNextCheckAt } from './scheduler';

/**
 * Run a single check cycle for a monitor by ID.
 */
export async function runCheck(monitorId: string): Promise<void> {
  const monitor = await prisma.monitor.findUnique({ where: { id: monitorId } });
  if (!monitor) return;

  const nextCheckAt = computeNextCheckAt(monitor.checkInterval);

  try {
    await performCheck(monitor);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Check failed for monitor ${monitor.id}: ${message}`);

    await prisma.monitor.update({
      where: { id: monitor.id },
      data: {
        lastCheckedAt: new Date(),
        nextCheckAt,
        lastStatus: 'error',
        errorCount: { increment: 1 },
        errorMessage: message.slice(0, 500),
      },
    });
  }
}

async function performCheck(monitor: Monitor): Promise<void> {
  const keywords = (monitor.keywords as unknown as Keyword[]) || [];
  const cssSelectors = (monitor.cssSelectors as unknown as string[]) || [];
  const nextCheckAt = computeNextCheckAt(monitor.checkInterval);

  // 1. Fetch page
  const { $ } = await fetchPage(monitor.url);

  // 2. Extract content
  const { contentText, keywordState } = extractContent(
    $,
    monitor.watchMode,
    cssSelectors,
    keywords
  );

  // 3. Hash content
  const contentHash = sha256(contentText + JSON.stringify(keywordState));

  // 4. Get previous snapshot
  const prevSnapshot = await prisma.snapshot.findFirst({
    where: { monitorId: monitor.id },
    orderBy: { fetchedAt: 'desc' },
  });

  // 5. Quick hash check
  if (prevSnapshot && prevSnapshot.contentHash === contentHash) {
    // No change
    await prisma.monitor.update({
      where: { id: monitor.id },
      data: {
        lastCheckedAt: new Date(),
        nextCheckAt,
        lastStatus: 'ok',
        errorCount: 0,
        errorMessage: null,
      },
    });
    return;
  }

  // 6. Save new snapshot
  const newSnapshot = await prisma.snapshot.create({
    data: {
      monitorId: monitor.id,
      contentHash,
      contentText,
      keywordState,
    },
  });

  if (!prevSnapshot) {
    // First snapshot ever — nothing to diff against
    await prisma.monitor.update({
      where: { id: monitor.id },
      data: {
        lastCheckedAt: new Date(),
        nextCheckAt,
        lastStatus: 'ok',
        errorCount: 0,
        errorMessage: null,
      },
    });
    return;
  }

  // 7. Diff
  const prevKeywordState = (prevSnapshot.keywordState as Record<string, boolean>) || {};
  const { hasChanges, diffText, changeSummary } = diffContent(
    prevSnapshot.contentText,
    contentText,
    prevKeywordState,
    keywordState,
    keywords
  );

  if (!hasChanges) {
    await prisma.monitor.update({
      where: { id: monitor.id },
      data: { lastCheckedAt: new Date(), nextCheckAt, lastStatus: 'ok' },
    });
    return;
  }

  // 8. Record change
  const change = await prisma.change.create({
    data: {
      monitorId: monitor.id,
      prevSnapshotId: prevSnapshot.id,
      currSnapshotId: newSnapshot.id,
      diffText,
      changeSummary,
    },
  });

  // 9. Update monitor status
  await prisma.monitor.update({
    where: { id: monitor.id },
    data: {
      lastCheckedAt: new Date(),
      nextCheckAt,
      lastStatus: 'changed',
      errorCount: 0,
      errorMessage: null,
    },
  });

  // 10. Dispatch notifications
  await dispatchNotifications(
    monitor.userId,
    change.id,
    monitor.name,
    monitor.url,
    changeSummary,
    diffText,
    monitor.notifyEmail
  );

  // 11. Prune old snapshots (keep last 50)
  const old = await prisma.snapshot.findMany({
    where: { monitorId: monitor.id },
    orderBy: { fetchedAt: 'desc' },
    skip: 50,
    select: { id: true },
  });
  if (old.length > 0) {
    await prisma.snapshot.deleteMany({ where: { id: { in: old.map((s) => s.id) } } });
  }
}
