'use client';
import AvatarImage from '@/components/AvatarImage';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, Heart, Link2, MessageCircle, UserPlus } from 'lucide-react';
import Link from 'next/link';

interface Notification {
  id: string;
  type: string;
  message: string;
  link?: string | null;
  actorName?: string | null;
  actorAvatar?: string | null;
  read: boolean;
  createdAt: string;
}

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const icons: Record<string, typeof Bell> = {
  reaction: Heart, new_post: Link2, new_member: UserPlus, comment: MessageCircle, mention: MessageCircle,
};

export default function NotificationsPage() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [error, setError] = useState('');
  const { status } = useSession();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { if (status === 'unauthenticated') router.push('/login'); }, [status, router]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/notifications')
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(d => { setNotifications(d.notifications ?? []); setLoading(false); })
      .catch(() => { setError('Could not load activity. Refresh to try again.'); setLoading(false); });
  }, [status]);

  async function markRead(id?: string) {
    setError('');
    const res = await fetch('/api/notifications', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(id ? { ids: [id] } : {}),
    }).catch(() => null);
    if (!res?.ok) return setError('Could not mark activity as read.');
    setNotifications(prev => prev.map(n => !id || n.id === id ? { ...n, read: true } : n));
    const channel = new BroadcastChannel('notifications');
    channel.postMessage({ type: 'read' });
    channel.close();
  }

  const unread = notifications.filter(n => !n.read).length;
  const visible = unreadOnly ? notifications.filter(n => !n.read) : notifications;

  return (
    <div className="page-wrap activity-page">
      <div className="page-heading">
        <div><h1>Activity</h1><p>Updates from your groups</p></div>
        {unread > 0 && <button className="btn btn-ghost" onClick={() => markRead()}><CheckCheck size={16}/> Mark all read</button>}
      </div>
      <nav className="page-tabs" aria-label="Filter activity">
        <button aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>All activity</button>
        <button aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>Unread ({unread})</button>
      </nav>
      {error && <p role="alert">{error}</p>}
      {loading ? <p>Loading activity…</p> : !visible.length && !error ? (
        <div className="blank-state">
          <Bell/>
          <h2>{unreadOnly ? 'You’re all caught up' : 'No activity yet'}</h2>
          <p>{unreadOnly ? 'No unread notifications.' : 'New drops, replies and reactions will appear here.'}</p>
          <Link href="/groups" className="btn btn-ghost">Browse groups</Link>
        </div>
      ) : visible.map(n => {
        const Icon = icons[n.type] || Bell;
        return (
          <button className="activity-row" key={n.id} data-unread={!n.read} disabled={n.read && !n.link}
            onClick={async () => {
              if (!n.read) await markRead(n.id);
              if (n.link) router.push(n.link);
            }}>
            {n.actorAvatar ? <AvatarImage src={n.actorAvatar} name={n.actorName || "Member"} size={38}/> : <span className="activity-icon"><Icon size={18}/></span>}
            <span>{n.message}<time dateTime={n.createdAt}>{timeAgo(n.createdAt)}</time></span>
            {!n.read && <i aria-label="Unread"/>}
          </button>
        );
      })}
    </div>
  );
}
