import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

// GET /changes?monitorId=&page=&limit=
router.get('/', async (req: AuthRequest, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(50, parseInt(req.query.limit as string) || 20);
  const monitorId = req.query.monitorId as string | undefined;

  // Ensure monitor belongs to user if filtered
  if (monitorId) {
    const monitor = await prisma.monitor.findFirst({
      where: { id: monitorId, userId: req.userId },
    });
    if (!monitor) {
      res.status(404).json({ error: 'Monitor not found' });
      return;
    }
  }

  const whereClause = monitorId
    ? { monitorId }
    : { monitor: { userId: req.userId } };

  const [changes, total] = await Promise.all([
    prisma.change.findMany({
      where: whereClause,
      orderBy: { detectedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        monitor: { select: { id: true, name: true, url: true } },
      },
    }),
    prisma.change.count({ where: whereClause }),
  ]);

  res.json({
    changes,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

// GET /changes/unread-count
router.get('/unread-count', async (req: AuthRequest, res: Response) => {
  const count = await prisma.change.count({
    where: { isRead: false, monitor: { userId: req.userId } },
  });
  res.json({ count });
});

// GET /changes/:id
router.get('/:id', async (req: AuthRequest, res: Response) => {
  const change = await prisma.change.findFirst({
    where: {
      id: req.params.id,
      monitor: { userId: req.userId },
    },
    include: {
      monitor: { select: { id: true, name: true, url: true, watchMode: true } },
      prevSnapshot: { select: { id: true, fetchedAt: true, keywordState: true } },
      currSnapshot: { select: { id: true, fetchedAt: true, keywordState: true } },
    },
  });

  if (!change) {
    res.status(404).json({ error: 'Change not found' });
    return;
  }

  res.json(change);
});

// PATCH /changes/:id/read
router.patch('/:id/read', async (req: AuthRequest, res: Response) => {
  const change = await prisma.change.findFirst({
    where: { id: req.params.id, monitor: { userId: req.userId } },
  });
  if (!change) {
    res.status(404).json({ error: 'Change not found' });
    return;
  }

  // Use change.id (verified object) rather than raw req.params.id
  await prisma.change.update({
    where: { id: change.id },
    data: { isRead: true },
  });
  res.json({ success: true });
});

// POST /changes/read-all
router.post('/read-all', async (req: AuthRequest, res: Response) => {
  const monitorId = req.body.monitorId as string | undefined;

  // Always scope to the authenticated user's monitors to prevent IDOR
  const whereClause = monitorId
    ? { monitorId, monitor: { userId: req.userId }, isRead: false }
    : { monitor: { userId: req.userId }, isRead: false };

  await prisma.change.updateMany({
    where: whereClause,
    data: { isRead: true },
  });

  res.json({ success: true });
});

export default router;
