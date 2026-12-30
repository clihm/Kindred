const { PrismaClient } = require('@prisma/client');
const db = new PrismaClient();

async function main() {
  for (const [name, durationMinutes] of [['General consultation', 30], ['Follow-up', 15], ['Dental check', 45]]) {
    await db.service.upsert({ where: { name }, update: {}, create: { name, durationMinutes } });
  }
  for (const [fullName, email, specialty] of [
    ['Dr. Ada Demo', 'ada@clinic.test', 'General practice'],
    ['Dr. Tunde Demo', 'tunde@clinic.test', 'Dentistry'],
  ]) {
    const user = await db.user.upsert({ where: { email }, update: {}, create: { fullName, email, role: 'doctor' } });
    const doctor = await db.doctor.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id, specialty } });
    await db.availability.createMany({
      data: [1, 2, 3, 4, 5].map((dayOfWeek) => ({ doctorId: doctor.id, dayOfWeek, startTime: '09:00', endTime: '16:00' })),
      skipDuplicates: true,
    });
  }
}
main().finally(() => db.$disconnect());
