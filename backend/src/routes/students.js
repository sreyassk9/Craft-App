import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../index.js';
import { requireAuth, requireAdmin, attachStudent } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

const studentSchema = z.object({
  student_id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  department: z.enum(['MBA', 'MCA', 'BBA', 'BCA', 'B.Com', 'M.Com']),
  semester: z.number().int().min(1).max(8),
  batch: z.string().min(1),
  address: z.string().optional(),
  guardian_name: z.string().optional(),
  guardian_phone: z.string().optional(),
  photo_url: z.string().optional(),
  user_id: z.string().optional().transform(value => {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }),
  status: z.enum(['active', 'inactive', 'graduated', 'suspended']).default('active'),
});

const SORTABLE_FIELDS = ['created_date', 'updated_date', 'name', 'student_id', 'semester'];

function normalizeUserId(value) {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parseSort(sort) {
  if (!sort) return { created_date: 'desc' };
  const direction = sort.startsWith('-') ? 'desc' : 'asc';
  const field = sort.replace(/^-/, '');
  if (!SORTABLE_FIELDS.includes(field)) return { created_date: 'desc' };
  return { [field]: direction };
}

router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const { search, department, status, semester, sort, limit } = req.query;
    const where = {};
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { student_id: { contains: search } },
        { email: { contains: search } },
      ];
    }
    if (department && department !== 'All') where.department = department;
    if (status && status !== 'All') where.status = status;
    if (semester) where.semester = Number(semester);

    const students = await prisma.student.findMany({
      where,
      orderBy: parseSort(sort),
      take: limit ? Number(limit) : 200,
    });
    res.json(students);
  } catch (err) {
    next(err);
  }
});

// A student fetching their own linked profile (not the admin list route above)
router.get('/me', attachStudent, async (req, res, next) => {
  try {
    const student = await prisma.student.findUnique({
      where: { id: req.student.id },
      include: {
        programParticipants: {
          include: { program: true },
          orderBy: { created_date: 'desc' },
        },
      },
    });
    res.json(student);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const student = await prisma.student.findUnique({
      where: { id: req.params.id },
      include: {
        programParticipants: {
          include: { program: true },
          orderBy: { created_date: 'desc' },
        },
      },
    });
    if (!student) return res.status(404).json({ error: 'Student not found' });
    res.json(student);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const data = studentSchema.parse(req.body);
    const studentData = { ...data, user_id: normalizeUserId(data.user_id) };

    if (!studentData.user_id) {
      const linkedUser = await prisma.user.findUnique({ where: { email: data.email } });
      if (linkedUser) {
        studentData.user_id = linkedUser.id;
      }
    }

    if (studentData.user_id) {
      const existingUser = await prisma.user.findUnique({ where: { id: studentData.user_id } });
      if (!existingUser) {
        return res.status(400).json({ error: 'Invalid user_id provided' });
      }
    }

    const student = await prisma.student.create({ data: studentData });
    res.status(201).json(student);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const data = studentSchema.partial().parse(req.body);
    const updateData = { ...data };
    if ('user_id' in updateData) {
      updateData.user_id = normalizeUserId(updateData.user_id);
      if (updateData.user_id) {
        const existingUser = await prisma.user.findUnique({ where: { id: updateData.user_id } });
        if (!existingUser) {
          return res.status(400).json({ error: 'Invalid user_id provided' });
        }
      }
    }

    const student = await prisma.student.update({
      where: { id: req.params.id },
      data: updateData,
    });
    res.json(student);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    await prisma.student.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

router.post('/bulk', requireAdmin, async (req, res, next) => {
  try {
    const items = z.array(studentSchema).parse(req.body);

    const normalizedItems = items.map(item => ({
      ...item,
      user_id: normalizeUserId(item.user_id),
    }));

    const emailsToLink = normalizedItems.filter(item => !item.user_id).map(item => item.email);
    if (emailsToLink.length) {
      const existingUsers = await prisma.user.findMany({
        where: { email: { in: emailsToLink } },
      });
      const userMap = Object.fromEntries(existingUsers.map(user => [user.email, user.id]));
      normalizedItems.forEach(item => {
        if (!item.user_id && item.email && userMap[item.email]) {
          item.user_id = userMap[item.email];
        }
      });
    }

    const invalidUserIds = normalizedItems
      .filter(item => item.user_id)
      .map(item => item.user_id);

    if (invalidUserIds.length) {
      const existingUsers = await prisma.user.findMany({
        where: { id: { in: invalidUserIds } },
      });
      const validUserIdSet = new Set(existingUsers.map(user => user.id));
      const invalid = invalidUserIds.filter(id => !validUserIdSet.has(id));
      if (invalid.length) {
        return res.status(400).json({ error: 'One or more user_id values are invalid' });
      }
    }

    const result = await prisma.student.createMany({ data: normalizedItems });
    res.status(201).json({ created: result.count });
  } catch (err) {
    next(err);
  }
});

export default router;
