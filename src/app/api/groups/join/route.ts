import { count } from '@/lib/count';
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { inviteCode, publicGroupId } = await req.json();

  let group = null;
  if (publicGroupId) {
    group = await prisma.group.findUnique({ where: { id: publicGroupId } });
    if (!group || !group.isPublic) {
      return NextResponse.json({ error: 'Group not found' }, { status: 404 });
    }
  } else if (inviteCode) {
    let code = String(inviteCode).trim();
    // Accept a pasted full invite link (https://host/join/CODE) too
    const linkMatch = code.match(/\/join\/([A-Za-z0-9]+)/);
    if (linkMatch) code = linkMatch[1];
    group = await prisma.group.findFirst({ where: { OR: [{ inviteCode: code }, { joinCode: code }] } });
    if (!group) return NextResponse.json({ error: 'Invalid invite code' }, { status: 404 });
  } else {
    return NextResponse.json({ error: 'Missing invite code' }, { status: 400 });
  }

  const existing = await prisma.groupMember.findUnique({
    where: { userId_groupId: { userId: session.user.id, groupId: group.id } },
  });
  if (existing) return NextResponse.json(group);
  const joined = await prisma.groupMember.createMany({ data: [{ userId: session.user.id, groupId: group.id }], skipDuplicates: true });
  if (joined.count && !publicGroupId) await count('invite');
  return NextResponse.json(group);
}
