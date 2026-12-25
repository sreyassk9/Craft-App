import { prisma } from '../../../index.js';
import { searchKnowledgeChunks } from './embeddingService.js';

export async function buildRetrievalContext(user, query) {
  const documents = await searchKnowledgeChunks(query, 4);
  const contextLines = [];

  if (user.role === 'student') {
    const student = await prisma.student.findUnique({
      where: { user_id: user.id },
      include: {
        programParticipants: { include: { program: true }, take: 10 },
      },
    });

    if (student) {
      contextLines.push(`Student profile: ${student.name}, ${student.department} semester ${student.semester}, batch ${student.batch}.`);
      if (student.programParticipants.length) {
        contextLines.push(`Program participation: ${student.programParticipants.length} registered programs.`);
      }
    }
  } else {
    const [studentCount, programCount, notificationCount] = await Promise.all([
      prisma.student.count(),
      prisma.program.count(),
      prisma.notification.count(),
    ]);
    contextLines.push(`Admin view: ${studentCount} students, ${programCount} programs, ${notificationCount} notifications.`);
  }

  if (documents.length) {
    contextLines.push('Relevant knowledge documents:');
    contextLines.push(
      documents
        .map((item, index) => `${index + 1}. ${item.documentTitle}: ${item.text.slice(0, 240).replace(/\s+/g, ' ')}...`)
        .join('\n'),
    );
  }

  if (query) {
    contextLines.push(`User query: ${query}`);
  }

  return contextLines.join('\n');
}
