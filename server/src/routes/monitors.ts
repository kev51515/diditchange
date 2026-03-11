import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { computeNextCheckAt } from '../services/scheduler';
import { runCheck } from '../services/checker';

const router = Router();
router.use(requireAuth);

const MAX_MONITORS = 20;

const watchModeEnum = z.enum(['full_page', 'css_selector', 'keyword', 'mixed']);
const intervalEnum = z.enum(['m30', 'h1', 'h8', 'd1', 'w1']);

const createMonitorSchema = z.object({
  name: z.string().min(1).max(100),
  url: z.string().url(),
  checkInterval: intervalEnum,
  watchMode: watchModeEnum,
  cssSelectors: z.array(z.string()).default([]),
  keywords: z
    .array(z.object({ word: z.string().min(1), condition: z.enum(['appears', 'disappears']) }))
    .default([]),
  notifyEmail: z.boolean().default(true),
});

const updateMonitorSchema = createMonitorSchema.partial();

// GET /monitors
router.get('/', async (req: AuthRequest, res: Response) => {
  const monitors = await prisma.monitor.findMany({
    where: { userId: req.userId },
    orderBy: { createdAt: 'desc' },
    include: {
      _count: { select: { changes: { where: { isRead: false } } } },
    },
  });

  const result = monitors.map((m) => ({
    ...m,
    unreadChanges: m._count.changes,
    _count: undefined,
  }));

  res.json(result);
});

// POST /monitors
router.post('/', async (req: AuthRequest, res: Response) => {
  const activeCount = await prisma.monitor.count({
    where: { userId: req.userId, isActive: true },
  });
  if (activeCount >= MAX_MONITORS) {
    res.status(429).json({ error: `Maximum of ${MAX_MONITORS} active monitors allowed` });
    return;
  }

  const parsed = createMonitorSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const data = parsed.data;
  const nextCheckAt = computeNextCheckAt(data.checkInterval);

  const monitor = await prisma.monitor.create({
    data: {
      userId: req.userId!,
      name: data.name,
      url: data.url,
      checkInterval: data.checkInterval,
      watchMode: data.watchMode,
      cssSelectors: data.cssSelectors,
      keywords: data.keywords,
      notifyEmail: data.notifyEmail,
      nextCheckAt,
    },
  });

  res.status(201).json(monitor);
});

// GET /monitors/:id
router.get('/:id', async (req: AuthRequest, res: Response) => {
  const monitor = await prisma.monitor.findFirst({
    where: { id: req.params.id, userId: req.userId },
    include: {
      changes: {
        orderBy: { detectedAt: 'desc' },
        take: 20,
        select: {
          id: true,
          changeSummary: true,
          diffText: true,
          isRead: true,
          detectedAt: true,
        },
      },
    },
  });

  if (!monitor) {
    res.status(404).json({ error: 'Monitor not found' });
    return;
  }

  res.json(monitor);
});

// PATCH /monitors/:id
router.patch('/:id', async (req: AuthRequest, res: Response) => {
  const parsed = updateMonitorSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.monitor.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Monitor not found' });
    return;
  }

  const data = parsed.data;
  const nextCheckAt =
    data.checkInterval
      ? computeNextCheckAt(data.checkInterval)
      : existing.nextCheckAt;

  // Use existing.id (verified object) to prevent any TOCTOU confusion
  const monitor = await prisma.monitor.update({
    where: { id: existing.id },
    data: { ...data, nextCheckAt, updatedAt: new Date() },
  });

  res.json(monitor);
});

// DELETE /monitors/:id
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  const existing = await prisma.monitor.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Monitor not found' });
    return;
  }

  // Use existing.id (verified object)
  await prisma.monitor.delete({ where: { id: existing.id } });
  res.status(204).send();
});

// POST /monitors/:id/pause
router.post('/:id/pause', async (req: AuthRequest, res: Response) => {
  const monitor = await prisma.monitor.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!monitor) {
    res.status(404).json({ error: 'Monitor not found' });
    return;
  }

  const updated = await prisma.monitor.update({
    where: { id: monitor.id },
    data: { isActive: false },
  });
  res.json(updated);
});

// POST /monitors/:id/resume
router.post('/:id/resume', async (req: AuthRequest, res: Response) => {
  const monitor = await prisma.monitor.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!monitor) {
    res.status(404).json({ error: 'Monitor not found' });
    return;
  }

  const nextCheckAt = computeNextCheckAt(monitor.checkInterval);
  const updated = await prisma.monitor.update({
    where: { id: monitor.id },
    data: { isActive: true, nextCheckAt },
  });
  res.json(updated);
});

// POST /monitors/:id/check  (manual trigger)
router.post('/:id/check', async (req: AuthRequest, res: Response) => {
  const monitor = await prisma.monitor.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!monitor) {
    res.status(404).json({ error: 'Monitor not found' });
    return;
  }

  // Run asynchronously, respond immediately
  runCheck(monitor.id).catch(console.error);
  res.json({ message: 'Check triggered' });
});

// GET /monitors/:id/snapshots
router.get('/:id/snapshots', async (req: AuthRequest, res: Response) => {
  const monitor = await prisma.monitor.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!monitor) {
    res.status(404).json({ error: 'Monitor not found' });
    return;
  }

  const snapshots = await prisma.snapshot.findMany({
    where: { monitorId: monitor.id },
    orderBy: { fetchedAt: 'desc' },
    take: 50,
    select: { id: true, contentHash: true, fetchedAt: true, keywordState: true },
  });

  res.json(snapshots);
});

// GET /monitors/:id/snapshots/:snapshotId
router.get('/:id/snapshots/:snapshotId', async (req: AuthRequest, res: Response) => {
  const monitor = await prisma.monitor.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!monitor) {
    res.status(404).json({ error: 'Monitor not found' });
    return;
  }

  const snapshot = await prisma.snapshot.findFirst({
    where: { id: req.params.snapshotId, monitorId: monitor.id },
  });
  if (!snapshot) {
    res.status(404).json({ error: 'Snapshot not found' });
    return;
  }

  res.json(snapshot);
});

export default router;
