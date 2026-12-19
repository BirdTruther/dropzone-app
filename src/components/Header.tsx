'use client';

import AvatarImage from '@/components/AvatarImage';
import { usePathname } from 'next/navigation';
import { Bell, Heart, CircleUser, Shield, Users } from 'lucide-react';
import ChangelogButton from './ChangelogModal';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';

export default function Header() {
  const path = usePathname();
  const { data: session, status } = useSession();
  const user = session?.user as { name?: string | null; email?: string | null; image?: string | null } | undefined;
  const [isSiteAdmin, setIsSiteAdmin] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user) { setIsSiteAdmin(false); setUnread(0); return; }
    fetch('/api/admin/users')
      .then(r => setIsSiteAdmin(r.ok))
      .catch(() => {});
  }, [user]);

  // Poll for unread notifications every 15s (matches group page activity refresh).
  // Paused while the tab is hidden (v0.99.4) — a background tab was polling
  // forever. Refreshes once as soon as the tab is visible again.
  useEffect(() => {
    if (!user) return;
    const fetchUnread = () =>
      fetch('/api/notifications')
        .then(r => r.json())
        .then(d => setUnread(d.unread ?? 0))
        .catch(() => {});
    fetchUnread();
    const interval = setInterval(() => { if (!document.hidden) fetchUnread(); }, 15000);
    const onVisible = () => { if (!document.hidden) fetchUnread(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user]);

  // Listen for read events broadcast from the notifications page
  useEffect(() => {
    if (!user) return;
    const channel = new BroadcastChannel('notifications');
    channel.onmessage = (event) => {
      if (event.data?.type === 'read') {
        fetch('/api/notifications')
          .then(r => r.json())
          .then(d => setUnread(d.unread ?? 0))
          .catch(() => {});
      }
    };
    return () => channel.close();
  }, [user]);

  const inFeed = /^\/groups\/[^/]+\/?$/.test(path);
  const accountPage = ['/groups', '/admin', '/profile', '/notifications'].includes(path);
  const brand = <Link className="wordmark" href="/"><img src="/favicon-32x32.png" width={30} height={30} alt=""/>dropzone</Link>;

  if (inFeed || accountPage) {
    return (
      <header className={inFeed ? 'feed-nav' : 'account-nav'}>
        <div className="nav-head">{brand}{!inFeed && <ChangelogButton/>}</div>
        <nav aria-label="Account">
          <Link href="/groups" aria-current={inFeed || path === '/groups' ? 'page' : undefined}><Users/>Groups</Link>
          <Link href="/notifications" aria-current={path === '/notifications' ? 'page' : undefined}><Bell/>Activity{unread > 0 && <b>{unread}</b>}</Link>
          {isSiteAdmin && <Link href="/admin" aria-current={path === '/admin' ? 'page' : undefined}><Shield/>Admin</Link>}
          <a href="/donate"><Heart/>Donate</a>
          <Link href="/profile" aria-current={path === '/profile' ? 'page' : undefined}><CircleUser/>Me</Link>
        </nav>
        {!inFeed && <Link className="account-user" href="/profile">
          <AvatarImage src={user?.image} name={user?.name || "Profile"}/>
          <span>{user?.name || 'Profile'}</span>
        </Link>}
      </header>
    );
  }

  return (
    <header className="public-nav">
      {brand}
      <a href="/donate" style={{ marginLeft: "auto", marginRight: 16, fontSize: 14, display: "inline-flex", alignItems: "center", gap: 4 }}><Heart size={15}/>Donate</a>
      {user ? <Link href="/groups">My groups</Link> : status === 'unauthenticated' && path !== '/login' && <Link href={path.startsWith('/join/') ? '/login?callbackUrl=' + encodeURIComponent(path) : '/login'}>Sign in</Link>}
    </header>
  );
}
