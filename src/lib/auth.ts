import NextAuth, { type NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { prisma } from './prisma';
import bcrypt from 'bcryptjs';

export const authOptions: NextAuthOptions = {
  session: { strategy: 'jwt' },
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });
        if (!user) return null;
        const valid = await bcrypt.compare(credentials.password, user.password);
        if (!valid) return null;
        return { id: user.id, name: user.name, email: user.email, image: user.avatar ?? null, sessionVersion: user.sessionVersion };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      // On initial sign in, seed the token
      if (user) {
        token.id = user.id;
        token.sessionVersion = (user as typeof user & { sessionVersion: number }).sessionVersion;
        token.image = user.image ?? null;
      }
      // On session update() call, re-fetch fresh data from DB
      if (trigger === 'update') {
        const fresh = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { name: true, email: true, avatar: true },
        });
        if (fresh) {
          token.name = fresh.name;
          token.email = fresh.email;
          token.image = fresh.avatar ?? null;
        }
      }
      return token;
    },
    async session({ session, token }) {
      const current = await prisma.user.findUnique({
        where: { id: token.id as string }, select: { sessionVersion: true, email: true },
      });
      if (!current || current.sessionVersion !== (token.sessionVersion ?? 0)) {
        // NextAuth v4 treats a null session callback result as signed out.
        return null as unknown as typeof session;
      }
      if (session.user) {
        (session.user as any).id = token.id as string;
        session.user.name = token.name as string;
        session.user.email = current.email;
        (session.user as any).image = token.image ?? null;
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
  },
};

export default NextAuth(authOptions);
