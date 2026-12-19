import { isAdmin } from '@/lib/admin';
import { prisma } from '@/lib/prisma';

export async function GET() {
  if (!await isAdmin()) return new Response(null, { status: 403 });
  const today = Date.now();
  const days = Array.from({ length: 30 }, (_, i) => new Date(today - i * 86400000).toISOString().slice(0, 10));
  const rows = await prisma.dailyCount.findMany({ where: { day: { in: days } } });
  return Response.json(days.map(day => ({
    day, ...Object.fromEntries(rows.filter(r => r.day === day).map(r => [r.event, r.total])),
  })), { headers: { 'Cache-Control': 'private, no-store' } });
}
