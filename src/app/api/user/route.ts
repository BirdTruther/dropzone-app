import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';

const PREF_FIELDS = [
  'notifyPushNewDrop', 'notifyPushReaction', 'notifyPushComment', 'notifyPushMention',
  'notifyInAppNewDrop', 'notifyInAppReaction', 'notifyInAppComment', 'notifyInAppMention',
] as const;

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { supporter: true, bio: true, ...Object.fromEntries(PREF_FIELDS.map(f => [f, true])) },
  });
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(user);
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { name, email, avatar, avatarData, bio, currentPassword, newPassword } = body;

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const updates: Record<string, any> = {};

  if (name?.trim()) {
    if (name.trim().length > 80) return NextResponse.json({ error: 'Display names must be 80 characters or fewer.' }, { status: 400 });
    updates.name = name.trim();
  }
  if (bio !== undefined) {
    if (typeof bio !== 'string' || bio.length > 240) {
      return NextResponse.json({ error: 'Bio must be 240 characters or fewer.' }, { status: 400 });
    }
    updates.bio = bio.trim() || null;
  }

  if (avatarData) {
    if (typeof avatarData !== 'string' || avatarData.length > 180000 || !avatarData.startsWith('data:image/jpeg;base64,')) {
      return NextResponse.json({ error: 'Invalid profile picture.' }, { status: 400 });
    }
    const data = Buffer.from(avatarData.slice(23), 'base64');
    if (data[0] !== 255 || data[1] !== 216 || data[2] !== 255 || data.at(-2) !== 255 || data.at(-1) !== 217) {
      return NextResponse.json({ error: 'Invalid profile picture.' }, { status: 400 });
    }
    updates.avatarImage = { upsert: { create: { data }, update: { data } } };
    updates.avatar = '/api/user/avatar?id=' + user.id + '&v=' + Date.now();
  } else if (avatar !== undefined && avatar !== user.avatar) {
    if (avatar !== null && typeof avatar !== 'string') return NextResponse.json({ error: 'Invalid avatar.' }, { status: 400 });
    const value = avatar?.trim() || null;
    if (value) {
      try {
        const parsed = new URL(value);
        if (parsed.protocol !== 'https:' || parsed.username || parsed.password || value.length > 1024) throw new Error();
      } catch { return NextResponse.json({ error: 'Use an HTTPS image URL.' }, { status: 400 }); }
    }
    updates.avatar = value;
    if (user.avatar?.startsWith('/api/user/avatar?')) updates.avatarImage = { delete: true };
  }

  if (email?.trim() && email.trim() !== user.email) {
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email.trim()) || email.length > 254)
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
    const exists = await prisma.user.findUnique({ where: { email: email.trim() } });
    if (exists) return NextResponse.json({ error: 'Email already in use' }, { status: 400 });
    updates.email = email.trim();
  }

  if (newPassword) {
    if (!currentPassword) return NextResponse.json({ error: 'Current password required' }, { status: 400 });
    const valid = await bcrypt.compare(currentPassword, user.password);
    if (!valid) return NextResponse.json({ error: 'Current password is incorrect' }, { status: 400 });
    updates.password = await bcrypt.hash(newPassword, 12);
  }

  if (updates.email || updates.password) {
    updates.resetDigest = null;
    updates.resetUntil = null;
  }

  // Handle notification preference updates
  for (const field of PREF_FIELDS) {
    if (typeof body[field] === 'boolean') updates[field] = body[field];
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: updates,
    select: { id: true, name: true, email: true, avatar: true, bio: true },
  });

  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { password } = await req.json();
  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return NextResponse.json({ error: 'Incorrect password' }, { status: 400 });

  await prisma.user.delete({ where: { id: user.id } });
  return NextResponse.json({ success: true });
}
