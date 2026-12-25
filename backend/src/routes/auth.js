import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../index.js';
import { signToken, signResetToken, verifyResetToken, requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many login attempts, please try again later' },
});

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  full_name: z.string().min(1),
});

const adminRegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  full_name: z.string().min(1),
  role: z.enum(['student', 'admin']).default('admin'),
  student_id: z.string().optional(),
  department: z.enum(['MBA', 'MCA', 'BBA', 'BCA', 'B.Com', 'M.Com']).optional(),
  semester: z.number().int().min(1).max(8).optional(),
  batch: z.string().min(1).optional(),
  status: z.enum(['active', 'inactive', 'graduated', 'suspended']).optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  guardian_name: z.string().optional(),
  guardian_phone: z.string().optional(),
  photo_url: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const hashed = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        email: data.email,
        password: hashed,
        full_name: data.full_name,
        role: 'student',
      },
      select: { id: true, email: true, full_name: true, role: true },
    });

    const token = signToken(user.id, user.role);
    res.status(201).json({ user, token });
  } catch (err) {
    next(err);
  }
});

async function generateUniqueStudentId() {
  let candidate;
  do {
    candidate = `SIM${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  } while (await prisma.student.findUnique({ where: { student_id: candidate } }));
  return candidate;
}

router.post('/register-admin', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const data = adminRegisterSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const hashed = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        email: data.email,
        password: hashed,
        full_name: data.full_name,
        role: data.role,
      },
      select: { id: true, email: true, full_name: true, role: true, created_date: true },
    });

    if (data.role === 'student') {
      const studentData = {
        student_id: data.student_id || await generateUniqueStudentId(),
        name: data.full_name,
        email: data.email,
        department: data.department || 'MBA',
        semester: data.semester ?? 1,
        batch: data.batch || `${new Date().getFullYear()}-${new Date().getFullYear() + 2}`,
        user_id: user.id,
        status: data.status || 'active',
        phone: data.phone || null,
        address: data.address || null,
        guardian_name: data.guardian_name || null,
        guardian_phone: data.guardian_phone || null,
        photo_url: data.photo_url || null,
      };
      await prisma.student.create({ data: studentData });
    }

    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
});

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken(user.id, user.role);
    res.json({
      user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role },
      token,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, email: true, full_name: true, role: true },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    next(err);
  }
});

// Password reset — this local/dev backend has no email service configured,
// so the reset link is logged to the server console instead of being emailed.
// In production, wire this up to a real mail provider and never log the token.
router.post('/forgot-password', loginLimiter, async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      const resetToken = signResetToken(user.id);
      const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
      console.log(`\n[password reset] ${email} -> ${clientUrl}/reset-password?token=${resetToken}\n`);
    }

    // Always respond the same way whether or not the email exists,
    // so the endpoint can't be used to enumerate registered accounts.
    res.json({ message: 'If an account exists with that email, a reset link has been sent.' });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const { token, newPassword } = z.object({
      token: z.string().min(1),
      newPassword: z.string().min(6),
    }).parse(req.body);

    let payload;
    try {
      payload = verifyResetToken(token);
    } catch {
      return res.status(400).json({ error: 'Invalid or expired reset link' });
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: payload.id },
      data: { password: hashed },
    });

    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;