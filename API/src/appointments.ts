import { BadRequestException, Body, ConflictException, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from './auth';
import { db } from './db';

// Nigeria time (UTC+1, no daylight saving)
const at = (date: string, time: string) => new Date(`${date}T${time}:00+01:00`);

async function freeSlots(doctorId: number, serviceId: number, date: string) {
  if (!doctorId || !serviceId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const service = await db.service.findUnique({ where: { id: serviceId } });
  if (!service) return [];
  const hours = await db.availability.findMany({ where: { doctorId, dayOfWeek: new Date(`${date}T12:00:00Z`).getUTCDay() } });
  const taken = await db.appointment.findMany({
    where: { doctorId, status: { not: 'cancelled' }, startsAt: { lt: at(date, '23:59') }, endsAt: { gt: at(date, '00:00') } },
  });
  const length = service.durationMinutes * 60000;
  const slots: { startsAt: Date; endsAt: Date }[] = [];
  for (const h of hours) {
    for (let t = at(date, h.startTime).getTime(); t + length <= at(date, h.endTime).getTime(); t += length) {
      const clash = taken.some((a) => t < a.endsAt.getTime() && t + length > a.startsAt.getTime());
      if (t > Date.now() && !clash) slots.push({ startsAt: new Date(t), endsAt: new Date(t + length) });
    }
  }
  return slots;
}

@Controller()
@UseGuards(AuthGuard)
export class AppointmentsController {
  @Get('doctors')
  doctors() {
    return db.doctor.findMany({ where: { isActive: true }, select: { id: true, specialty: true, user: { select: { fullName: true } } } });
  }

  @Get('services')
  services() {
    return db.service.findMany({ where: { isActive: true } });
  }

  @Get('slots')
  async slots(@Query() q: any) {
    return (await freeSlots(Number(q.doctorId), Number(q.serviceId), String(q.date))).map((s) => s.startsAt);
  }

  @Get('appointments')
  mine(@Req() req: any) {
    return db.appointment.findMany({
      where: { patientId: req.userId },
      orderBy: { startsAt: 'asc' },
      include: { service: true, doctor: { select: { user: { select: { fullName: true } } } } },
    });
  }

  @Post('appointments')
  async book(@Req() req: any, @Body() body: any) {
    const doctorId = Number(body.doctorId);
    const serviceId = Number(body.serviceId);
    const start = new Date(body.startsAt);
    if (isNaN(start.getTime())) throw new BadRequestException('Choose a time.');
    const date = new Date(start.getTime() + 3600000).toISOString().slice(0, 10);
    const slot = (await freeSlots(doctorId, serviceId, date)).find((s) => s.startsAt.getTime() === start.getTime());
    if (!slot) throw new ConflictException('That time is no longer free. Choose another.');
    try {
      return await db.appointment.create({ data: { patientId: req.userId, doctorId, serviceId, ...slot } });
    } catch (e: any) {
      if (/no_overlap|23P01/.test(e.message)) throw new ConflictException('Someone just took that time. Choose another.');
      throw e;
    }
  }

  @Patch('appointments/:id/cancel')
  async cancel(@Req() req: any, @Param('id') id: string) {
    await db.appointment.updateMany({ where: { id: Number(id), patientId: req.userId, status: 'booked' }, data: { status: 'cancelled' } });
    return { ok: true };
  }
}
