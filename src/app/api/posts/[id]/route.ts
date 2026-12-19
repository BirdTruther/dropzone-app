import { allowed, slowDown } from '@/lib/limits';
import { dropContent, queueArchive } from '@/lib/dropContent';
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { unlink } from 'fs/promises';
import { join } from 'path';

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const post = await prisma.post.findUnique({ where: { id: params.id } });
  if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 });

  // Only the author can delete their own post
  if (post.authorId !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  // Delete the uploaded file if there is one
  if (post.uploadUrl) {
    try {
      const filename = post.uploadUrl.replace('/api/uploads/', '');
      await unlink(join(process.cwd(), 'public', 'uploads', filename));
    } catch { /* file may already be gone */ }
  }

  await prisma.post.delete({ where: { id: params.id } });

  return NextResponse.json({ success: true });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = (await getServerSession(authOptions))?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  const post = await prisma.post.findFirst({
    where: { id: params.id, authorId: userId, group: { members: { some: { userId } } } },
  });
  if (!post) return NextResponse.json({ error: 'Cannot edit this drop.' }, { status: 403 });
  if (!await allowed('post', userId, 30)) return slowDown();
  const body = await req.json();
  const url = body.url ?? post.url;
  const note = typeof body.note === 'string' ? body.note.trim() : post.note;
  const content = url === post.url
    ? ((url || post.uploadUrl || note) && (note?.length ?? 0) <= 4000 ? { note: note || null } : null)
    : await dropContent({ url, note }, !!post.uploadUrl);
  if (!content) return NextResponse.json({ error: 'Enter a valid link or text up to 4,000 characters.' }, { status: 400 });
  const updated = await prisma.post.update({ where: { id: post.id }, data: content });
  if (updated.url !== post.url) queueArchive(updated);
  return NextResponse.json(updated);
}
