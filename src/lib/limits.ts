import { createHmac } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from './prisma';

export function clientKey(req: NextRequest) {
  // Only trust an explicitly configured, proxy-overwritten header.
  const header = process.env.CLIENT_IP_HEADER;
  return (header && req.headers.get(header)?.split(',')[0].trim()) || req.ip || 'shared';
}

export async function allowed(action: string, subject: string, limit: number, minutes = 1) {
  const span = minutes * 60000;
  const end = (Math.floor(Date.now() / span) + 1) * span;
  const key = createHmac('sha256', process.env.NEXTAUTH_SECRET!)
    .update(JSON.stringify([action, subject, end])).digest('hex');
  const row = await prisma.rateBucket.upsert({
    where: { key }, create: { key, hits: 1, expires: new Date(end) },
    update: { hits: { increment: 1 } },
  });
  if (Math.random() < .04) await prisma.rateBucket.deleteMany({ where: { expires: { lt: new Date() } } });
  return row.hits <= limit;
}

export function slowDown(message = 'Too many requests. Please wait a minute and try again.') {
  return NextResponse.json({ error: message, status: 'error' }, { status: 429 });
}
