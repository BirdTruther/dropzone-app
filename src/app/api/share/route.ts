import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { existsSync } from 'fs';
import path from 'path';
import { queueArchive } from '@/lib/dropContent';
import { povCacheFilename } from '@/lib/pov';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { postId } = await req.json();
  if (!postId) return NextResponse.json({ error: 'Missing postId' }, { status: 400 });

  // Verify the post exists and user is a member of the group
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: { group: { include: { members: true } } },
  });
  if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 });

  const userId = (session.user as any).id;
  const isMember = post.group.members.some((m: any) => m.userId === userId);
  if (!isMember) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  queueArchive(post.url);

  // Reuse existing token if one exists for this post
  const existing = await prisma.shareToken.findFirst({ where: { postId } });
  if (existing) {
    const url = `${process.env.NEXTAUTH_URL}/share/${existing.token}`;
    return NextResponse.json({ url });
  }

  const shareToken = await prisma.shareToken.create({ data: { postId } });
  const url = `${process.env.NEXTAUTH_URL}/share/${shareToken.token}`;

  // For POV, with one extra reason to start it here too: if the
  // post was created before this feature existed, the share link is
  // the last chance to archive the clip before its ~8 hour expiry.
  const povFilename = post.url ? povCacheFilename(post.url) : null;
  if (povFilename) {
    const outPath = path.join(process.cwd(), 'public', 'uploads', povFilename);
    if (!existsSync(outPath)) {
      const baseUrl = process.env.NEXTAUTH_URL ?? 'http://localhost:3000';
      fetch(`${baseUrl}/api/fetch-pov`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-secret': process.env.INTERNAL_API_SECRET ?? '',
        },
        body: JSON.stringify({ url: post.url }),
      }).catch((err) => {
        console.error('[share] background POV pre-download failed:', err);
      });
    }
  }

  return NextResponse.json({ url });
}
