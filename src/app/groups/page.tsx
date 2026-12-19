'use client';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { ChevronRight, Globe, Plus, Users, Link2, X } from 'lucide-react';
import Link from 'next/link';

interface Group { id: string; name: string; description?: string; emoji: string; inviteCode: string; role: string; _count: { members: number; posts: number }; }
interface PublicGroup { id: string; name: string; description?: string; emoji: string; _count: { members: number; posts: number }; }

function GroupSummary({ group }: { group: PublicGroup }) {
  const { members, posts } = group._count;
  return <>
    <span className="group-icon">{group.emoji}</span>
    <div>
      <strong>{group.name}</strong>
      {group.description && <p>{group.description}</p>}
      <small>{members} {members === 1 ? 'member' : 'members'} · {posts} {posts === 1 ? 'drop' : 'drops'}</small>
    </div>
  </>;
}

export default function GroupsPage() {
  const { status } = useSession();
  const router = useRouter();
  const [groupsReady, setGroupsReady] = useState(false);
  const [groupsError, setGroupsError] = useState(false);
  const [groups, setGroups] = useState<Group[]>([]);
  const [publicGroups, setPublicGroups] = useState<PublicGroup[]>([]);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [modalTab, setModalTab] = useState<'choose' | 'create' | 'join'>('choose');
  const [form, setForm] = useState({ name: '', description: '', emoji: '🔗' });
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (status === 'unauthenticated') router.push('/login'); }, [status, router]);
  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/groups').then(r => {
      if (!r.ok) throw new Error();
      return r.json();
    }).then(data => {
      setGroups(data);
      setGroupsReady(true);
    }).catch(() => setGroupsError(true));
  }, [status]);
  useEffect(() => { if (status === 'authenticated') fetch('/api/groups/public').then(r => r.json()).then(setPublicGroups); }, [status]);

  function openModal() { setModalTab('choose'); setShowGroupModal(true); }
  function closeModal() { setShowGroupModal(false); setForm({ name: '', description: '', emoji: '🔗' }); setInviteCode(''); }

  async function createGroup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch('/api/groups', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const g = await res.json();
    if (!res.ok) { setLoading(false); alert(g.error || 'Could not create group'); return; }
    setGroups(prev => [{ ...g, role: 'owner', _count: { members: 1, posts: 0 } }, ...prev]);
    closeModal();
    router.push('/groups/' + g.id);
    setLoading(false);
  }

  async function joinGroup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch('/api/groups/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ inviteCode }) });
    if (res.ok) {
      const g = await res.json();
      router.push(`/groups/${g.id}`);
    } else {
      alert((await res.json()).error || 'Could not join group');
    }
    setLoading(false);
  }

  async function joinPublic(g: PublicGroup) {
    setLoading(true);
    const res = await fetch('/api/groups/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ publicGroupId: g.id }) });
    if (res.ok) {
      router.push(`/groups/${g.id}`);
    }
    setLoading(false);
  }

  if (status === 'loading') return <div style={{ padding: '2rem', color: 'var(--color-text-muted)' }}>Loading...</div>;

  return (
    <div className="page-wrap group-directory">
      <div className="page-heading">
        <div>
          <h1>Your groups</h1>
          <p>{groupsReady ? groups.length + (groups.length === 1 ? ' group' : ' groups') : 'Loading…'}</p>
        </div>
        <button className="btn btn-primary" onClick={openModal}><Plus size={17}/> Group</button>
      </div>

      {groupsError ? <button className="btn btn-ghost" onClick={() => location.reload()}>Couldn’t load groups. Retry</button> : groupsReady && (
        groups.length === 0 ? (
          <div className="blank-state">
            <Users/>
            <h2>Share something with your people</h2>
            <p>Start a private group or use an invite code.</p>
            <div className="button-row">
              <button className="btn btn-primary" onClick={() => { setModalTab('create'); setShowGroupModal(true); }}>Create group</button>
              <button className="btn btn-ghost" onClick={() => { setModalTab('join'); setShowGroupModal(true); }}>Join with code</button>
            </div>
          </div>
        ) : groups.map(g => (
          <Link key={g.id} href={'/groups/' + g.id} className="group-row">
            <GroupSummary group={g}/>
            <ChevronRight size={18}/>
          </Link>
        ))
      )}
      {publicGroups.length > 0 && (
        <section>
          <h2 className="section-label"><Globe size={16}/> Discover public groups</h2>
          {publicGroups.map(g => (
            <div key={g.id} className="group-row">
              <GroupSummary group={g}/>
              <button className="btn btn-ghost" onClick={() => joinPublic(g)} disabled={loading}>Join</button>
            </div>
          ))}
        </section>
      )}

      {/* Group modal */}
      {showGroupModal && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)', padding: '1rem' }}
          onClick={e => { if (e.target === e.currentTarget) closeModal(); }}
        >
          <div className="card group-dialog" role="dialog" aria-label="Groups" aria-modal="true">
            <button className="close-dialog" aria-label="Close" onClick={closeModal}><X size={20}/></button>

            {/* Choose */}
            {modalTab === 'choose' && (
              <>
                <h2 style={{ fontWeight: 700, fontSize: '1.1rem', marginBottom: '0.35rem' }}>Groups</h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>What would you like to do?</p>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button
                    onClick={() => setModalTab('create')}
                    style={{
                      flex: 1, padding: '1.1rem 0.75rem', borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border)', background: 'var(--color-surface-2)',
                      cursor: 'pointer', textAlign: 'center', transition: 'border-color 0.15s, background 0.15s',
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--color-accent, #5b6af7)'; (e.currentTarget as HTMLButtonElement).style.background = 'var(--color-surface-offset)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--color-border)'; (e.currentTarget as HTMLButtonElement).style.background = 'var(--color-surface-2)'; }}
                  >
                    <div style={{ fontSize: '1.75rem', marginBottom: '0.4rem' }}><Plus/></div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Create a Group</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>Start something new</div>
                  </button>
                  <button
                    onClick={() => setModalTab('join')}
                    style={{
                      flex: 1, padding: '1.1rem 0.75rem', borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border)', background: 'var(--color-surface-2)',
                      cursor: 'pointer', textAlign: 'center', transition: 'border-color 0.15s, background 0.15s',
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--color-accent, #5b6af7)'; (e.currentTarget as HTMLButtonElement).style.background = 'var(--color-surface-offset)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--color-border)'; (e.currentTarget as HTMLButtonElement).style.background = 'var(--color-surface-2)'; }}
                  >
                    <div style={{ fontSize: '1.75rem', marginBottom: '0.4rem' }}><Link2/></div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Join a Group</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>Use an invite code</div>
                  </button>
                </div>
              </>
            )}

            {/* Create */}
            {modalTab === 'create' && (
              <>
                <button onClick={() => setModalTab('choose')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', fontSize: '0.82rem', marginBottom: '1rem', padding: 0, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  ← Back
                </button>
                <h2 style={{ fontWeight: 700, fontSize: '1.1rem', marginBottom: '1.25rem' }}>Create a group</h2>
                <form onSubmit={createGroup} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input value={form.emoji} onChange={e => setForm(f => ({ ...f, emoji: e.target.value }))} style={{ width: 60 }} maxLength={2} />
                    <input placeholder="Group name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required style={{ flex: 1 }} />
                  </div>
                  <input placeholder="Description (optional)" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
                    <button type="button" className="btn btn-ghost" onClick={closeModal}>Cancel</button>
                    <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Creating...' : 'Create'}</button>
                  </div>
                </form>
              </>
            )}

            {/* Join */}
            {modalTab === 'join' && (
              <>
                <button onClick={() => setModalTab('choose')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', fontSize: '0.82rem', marginBottom: '1rem', padding: 0, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  ← Back
                </button>
                <h2 style={{ fontWeight: 700, fontSize: '1.1rem', marginBottom: '0.35rem' }}>Join a group</h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginBottom: '1.25rem' }}>Paste the invite code or link someone shared with you.</p>
                <form onSubmit={joinGroup} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <input placeholder="Invite code or link" value={inviteCode} onChange={e => setInviteCode(e.target.value)} required autoFocus />
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                    <button type="button" className="btn btn-ghost" onClick={closeModal}>Cancel</button>
                    <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Joining...' : 'Join'}</button>
                  </div>
                </form>
              </>
            )}

          </div>
        </div>
      )}
    </div>
  );
}
