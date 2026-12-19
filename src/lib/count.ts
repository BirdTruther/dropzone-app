import { prisma } from './prisma';

export async function count(event: 'signup' | 'group' | 'invite' | 'archive' | 'donate') {
  const day = new Date().toISOString().slice(0, 10);
  try {
    await prisma.dailyCount.upsert({
      where: { day_event: { day, event } },
      update: { total: { increment: 1 } }, create: { day, event },
    });
  } catch { console.warn('[daily totals] could not record', event); }
}
