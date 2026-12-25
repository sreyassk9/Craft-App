import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const notifSchema = z.object({
  title: z.string(),
  message: z.string(),
  type: z.enum(['general', 'program_registration', 'reminder', 'schedule_update', 'venue_change', 'result_announcement']).default('general'),
  target_department: z.string().optional(),
  target_semester: z.number().default(0),
  target_program_id: z.string().optional(),
  target_student_id: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
});

router.get('/', async (req, res, next) => {
  try {
    const { limit } = req.query;
    const take = limit ? Number(limit) : 50;

    let where = {};
    if (req.user.role !== 'admin') {
      const student = await prisma.student.findUnique({ where: { user_id: req.user.id } });
      where = {
        OR: [
          { target_student_id: student?.student_id },
          { target_program_id: {
              in: student ? await prisma.programParticipant.findMany({
                where: { student_id: student.student_id },
                select: { program_id: true },
              }).then(results => results.map(r => r.program_id)) : [],
            } },
          { target_department: student?.department || null },
          { target_semester: student?.semester || 0 },
          { target_department: null, target_semester: 0, target_program_id: null, target_student_id: null },
        ],
      };
    }

    const records = await prisma.notification.findMany({
      where,
      orderBy: { created_date: 'desc' },
      take,
    });
    res.json(records);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const data = notifSchema.parse(req.body);
    const notif = await prisma.notification.create({ data });
    res.status(201).json(notif);
  } catch (err) {
    next(err);
  }
});

router.put('/:id/read', async (req, res, next) => {
  try {
    const notif = await prisma.notification.findUnique({
      where: { id: req.params.id },
    });
    if (!notif) return res.status(404).json({ error: 'Notification not found' });

    const readList = notif.is_read_by ? notif.is_read_by.split(',') : [];
    if (!readList.includes(req.user.id)) {
      readList.push(req.user.id);
    }
    const updated = await prisma.notification.update({
      where: { id: req.params.id },
      data: { is_read_by: readList.join(',') },
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

export default router;