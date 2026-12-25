import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create admin user
  const adminPass = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@saintgits.org' },
    update: {},
    create: {
      email: 'admin@saintgits.org',
      password: adminPass,
      full_name: 'Admin User',
      role: 'admin',
    },
  });
  console.log('Admin user:', admin.email);

  // Create student user
  const studentPass = await bcrypt.hash('student123', 10);
  const studentUser = await prisma.user.upsert({
    where: { email: 'arjun.menon@saintgits.org' },
    update: {},
    create: {
      email: 'arjun.menon@saintgits.org',
      password: studentPass,
      full_name: 'Arjun Menon',
      role: 'student',
    },
  });
  console.log('Student user:', studentUser.email);

  // Create students
  const students = [
    { student_id: 'SIM2024001', name: 'Arjun Menon', email: 'arjun.menon@saintgits.org', phone: '+91 9876543210', department: 'MBA', semester: 2, batch: '2024-2026', address: 'Kottayam, Kerala', guardian_name: 'Rajesh Menon', guardian_phone: '+91 9876543200', user_id: studentUser.id, status: 'active' },
    { student_id: 'SIM2024002', name: 'Priya Nair', email: 'priya.nair@saintgits.org', phone: '+91 9876543211', department: 'MBA', semester: 2, batch: '2024-2026', address: 'Ernakulam, Kerala', guardian_name: 'Suresh Nair', guardian_phone: '+91 9876543201', status: 'active' },
    { student_id: 'SIM2024003', name: 'Rahul Thomas', email: 'rahul.thomas@saintgits.org', phone: '+91 9876543212', department: 'MCA', semester: 4, batch: '2023-2025', address: 'Thiruvananthapuram, Kerala', guardian_name: 'George Thomas', guardian_phone: '+91 9876543202', status: 'active' },
    { student_id: 'SIM2024004', name: 'Anjali Krishnan', email: 'anjali.k@saintgits.org', phone: '+91 9876543213', department: 'MCA', semester: 2, batch: '2024-2026', address: 'Thrissur, Kerala', guardian_name: 'Krishnan V', guardian_phone: '+91 9876543203', status: 'active' },
    { student_id: 'SIM2024005', name: 'Vishnu Sharma', email: 'vishnu.s@saintgits.org', phone: '+91 9876543214', department: 'BBA', semester: 3, batch: '2023-2026', address: 'Palakkad, Kerala', guardian_name: 'Mohan Sharma', guardian_phone: '+91 9876543204', status: 'active' },
    { student_id: 'SIM2024006', name: 'Deepa Varma', email: 'deepa.v@saintgits.org', phone: '+91 9876543215', department: 'BCA', semester: 5, batch: '2022-2025', address: 'Kollam, Kerala', guardian_name: 'Ravi Varma', guardian_phone: '+91 9876543205', status: 'active' },
  ];

  for (const s of students) {
    await prisma.student.upsert({
      where: { student_id: s.student_id },
      update: {},
      create: s,
    });
  }
  console.log(`Created ${students.length} students`);

  // Create notifications
  const notifications = [
    { title: 'Mid-Semester Exams Schedule Released', message: 'The mid-semester examination schedule for July 2026 has been published.', type: 'academic', priority: 'high' },
    { title: 'Independence Day Celebration', message: 'Saintgits Institute of Management will be celebrating Independence Day on August 15, 2026.', type: 'event', priority: 'medium' },
    { title: 'Library Hours Extended', message: 'The library will be open till 9 PM from July 10 to July 30 to support exam preparation.', type: 'general', priority: 'low' },
    { title: 'Placement Drive - Infosys', message: 'Infosys will be conducting a campus placement drive on July 25, 2026.', type: 'academic', priority: 'high' },
  ];
  await prisma.notification.createMany({ data: notifications });
  console.log(`Created ${notifications.length} notifications`);

  console.log('\n✅ Seed complete!');
  console.log('Admin login:    admin@saintgits.org / admin123');
  console.log('Student login:  arjun.menon@saintgits.org / student123');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());