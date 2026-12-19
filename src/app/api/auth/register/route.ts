import { count } from '@/lib/count';
import { allowed, slowDown, clientKey } from '@/lib/limits';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';

export async function POST(req: NextRequest) {
  if (!await allowed('signup', clientKey(req), 10, 15)) return slowDown('Too many signups. Try again in 15 minutes.');
  const { name, email, password } = await req.json().catch(() => null) ?? {};
  if (typeof name !== 'string' || !name.trim() || name.length > 80 || typeof email !== 'string' ||
      !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) || email.length > 254 ||
      typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
    return NextResponse.json({ error: 'Use a display name, valid email and a password of at least 8 characters (max 72 bytes).' }, { status: 400 });
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
  }
  const hash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: { name, email, password: hash },
  });
  await count('signup');
  return NextResponse.json({ id: user.id }, { status: 201 });
}
