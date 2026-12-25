import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const userSchema = z.object({
  email: z.string().email(),
  full_name: z.string().min(1),
  role: z.enum(['student', 'admin']),
  password: z.string().min(6).optional().default('changeme123'),
});

const userUpdateSchema = z.object({
  email: z.string().email().optional(),
  full_name: z.string().min(1).optional(),
  role: z.enum(['student', 'admin']).optional(),
  password: z.string().min(6).optional(),
});

router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { created_date: 'desc' },
      select: {
        id: true,
        email: true,
        full_name: true,
        role: true,
        created_date: true,
      },
    });
    res.json(users);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const data = userSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        email: data.email,
        full_name: data.full_name,
        role: data.role,
        password: hashedPassword,
      },
      select: {
        id: true,
        email: true,
        full_name: true,
        role: true,
        created_date: true,
      },
    });

    res.status(201).json(user);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const data = userUpdateSchema.parse(req.body);
    const updateData = { ...data };
    if (updateData.password) {
      updateData.password = await bcrypt.hash(updateData.password, 10);
    }
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: updateData,
      select: {
        id: true,
        email: true,
        full_name: true,
        role: true,
        created_date: true,
      },
    });
    res.json(user);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    await prisma.user.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
