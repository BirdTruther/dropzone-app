import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = (await getServerSession(authOptions))?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  const { ids, saved } = await req.json();
  if (!Array.isArray(ids) || !ids.length || ids.length > 200 ||
      ids.some(id => typeof id !== 'string') || typeof saved !== 'boolean') {
    return NextResponse.json({ error: 'Invalid bookmarks' }, { status: 400 });
  }
  const groupId = params.id;
  const member = await prisma.groupMember.findUnique({ where: { userId_groupId: { userId, groupId } } });
  if (!member) return NextResponse.json({ error: 'Not a member' }, { status: 403 });
  const posts = await prisma.post.findMany({ where: { id: { in: ids }, groupId }, select: { id: true } });
  if (saved) {
    await prisma.bookmark.createMany({ data: posts.map(({ id }) => ({ userId, postId: id })), skipDuplicates: true });
  } else {
    await prisma.bookmark.deleteMany({ where: { userId, postId: { in: posts.map(p => p.id) } } });
  }
  return NextResponse.json({ ok: true });
}
