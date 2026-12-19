import { getServerSession } from 'next-auth';
import { authOptions } from './auth';
import { prisma } from './prisma';

export async function isAdmin() {
  const id = (await getServerSession(authOptions))?.user?.id;
  return !!id && !!(await prisma.user.findUnique({ where: { id }, select: { isSiteAdmin: true } }))?.isSiteAdmin;
}
