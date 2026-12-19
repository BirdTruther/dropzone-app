'use client';
import { ReleaseNotes } from './ChangelogModal';
import { SessionProvider } from 'next-auth/react';

export function Providers({ children }: { children: React.ReactNode }) {
  return <SessionProvider><ReleaseNotes>{children}</ReleaseNotes></SessionProvider>;
}
