import { randomBytes, createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { prisma } from '@/lib/prisma';
import { allowed, clientKey, slowDown } from '@/lib/limits';

const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const invalid = () => NextResponse.json({ error: 'This link is invalid or expired. Request another email.' }, { status: 400 });

async function sendReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, password: true } });
  if (!user) return;
  const token = randomBytes(32).toString('hex');
  const link = new URL('/forgot-password', process.env.NEXTAUTH_URL);
  link.hash = token;
  const changed = await prisma.user.updateMany({
    where: { id: user.id, email, password: user.password },
    data: { resetDigest: digest(token), resetUntil: new Date(Date.now() + 30 * 60000) },
  });
  if (!changed.count) return;
  const from = process.env.MAIL_FROM!;
  const subject = 'Reset your Dropzone password';
  const text = 'Choose a new password within 30 minutes using this one-time link:\n\n' +
    link.href + '\n\nIf you did not request this, you can ignore this email.';
  if (process.env.RESEND_API_KEY) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [email], subject, text }), signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error('Mail rejected');
  } else {
    const port = Number(process.env.SMTP_PORT || 587);
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      requireTLS: port !== 465 && process.env.SMTP_HOST !== '127.0.0.1',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      connectionTimeout: 10000, socketTimeout: 15000,
    });
    await transport.sendMail({ from, to: { name: '', address: email }, subject, text });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (typeof body?.email !== 'string' || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(body.email) || body.email.length > 254)
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  if (!process.env.MAIL_FROM || !process.env.NEXTAUTH_URL || !(process.env.RESEND_API_KEY || process.env.SMTP_HOST))
    return NextResponse.json({ error: 'Email recovery is unavailable. Contact support.' }, { status: 503 });
  if (await allowed('mail-ip', clientKey(req), 20, 15) && await allowed('mail', body.email.toLowerCase(), 3, 15)) {
    // Run account lookup and delivery off the response path in the persistent Node server.
    void sendReset(body.email).catch(() => console.error('[recovery] Could not send reset email'));
  }
  return NextResponse.json({ ok: true }, { status: 202 });
}

export async function PUT(req: NextRequest) {
  if (!await allowed('reset', clientKey(req), 30)) return slowDown();
  const body = await req.json().catch(() => null);
  if (typeof body?.token !== 'string' || !/^[a-f0-9]{64}$/.test(body.token)) return invalid();
  if (typeof body.password !== 'string' || body.password.length < 8 || Buffer.byteLength(body.password) > 72)
    return NextResponse.json({ error: 'Use at least 8 characters and at most 72 bytes.' }, { status: 400 });
  const resetDigest = digest(body.token);
  const exists = await prisma.user.findUnique({ where: { resetDigest }, select: { id: true } });
  if (!exists) return invalid();
  const password = await bcrypt.hash(body.password, 12);
  const changed = await prisma.user.updateMany({
    where: { resetDigest, resetUntil: { gt: new Date() } },
    data: { password, resetUntil: null, resetDigest: null, sessionVersion: { increment: 1 } },
  });
  return changed.count ? NextResponse.json({ ok: true }) : invalid();
}
