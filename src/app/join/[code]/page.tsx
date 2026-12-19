'use client';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import { groupsChanged, readGroupData } from '@/lib/groupChanges';
import Link from 'next/link';

interface InviteInfo {
  id: string;
  name: string;
  emoji: string;
  description?: string;
  memberCount: number;
}

export default function JoinPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams();
  const code = (params.code as string) ?? '';

  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    readGroupData(`/api/groups/invite/${encodeURIComponent(code)}`)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('bad'))))
      .then(setInfo)
      .catch(() => setError('This invite link isn’t valid or has expired.'));
  }, [code]);

  async function join() {
    if (joining) return;
    setJoining(true);
    const res = await fetch('/api/groups/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteCode: code }),
    }).catch(() => null);
    if (!res) {
      setJoining(false);
      setError('Could not reach Dropzone. Refresh to try again.');
      return;
    }
    if (res.ok) {
      const g = await res.json();
      groupsChanged();
      router.push(`/groups/${g.id}`);
      return;
    }
    const d = await res.json().catch(() => ({}));
    setJoining(false);
    setError(d.error ?? 'Could not join this group.');
  }

  // Auto-join as soon as we know the user is logged in and the invite resolved
  useEffect(() => {
    if (status === 'authenticated' && info && !error) join();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, info]);

  const renderBody = () => {
    if (error) {
      return (
        <div style={{ textAlign: 'center', color: 'var(--color-text-muted)' }}>
          <p style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>🫥</p>
          <p style={{ marginBottom: '1.25rem' }}>{error}</p>
          <Link href="/groups" className="btn btn-primary" style={{ textDecoration: 'none' }}>Back to Groups</Link>
        </div>
      );
    }
    if (!info || status === 'loading') {
      return <p style={{ color: 'var(--color-text-muted)', textAlign: 'center' }}>Loading invite…</p>;
    }
    if (joining) {
      return <p style={{ color: 'var(--color-text-muted)', textAlign: 'center' }}>Joining {info.name}…</p>;
    }
    return (
      <div style={{ textAlign: 'center' }}>
        <span className="eyebrow">Group invitation</span>
        <p className="group-icon">{info.emoji}</p>
        <h1 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.25rem' }}>{info.name}</h1>
        {info.description && <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginBottom: '0.25rem' }}>{info.description}</p>}
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem', marginBottom: '1.5rem' }}>
          {info.memberCount} {info.memberCount === 1 ? 'member' : 'members'}
        </p>
        {status === 'unauthenticated' ? (
          <div className="button-row">
            <Link className="btn btn-primary" href={'/login?mode=register&callbackUrl=' + encodeURIComponent('/join/' + code)}>Sign up to join</Link>
            <Link className="btn btn-ghost" href={'/login?callbackUrl=' + encodeURIComponent('/join/' + code)}>Sign in to join</Link>
          </div>
        ) : (
          <button className="btn btn-primary" onClick={join} style={{ fontSize: '0.95rem' }}>
            Join {info.name}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="entry-page">
      <div className="card entry-panel entry-center">
        {renderBody()}
      </div>
    </div>
  );
}
