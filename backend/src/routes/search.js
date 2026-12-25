import { Router } from 'express';
import { prisma } from '../index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ students: [], programs: [], notifications: [] });

    const studentWhere = {
      OR: [
        { name: { contains: q } },
        { student_id: { contains: q } },
        { email: { contains: q } },
      ],
    };

    const programWhere = {
      OR: [
        { program_name: { contains: q } },
        { program_type: { contains: q } },
        { department: { contains: q } },
        { organizer: { contains: q } },
        { venue: { contains: q } },
      ],
    };

    const notificationWhere = {
      OR: [
        { title: { contains: q } },
        { message: { contains: q } },
      ],
    };

    const [students, programs, notifications] = await Promise.all([
      prisma.student.findMany({ where: studentWhere, take: 10 }),
      prisma.program.findMany({ where: programWhere, take: 10 }),
      prisma.notification.findMany({ where: notificationWhere, take: 10, orderBy: { created_date: 'desc' } }),
    ]);

    res.json({ students, programs, notifications });
  } catch (err) {
    next(err);
  }
});

export default router;

