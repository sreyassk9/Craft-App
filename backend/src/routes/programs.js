import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../index.js';
import { requireAuth, requireAdmin, attachStudent } from '../middleware/auth.js';
import { csvToObjects } from '../utils/csv.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
router.use(requireAuth);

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
  max_participants: z.number().int().min(1),
  status: z.enum(['Upcoming', 'Registration Open', 'Ongoing', 'Completed', 'Cancelled']),
});

const participantSchema = z.object({
  student_id: z.string().min(1),
  role: z.string().min(1).optional(),
  participation_status: z.enum(['Registered', 'Confirmed', 'Attended', 'Absent', 'Winner', 'Runner Up']).default('Registered'),
  remarks: z.string().optional(),
});

const SORTABLE_FIELDS = ['created_date', 'updated_date', 'start_date', 'end_date', 'program_name'];

function parseSort(sort) {
  if (!sort) return { start_date: 'desc' };
  const direction = sort.startsWith('-') ? 'desc' : 'asc';
  const field = sort.replace(/^-/, '');
  if (!SORTABLE_FIELDS.includes(field)) return { start_date: 'desc' };
  return { [field]: direction };
}

router.get('/', async (req, res, next) => {
  try {
    const { search, department, status, program_type, page, limit, sort } = req.query;
    const where = {};

    if (search) {
      where.OR = [
        { program_name: { contains: String(search) } },
        { program_type: { contains: String(search) } },
        { department: { contains: String(search) } },
        { organizer: { contains: String(search) } },
        { venue: { contains: String(search) } },
      ];
    }
    if (department && department !== 'All') where.department = String(department);
    if (status && status !== 'All') where.status = String(status);
    if (program_type && program_type !== 'All') where.program_type = String(program_type);

    const take = limit ? Number(limit) : 20;
    const skip = page ? (Number(page) - 1) * take : 0;

    const [programs, count] = await Promise.all([
      prisma.program.findMany({
        where,
        orderBy: parseSort(String(sort)),
        take,
        skip,
        include: {
          _count: { select: { participants: true } },
        },
      }),
      prisma.program.count({ where }),
    ]);

    res.json({ data: programs, count });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const includeOptions = {};
    if (req.user.role === 'admin') {
      includeOptions.participants = {
        include: { student: true },
        orderBy: { created_date: 'desc' },
      };
    } else {
      const student = await prisma.student.findUnique({ where: { user_id: req.user.id } });
      const participantsOptions = {
        include: { student: true },
        orderBy: { created_date: 'desc' },
      };
      if (student) participantsOptions.where = { student_id: student.student_id };
      includeOptions.participants = participantsOptions;
    }

    const program = await prisma.program.findUnique({
      where: { id: req.params.id },
      include: includeOptions,
    });
    if (!program) return res.status(404).json({ error: 'Program not found' });
    res.json(program);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const data = programSchema.parse(req.body);
    const program = await prisma.program.create({
      data: {
        ...data,
        start_date: new Date(data.start_date),
        end_date: new Date(data.end_date),
        registration_deadline: new Date(data.registration_deadline),
      },
    });
    res.status(201).json(program);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const data = programSchema.partial().parse(req.body);
    const program = await prisma.program.update({
      where: { id: req.params.id },
      data: {
        ...data,
        ...(data.start_date ? { start_date: new Date(data.start_date) } : {}),
        ...(data.end_date ? { end_date: new Date(data.end_date) } : {}),
        ...(data.registration_deadline ? { registration_deadline: new Date(data.registration_deadline) } : {}),
      },
    });
    res.json(program);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    await prisma.program.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

router.post('/:id/participants', requireAdmin, async (req, res, next) => {
  try {
    const program = await prisma.program.findUnique({ where: { id: req.params.id } });
    if (!program) return res.status(404).json({ error: 'Program not found' });

    const data = participantSchema.parse(req.body);
    const student = await prisma.student.findUnique({ where: { student_id: data.student_id } });
    if (!student) return res.status(404).json({ error: 'Student not found' });

    const participant = await prisma.programParticipant.create({
      data: {
        program_id: program.id,
        student_id: student.student_id,
        role: data.role || 'Participant',
        participation_status: data.participation_status,
        remarks: data.remarks,
      },
    });
    res.status(201).json(participant);
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Student is already registered for this program' });
    }
    next(err);
  }
});

router.post('/:id/participants/import', requireAdmin, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const program = await prisma.program.findUnique({ where: { id: req.params.id } });
    if (!program) return res.status(404).json({ error: 'Program not found' });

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

router.put('/:id/participants/:participantId', requireAdmin, async (req, res, next) => {
  try {
    const data = participantSchema.partial().parse(req.body);
    const participant = await prisma.programParticipant.update({
      where: { id: req.params.participantId },
      data,
    });
    res.json(participant);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/participants/:participantId', requireAdmin, async (req, res, next) => {
  try {
    await prisma.programParticipant.delete({ where: { id: req.params.participantId } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;

