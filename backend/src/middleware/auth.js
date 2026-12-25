import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export function signToken(userId, role) {
  return jwt.sign({ id: userId, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

export function signResetToken(userId) {
  return jwt.sign({ id: userId, purpose: 'password_reset' }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

export function verifyResetToken(token) {
  const payload = jwt.verify(token, process.env.JWT_SECRET);
  if (payload.purpose !== 'password_reset') {
    throw new Error('Invalid token');
  }
  return payload;
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const token = header.slice(7);
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.id, role: payload.role };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

export async function attachStudent(req, res, next) {
  try {
    req.student = await prisma.student.findUnique({
      where: { user_id: req.user.id },
    });
    if (!req.student) {
      return res.status(404).json({ error: 'Student profile not found' });
    }
    next();
  } catch (err) {
    next(err);
  }
}