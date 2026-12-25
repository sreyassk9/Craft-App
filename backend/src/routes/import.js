import { Router } from 'express';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { csvToObjects } from '../utils/csv.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const router = Router();

const userSchema = z.object({
  email: z.string().email(),
  full_name: z.string().min(1),
  role: z.enum(['student', 'admin']).default('student'),
  password: z.string().min(6).optional(),
});

const programSchema = z.object({
  program_name: z.string().min(1),
  program_type: z.string().min(1),
  description: z.string().min(1),
  department: z.string().min(1),
  organizer: z.string().min(1),
  faculty_coordinator: z.string().min(1),
  venue: z.string().min(1),
  start_date: z.string().refine((value) => !Number.isNaN(Date.parse(value)), { message: 'Invalid date' }),
  end_date: z.string().refine((value) => !Number.isNaN(Date.parse(value)), { message: 'Invalid date' }),
  registration_deadline: z.string().refine((value) => !Number.isNaN(Date.parse(value)), { message: 'Invalid date' }),
  max_participants: z.string().transform((value) => Number(value)).refine((value) => !Number.isNaN(value) && value >= 1, { message: 'max_participants must be a positive number' }),
  status: z.enum(['Upcoming', 'Registration Open', 'Ongoing', 'Completed', 'Cancelled']),
});

const participantSchema = z.object({
  student_id: z.string().min(1),
  role: z.string().min(1).optional(),
  participation_status: z.enum(['Registered', 'Confirmed', 'Attended', 'Absent', 'Winner', 'Runner Up']).default('Registered'),
  remarks: z.string().optional(),
});

router.use(requireAuth);

router.post('/users', requireAdmin, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const rows = csvToObjects(req.file.buffer.toString('utf8'));
    if (!rows.length) {
      return res.status(400).json({ error: 'Uploaded file is empty or invalid' });
    }

    const requiredHeaders = ['email', 'full_name'];
    const missingHeaders = requiredHeaders.filter(header => !Object.keys(rows[0]).includes(header));
    if (missingHeaders.length) {
      return res.status(400).json({ error: `Missing required headers: ${missingHeaders.join(', ')}` });
    }

    const users = rows.map((row) => {
      const normalizedRole = row.role ? row.role.toLowerCase() : 'student';
      return {
        email: row.email,
        full_name: row.full_name,
        role: normalizedRole,
        password: row.password || 'changeme123',
      };
    });

    const created = [];
    for (const userData of users) {
      const parsed = userSchema.parse(userData);
      const existing = await prisma.user.findUnique({ where: { email: parsed.email } });
      if (existing) {
        continue;
      }
      const hashed = await bcrypt.hash(parsed.password, 10);
      const createdUser = await prisma.user.create({
        data: {
          email: parsed.email,
          full_name: parsed.full_name,
          role: parsed.role,
          password: hashed,
        },
        select: { id: true },
      });
      created.push(createdUser);
    }

    res.status(201).json({ created: created.length });
  } catch (err) {
    next(err);
  }
});

router.post('/programs', requireAdmin, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const rows = csvToObjects(req.file.buffer.toString('utf8'));
    if (!rows.length) {
      return res.status(400).json({ error: 'Uploaded file is empty or invalid' });
    }

    const requiredHeaders = ['program_name', 'program_type', 'description', 'department', 'organizer', 'faculty_coordinator', 'venue', 'start_date', 'end_date', 'registration_deadline', 'max_participants', 'status'];
    const missingHeaders = requiredHeaders.filter(header => !Object.keys(rows[0]).includes(header));
    if (missingHeaders.length) {
      return res.status(400).json({ error: `Missing required headers: ${missingHeaders.join(', ')}` });
    }

    const programs = rows.map((row) => ({
      ...row,
      max_participants: row.max_participants,
    }));

    const validatedPrograms = programs.map((program) => programSchema.parse(program));
    const created = await prisma.program.createMany({
      data: validatedPrograms.map((program) => ({
        ...program,
        start_date: new Date(program.start_date),
        end_date: new Date(program.end_date),
        registration_deadline: new Date(program.registration_deadline),
        max_participants: Number(program.max_participants),
      })),
    });

    res.status(201).json({ created: created.count });
  } catch (err) {
    next(err);
  }
});

router.post('/programs/:id/participants/import', requireAdmin, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const programId = req.params.id;
    const program = await prisma.program.findUnique({ where: { id: programId } });
    if (!program) {
      return res.status(404).json({ error: 'Program not found' });
    }

    const rows = csvToObjects(req.file.buffer.toString('utf8'));
    if (!rows.length) {
      return res.status(400).json({ error: 'Uploaded file is empty or invalid' });
    }

    const requiredHeaders = ['student_id'];
    const missingHeaders = requiredHeaders.filter(header => !Object.keys(rows[0]).includes(header));
    if (missingHeaders.length) {
      return res.status(400).json({ error: `Missing required headers: ${missingHeaders.join(', ')}` });
    }

    const participantData = [];
    for (const row of rows) {
      const parsed = participantSchema.parse({
        student_id: row.student_id,
        role: row.role || undefined,
        participation_status: row.participation_status || undefined,
        remarks: row.remarks || undefined,
      });

      const student = await prisma.student.findUnique({ where: { student_id: parsed.student_id } });
      if (!student) {
        return res.status(404).json({ error: `Student with ID ${parsed.student_id} not found` });
      }

      participantData.push({
        program_id: program.id,
        student_id: student.student_id,
        role: parsed.role || 'Participant',
        participation_status: parsed.participation_status,
        remarks: parsed.remarks,
      });
    }

    const created = await prisma.programParticipant.createMany({
      data: participantData,
    });

    res.status(201).json({ created: created.count });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Some students are already registered for this program' });
    }
    next(err);
  }
});

export default router;
