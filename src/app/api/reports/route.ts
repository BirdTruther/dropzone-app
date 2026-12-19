import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { allowed, slowDown } from '@/lib/limits';
import { isAdmin } from '@/lib/admin';

export async function POST(req: Request) {
  const reporterId = (await getServerSession(authOptions))?.user?.id;
  if (!reporterId) return new Response(null, { status: 401 });
  if (!await allowed('report', reporterId, 10, 15)) return slowDown('Try again in 15 minutes.');
  const { groupId, postId = null, reason } = await req.json().catch(() => null) ?? {};
  if (typeof groupId !== 'string' || (postId !== null && typeof postId !== 'string') ||
      typeof reason !== 'string' || !reason.trim() || reason.length > 500) return new Response(null, { status: 400 });
  const group = await prisma.group.findFirst({
    where: { id: groupId, members: { some: { userId: reporterId } },
      ...(postId !== null ? { posts: { some: { id: postId } } } : {}) }, select: { id: true },
  });
  if (!group) return new Response(null, { status: 404 });
  await prisma.report.create({ data: { groupId, postId, reporterId, reason: reason.trim() } });
  return Response.json({ ok: true });
}

export async function GET() {
  if (!await isAdmin()) return new Response(null, { status: 403 });
  return Response.json(await prisma.report.findMany({
    take: 100, orderBy: { createdAt: 'asc' },
    include: {
      group: { select: { name: true, description: true } },
      reporter: { select: { name: true } },
      post: { select: { note: true, url: true, uploadUrl: true, author: { select: { name: true } } } },
    },
  }));
}

export async function DELETE(req: Request) {
  if (!await isAdmin()) return new Response(null, { status: 403 });
  const { id, action } = await req.json();
  if (typeof id !== 'string') return new Response(null, { status: 400 });
  const report = await prisma.report.findUnique({ where: { id } });
  if (!report) return new Response(null, { status: 404 });
  if (action === 'resolve') await prisma.report.delete({ where: { id } });
  else if (action === 'remove' && report.postId) await prisma.post.delete({ where: { id: report.postId } });
  else if (action === 'remove' && report.postId === null) await prisma.group.delete({ where: { id: report.groupId } });
  else return new Response(null, { status: 400 });
  return Response.json({ ok: true });
}
