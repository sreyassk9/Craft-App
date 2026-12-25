import { prisma } from '../../../index.js';
import { searchKnowledgeChunks } from './embeddingService.js';

export const TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'get_student_profile',
      description: 'Retrieve the currently authenticated student profile or a specific student record for administrators.',
      parameters: {
        type: 'object',
        properties: {
          student_id: { type: 'string', description: 'Student ID to look up. Students may omit this to get their own profile.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_students',
      description: 'Search student records by student name, ID, email, or department.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query text.' },
          limit: { type: 'integer', description: 'Maximum number of students to return.', default: 5 },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_programs',
      description: 'List programs and activities available in the system.',
      parameters: {
        type: 'object',
        properties: {
          active_only: { type: 'boolean', description: 'True to list only currently active or upcoming programs.' },
          limit: { type: 'integer', description: 'Maximum number of programs to return.', default: 10 },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_program_details',
      description: 'Get details for a single program by its ID.',
      parameters: {
        type: 'object',
        properties: {
          program_id: { type: 'string', description: 'Program identifier.' },
        },
        required: ['program_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_notifications',
      description: 'Retrieve notifications relevant to the current student or administrator.',
      parameters: {
        type: 'object',
        properties: {
          student_id: { type: 'string', description: 'Student ID to retrieve notifications for.' },
          limit: { type: 'integer', description: 'Maximum number of notifications to return.', default: 10 },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_attendance_summary',
      description: 'Generate a detailed attendance summary for a student.',
      parameters: {
        type: 'object',
        properties: {
          student_id: { type: 'string', description: 'Student ID to summarize attendance for.' },
        },
        required: ['student_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_marks_summary',
      description: 'Generate a marks and grade summary for a student.',
      parameters: {
        type: 'object',
        properties: {
          student_id: { type: 'string', description: 'Student ID to summarize grades for.' },
        },
        required: ['student_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_documents',
      description: 'Search uploaded knowledge documents for relevant information.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query text.' },
          top_k: { type: 'integer', description: 'Maximum number of documents to return.', default: 5 },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_system_statistics',
      description: 'Get system usage statistics and counts for administrators.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_program',
      description: 'Create a new program in the system.',
      parameters: {
        type: 'object',
        properties: {
          program_name: { type: 'string', description: 'Program name.' },
          program_type: { type: 'string', description: 'Program type.' },
          description: { type: 'string', description: 'Program description.' },
          department: { type: 'string', description: 'Program department.' },
          organizer: { type: 'string', description: 'Program organizer.' },
          faculty_coordinator: { type: 'string', description: 'Faculty coordinator.' },
          venue: { type: 'string', description: 'Program venue.' },
          start_date: { type: 'string', description: 'Start date in ISO format.' },
          end_date: { type: 'string', description: 'End date in ISO format.' },
          registration_deadline: { type: 'string', description: 'Registration deadline in ISO format.' },
          max_participants: { type: 'integer', description: 'Maximum number of participants.' },
          status: { type: 'string', description: 'Program status.' },
        },
        required: ['program_name', 'program_type', 'description', 'department', 'organizer', 'faculty_coordinator', 'venue', 'start_date', 'end_date', 'registration_deadline', 'max_participants', 'status'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_program',
      description: 'Update an existing program in the system.',
      parameters: {
        type: 'object',
        properties: {
          program_id: { type: 'string', description: 'Program identifier.' },
          program_name: { type: 'string', description: 'Program name.' },
          program_type: { type: 'string', description: 'Program type.' },
          description: { type: 'string', description: 'Program description.' },
          department: { type: 'string', description: 'Program department.' },
          organizer: { type: 'string', description: 'Program organizer.' },
          faculty_coordinator: { type: 'string', description: 'Faculty coordinator.' },
          venue: { type: 'string', description: 'Program venue.' },
          start_date: { type: 'string', description: 'Start date in ISO format.' },
          end_date: { type: 'string', description: 'End date in ISO format.' },
          registration_deadline: { type: 'string', description: 'Registration deadline in ISO format.' },
          max_participants: { type: 'integer', description: 'Maximum number of participants.' },
          status: { type: 'string', description: 'Program status.' },
        },
        required: ['program_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_program',
      description: 'Delete an existing program from the system.',
      parameters: {
        type: 'object',
        properties: {
          program_id: { type: 'string', description: 'Program identifier.' },
        },
        required: ['program_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_participant',
      description: 'Add a student to a program as a participant.',
      parameters: {
        type: 'object',
        properties: {
          program_id: { type: 'string', description: 'Program identifier.' },
          student_id: { type: 'string', description: 'Student identifier.' },
          role: { type: 'string', description: 'Participant role.' },
          participation_status: { type: 'string', description: 'Participant status.' },
          remarks: { type: 'string', description: 'Additional notes or remarks.' },
        },
        required: ['program_id', 'student_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'remove_participant',
      description: 'Remove a student participant from a program.',
      parameters: {
        type: 'object',
        properties: {
          participant_id: { type: 'string', description: 'Participant record identifier.' },
          program_id: { type: 'string', description: 'Program identifier.' },
          student_id: { type: 'string', description: 'Student identifier.' },
        },
        required: ['participant_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_announcement',
      description: 'Create a new notification or announcement.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Announcement title.' },
          message: { type: 'string', description: 'Announcement message.' },
          type: { type: 'string', description: 'Announcement type.' },
          target_department: { type: 'string', description: 'Target department.' },
          target_semester: { type: 'integer', description: 'Target semester.' },
          target_program_id: { type: 'string', description: 'Target program id.' },
          target_student_id: { type: 'string', description: 'Target student id.' },
          priority: { type: 'string', description: 'Priority level.' },
        },
        required: ['title', 'message'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_notifications',
      description: 'Search notices and announcements by keyword.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query text.' },
          limit: { type: 'integer', description: 'Maximum number of notifications to return.', default: 10 },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_database',
      description: 'Search across students, programs, and notifications for relevant records.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query text.' },
          top_k: { type: 'integer', description: 'Maximum number of search results to return.', default: 10 },
        },
        required: ['query'],
      },
    },
  },
];

const parseArguments = (args) => {
  if (!args) return {};
  if (typeof args === 'string') {
    try {
      return JSON.parse(args);
    } catch {
      return {};
    }
  }
  return typeof args === 'object' ? args : {};
};

const studentProfileFields = (student) => {
  if (!student) return 'No student profile found.';
  return `Student profile:\n- Name: ${student.name}\n- Student ID: ${student.student_id}\n- Email: ${student.email}\n- Department: ${student.department}\n- Semester: ${student.semester}\n- Batch: ${student.batch}\n- Phone: ${student.phone || 'N/A'}\n- Status: ${student.status}`;
};

const attendanceSummaryText = (records) => {
  if (!records.length) return 'No attendance records found.';
  const present = records.filter((record) => record.status === 'present' || record.status === 'late').length;
  const absent = records.filter((record) => record.status === 'absent').length;
  const excused = records.filter((record) => record.status === 'excused').length;
  const rate = Math.round(((present + records.filter((record) => record.status === 'late').length) / records.length) * 100);
  const details = records.slice(0, 5).map((record) => `  - ${record.date.toISOString().slice(0, 10)} ${record.subject}: ${record.status}`).join('\n');
  return `Attendance summary for ${records[0]?.student_id || 'student'}:\n- Records: ${records.length}\n- Present/Late: ${present}\n- Absent: ${absent}\n- Excused: ${excused}\n- Attendance rate: ${rate}%\nRecent records:\n${details}`;
};

const marksSummaryText = (records) => {
  if (!records.length) return 'No marks records found.';
  const bySubject = records.reduce((acc, mark) => {
    const entry = acc[mark.subject] || { total: 0, obtained: 0, count: 0 };
    entry.total += mark.max_marks;
    entry.obtained += mark.obtained_marks;
    entry.count += 1;
    acc[mark.subject] = entry;
    return acc;
  }, {});
  const lines = Object.entries(bySubject).map(([subject, summary]) => {
    const percent = summary.total ? Math.round((summary.obtained / summary.total) * 100) : 0;
    return `- ${subject}: ${summary.obtained}/${summary.total} (${percent}%)`;
  });
  return `Marks summary for ${records[0]?.student_id || 'student'}:\n${lines.join('\n')}`;
};

export function getToolDefinitions(user) {
  return TOOL_DEFINITIONS;
}

export async function executeTool(name, rawArgs, user) {
  const args = parseArguments(rawArgs);
  const student = await prisma.student.findUnique({ where: { user_id: user.id } });

  switch (name) {
    case 'get_student_profile': {
      const studentId = user.role === 'admin' ? args.student_id : student?.student_id;
      if (!studentId) return 'No student ID available.';
      const studentRecord = await prisma.student.findUnique({ where: { student_id: studentId } });
      return studentProfileFields(studentRecord);
    }
    case 'get_attendance_summary': {
      return 'Attendance data is not available in this deployment.';
    }
    case 'get_marks_summary': {
      return 'Grade data is not available in this deployment.';
    }
    case 'search_students': {
      const query = String(args.query || '').trim();
      const limit = Number(args.limit || 5);
      if (!query) return 'Query is required.';
      if (user.role !== 'admin') {
        return 'Only administrators may search all students.';
      }
      const students = await prisma.student.findMany({
        where: {
          OR: [
            { name: { contains: query } },
            { student_id: { contains: query } },
            { email: { contains: query } },
            { department: { contains: query } },
          ],
        },
        take: limit,
      });
      if (!students.length) return 'No matching students found.';
      return students.map((studentRecord) => `- ${studentRecord.name} (${studentRecord.student_id}) — ${studentRecord.department}, Sem ${studentRecord.semester}`).join('\n');
    }
    case 'list_programs': {
      const activeOnly = args.active_only === true;
      const limit = Number(args.limit || 10);
      const filter = activeOnly ? { status: { contains: 'active' } } : {};
      const programs = await prisma.program.findMany({ where: filter, take: limit, orderBy: { start_date: 'asc' } });
      if (!programs.length) return 'No programs found.';
      return programs.map((program) => `- ${program.program_name} (${program.program_type}) — ${program.department} from ${program.start_date.toISOString().slice(0, 10)} to ${program.end_date.toISOString().slice(0, 10)}`).join('\n');
    }
    case 'get_program_details': {
      const programId = String(args.program_id || '').trim();
      if (!programId) return 'Program ID is required.';
      const program = await prisma.program.findUnique({ where: { id: programId } });
      if (!program) return 'Program not found.';
      return `Program details:\n- Name: ${program.program_name}\n- Type: ${program.program_type}\n- Department: ${program.department}\n- Coordinator: ${program.faculty_coordinator}\n- Organizer: ${program.organizer}\n- Venue: ${program.venue}\n- Dates: ${program.start_date.toISOString().slice(0, 10)} to ${program.end_date.toISOString().slice(0, 10)}\n- Registration deadline: ${program.registration_deadline.toISOString().slice(0, 10)}\n- Capacity: ${program.max_participants}\n- Status: ${program.status}\n- Description: ${program.description}`;
    }
    case 'get_notifications': {
      const studentId = user.role === 'admin' ? args.student_id : student?.student_id;
      if (!studentId) return 'No student ID available.';
      const notifications = await prisma.notification.findMany({
        where: {
          OR: [
            { target_student_id: studentId },
            { target_department: student?.department || '' },
            { target_program_id: null },
          ],
        },
        orderBy: { created_date: 'desc' },
        take: Number(args.limit || 10),
      });
      if (!notifications.length) return 'No notifications were found.';
      return notifications.map((notification) => `- ${notification.title} (${notification.type}) — ${notification.message}`).join('\n');
    }
    case 'search_documents': {
      const query = String(args.query || '').trim();
      const topK = Number(args.top_k || 5);
      if (!query) return 'Query is required.';
      const results = await searchKnowledgeChunks(query, topK);
      if (!results.length) return 'No knowledge documents matched your search.';
      return results.map((chunk) => `- ${chunk.documentTitle}: ${chunk.text.slice(0, 240)}...`).join('\n');
    }
    case 'create_program': {
      if (user.role !== 'admin') return 'Only administrators may create programs.';
      const program = await prisma.program.create({
        data: {
          program_name: String(args.program_name || '').trim(),
          program_type: String(args.program_type || '').trim(),
          description: String(args.description || '').trim(),
          department: String(args.department || '').trim(),
          organizer: String(args.organizer || '').trim(),
          faculty_coordinator: String(args.faculty_coordinator || '').trim(),
          venue: String(args.venue || '').trim(),
          start_date: new Date(String(args.start_date)),
          end_date: new Date(String(args.end_date)),
          registration_deadline: new Date(String(args.registration_deadline)),
          max_participants: Number(args.max_participants || 0),
          status: String(args.status || 'Upcoming').trim(),
        },
      });
      return `Created program: ${program.program_name} (${program.id})`;
    }
    case 'update_program': {
      if (user.role !== 'admin') return 'Only administrators may update programs.';
      const programId = String(args.program_id || '').trim();
      if (!programId) return 'Program ID is required.';
      const updates = {};
      const possibleFields = ['program_name', 'program_type', 'description', 'department', 'organizer', 'faculty_coordinator', 'venue', 'start_date', 'end_date', 'registration_deadline', 'max_participants', 'status'];
      for (const field of possibleFields) {
        if (args[field] !== undefined && args[field] !== null) {
          updates[field] = field.endsWith('_date') ? new Date(String(args[field])) : args[field];
        }
      }
      const program = await prisma.program.update({ where: { id: programId }, data: updates });
      return `Updated program: ${program.program_name} (${program.id})`;
    }
    case 'delete_program': {
      if (user.role !== 'admin') return 'Only administrators may delete programs.';
      const programId = String(args.program_id || '').trim();
      if (!programId) return 'Program ID is required.';
      await prisma.program.delete({ where: { id: programId } });
      return `Program deleted: ${programId}`;
    }
    case 'add_participant': {
      if (user.role !== 'admin') return 'Only administrators may add participants.';
      const programId = String(args.program_id || '').trim();
      const studentId = String(args.student_id || '').trim();
      if (!programId || !studentId) return 'Program ID and student ID are required.';
      const studentRecord = await prisma.student.findUnique({ where: { student_id: studentId } });
      if (!studentRecord) return `Student not found: ${studentId}`;
      const participant = await prisma.programParticipant.create({
        data: {
          program_id: programId,
          student_id: studentRecord.student_id,
          role: String(args.role || 'Participant'),
          participation_status: String(args.participation_status || 'Registered'),
          remarks: args.remarks ? String(args.remarks) : undefined,
        },
      });
      return `Added participant ${studentRecord.student_id} to program ${programId}.`;
    }
    case 'remove_participant': {
      if (user.role !== 'admin') return 'Only administrators may remove participants.';
      const participantId = String(args.participant_id || '').trim();
      if (!participantId) return 'Participant ID is required.';
      await prisma.programParticipant.delete({ where: { id: participantId } });
      return `Removed participant record ${participantId}.`;
    }
    case 'create_announcement': {
      if (user.role !== 'admin') return 'Only administrators may create announcements.';
      const notification = await prisma.notification.create({
        data: {
          title: String(args.title || '').trim(),
          message: String(args.message || '').trim(),
          type: String(args.type || 'general'),
          target_department: args.target_department ? String(args.target_department) : null,
          target_semester: args.target_semester !== undefined ? Number(args.target_semester) : 0,
          target_program_id: args.target_program_id ? String(args.target_program_id) : null,
          target_student_id: args.target_student_id ? String(args.target_student_id) : null,
          priority: String(args.priority || 'medium'),
        },
      });
      return `Created announcement: ${notification.title}`;
    }
    case 'search_notifications': {
      const query = String(args.query || '').trim();
      const limit = Number(args.limit || 10);
      if (!query) return 'Query is required.';
      const where = { OR: [
        { title: { contains: query } },
        { message: { contains: query } },
      ] };
      if (user.role !== 'admin') {
        const studentId = student?.student_id;
        where.OR.push({ target_student_id: studentId });
        where.OR.push({ target_department: student?.department || '' });
        where.OR.push({ target_program_id: null });
      }
      const notifications = await prisma.notification.findMany({ where, orderBy: { created_date: 'desc' }, take: limit });
      if (!notifications.length) return 'No notifications found.';
      return notifications.map((notification) => `- ${notification.title} (${notification.type}) — ${notification.message}`).join('\n');
    }
    case 'search_database': {
      const query = String(args.query || '').trim();
      const topK = Number(args.top_k || 10);
      if (!query) return 'Query is required.';
      const [students, programs, notifications] = await Promise.all([
        prisma.student.findMany({
          where: {
            OR: [
              { name: { contains: query } },
              { student_id: { contains: query } },
              { email: { contains: query } },
              { department: { contains: query } },
            ],
          },
          take: topK,
        }),
        prisma.program.findMany({
          where: {
            OR: [
              { program_name: { contains: query } },
              { program_type: { contains: query } },
              { description: { contains: query } },
              { department: { contains: query } },
            ],
          },
          take: topK,
        }),
        prisma.notification.findMany({
          where: {
            OR: [
              { title: { contains: query } },
              { message: { contains: query } },
            ],
          },
          take: topK,
        }),
      ]);
      const results = [];
      if (students.length) {
        results.push(`Students:\n${students.map((studentRecord) => `- ${studentRecord.name} (${studentRecord.student_id})`).join('\n')}`);
      }
      if (programs.length) {
        results.push(`Programs:\n${programs.map((program) => `- ${program.program_name} (${program.program_type})`).join('\n')}`);
      }
      if (notifications.length) {
        results.push(`Notifications:\n${notifications.map((notification) => `- ${notification.title}`).join('\n')}`);
      }
      return results.length ? results.join('\n\n') : 'No matching records found.';
    }
    case 'get_system_statistics': {
      if (user.role !== 'admin') return 'Only administrators may request system statistics.';
      const [studentCount, programCount, notificationCount] = await Promise.all([
        prisma.student.count(),
        prisma.program.count(),
        prisma.notification.count(),
      ]);
      return `System summary:\n- Students: ${studentCount}\n- Programs: ${programCount}\n- Notifications: ${notificationCount}`;
    }
    default:
      return `Unknown tool: ${name}`;
  }
}

