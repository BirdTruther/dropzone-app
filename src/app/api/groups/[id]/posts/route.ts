import { allowed, slowDown } from '@/lib/limits';
import type { Prisma } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { dropContent, queueArchive } from '@/lib/dropContent';
import { notifyGroupMembers } from '@/lib/notifications';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const member = await prisma.groupMember.findUnique({
    where: { userId_groupId: { userId: session.user.id, groupId: params.id } },
  });
  if (!member) return NextResponse.json({ error: 'Not a member' }, { status: 403 });

  // Cursor pagination (v0.99.4): the feed used to load every post in the
  // group on every refresh. Default page is 25 posts; pass ?before=<ISO date>
  // &beforeId=<id> (from the previous page's nextCursor) for the next page.
  // A cursor (not an offset) means a new post arriving at the top while
  // scrolling never shifts the page boundary and skips a post.
  const search = req.nextUrl.searchParams;
  const limitRaw = Number(search.get('limit') ?? 25);
  const limit = Number.isFinite(limitRaw)
    ? Math.min(Math.max(Math.floor(limitRaw), 1), 100)
    : 25;
  const cursorCreatedAt = search.get('before');
  const cursorId = search.get('beforeId');
  let cursorWhere = {};
  if (cursorCreatedAt && cursorId) {
    const cursorDate = new Date(cursorCreatedAt);
    if (!Number.isNaN(cursorDate.getTime())) {
      cursorWhere = {
        OR: [
          { createdAt: { lt: cursorDate } },
          { createdAt: cursorDate, id: { lt: cursorId } },
        ],
      };
    }
  }

  const filter = search.get('filter');
  const query = search.get('q')?.trim();
  const conditions: Prisma.PostWhereInput[] = [cursorWhere];
  if (filter === 'Saved') conditions.push({ bookmarks: { some: { userId: session.user.id } } });
  if (filter === 'Links') conditions.push({ url: { not: '' } });
  if (filter === 'Images') conditions.push({ uploadType: 'image' });
  if (filter === 'Videos') {
    const hosts = ['youtube.com/', 'youtu.be/', 'tiktok.com/', 'facebook.com/', 'fb.watch/', 'twitch.tv/', 'povshare.cc/'];
    conditions.push({ OR: [{ uploadType: 'video' }, ...hosts.map(host => ({
      url: { contains: host, mode: 'insensitive' as const },
    }))] });
  }
  if (query) {
    const match = { contains: query, mode: 'insensitive' as const };
    conditions.push({ OR: [{ title: match }, { note: match }, { url: match }, { author: { name: match } }] });
  }

  const posts = await prisma.post.findMany({
    where: { groupId: params.id, AND: conditions },
    include: {
      author: { select: { id: true, name: true, avatar: true, supporter: true } },
      reactions: true,
      bookmarks: { where: { userId: session.user.id }, select: { postId: true } },
      _count: { select: { comments: true } },
      comments: {
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 2,
        select: {
          id: true, body: true, createdAt: true, mentions: true,
          author: { select: { id: true, name: true, avatar: true, supporter: true } },
        },
      },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });
  const hasMore = posts.length > limit;
  const page = hasMore ? posts.slice(0, limit) : posts;
  const last = page[page.length - 1];
  return NextResponse.json({
    posts: page.map(({ bookmarks, ...post }) => ({ ...post, saved: bookmarks.length > 0 })),
    hasMore,
    nextCursor: hasMore && last
      ? { before: last.createdAt.toISOString(), beforeId: last.id }
      : null,
  });
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const member = await prisma.groupMember.findUnique({
    where: { userId_groupId: { userId: session.user.id, groupId: params.id } },
  });
  if (!member) return NextResponse.json({ error: 'Not a member' }, { status: 403 });
  if (!await allowed('post', session.user.id, 30)) return slowDown();
  const content = await dropContent(await req.json());
  if (!content) return NextResponse.json({ error: 'Enter a valid link or text up to 4,000 characters.' }, { status: 400 });
  const post = await prisma.post.create({
    data: {
      ...content,
      authorId: session.user.id,
      groupId: params.id,
    },
    include: {
      author: { select: { id: true, name: true, avatar: true, supporter: true } },
      reactions: true,
    },
  });

  // Notify all other group members about the new post
  queueArchive(post);
  const postTitle = post.title ? '“' + post.title.slice(0, 40) + '”' : post.url ? 'a link' : 'a message';
  notifyGroupMembers({
    groupId: params.id,
    actorId: session.user.id,
    type: 'new_post',
    message: `dropped ${postTitle}`,
  }).catch(() => {});

  return NextResponse.json(post, { status: 201 });
}
