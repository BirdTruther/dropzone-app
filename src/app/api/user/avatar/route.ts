import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  const userId = (await getServerSession(authOptions))?.user?.id;
  if (!userId) return new Response(null, { status: 401 });
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return new Response(null, { status: 400 });
  const avatar = await prisma.avatarImage.findUnique({ where: { userId: id } });
  if (!avatar) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(avatar.data), { headers: {
    'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  } });
}
