import { count } from '@/lib/count';
import { NextResponse } from 'next/server';
import { contactLink } from '@/lib/contact';

export const dynamic = 'force-dynamic';

export function HEAD() { return new Response(null, { status: 204 }); }

export async function GET() {
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
  const raw = process.env.DONATE_URL;
  if (raw && URL.canParse(raw)) {
    const url = new URL(raw);
    if (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === '127.0.0.1')) {
      await count('donate');
      return NextResponse.redirect(url, { status: 302, headers });
    }
  }
  return new Response(null, { status: 302, headers: { ...headers, Location: contactLink() } });
}
