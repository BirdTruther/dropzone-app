'use client';
import Supporter from '@/components/Supporter';

import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import AvatarImage from '@/components/AvatarImage';
import PushNotificationToggle from '@/components/PushNotificationToggle';
import NotificationPreferences from '@/components/NotificationPreferences';

type SectionKey = 'profile' | 'password' | 'notifications' | 'delete';

export default function ProfilePage() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const user = session?.user as { name?: string | null; email?: string | null; image?: string | null } | undefined;

  const [activeSection, setActiveSection] = useState<SectionKey>('profile');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [avatar, setAvatar] = useState('');
  const [supporter, setSupporter] = useState(false);
  const [bio, setBio] = useState<string>();
  const [avatarData, setAvatarData] = useState('');
  useEffect(() => {
    if (status === 'authenticated') fetch('/api/user').then(r => {
      if (!r.ok) throw new Error();
      return r.json();
    }).then(profile => { setSupporter(profile.supporter); setBio(profile.bio ?? ''); }).catch(() => setProfileMsg({ type: 'err', text: 'Could not load bio. Refresh to retry.' }));
  }, [status]);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteMsg, setDeleteMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  useEffect(() => {
    if (user) {
      setName(user.name ?? '');
      setEmail(user.email ?? '');
      setAvatar(user.image ?? '');
    }
  }, [user?.name, user?.email, user?.image]);

  if (status === 'loading') {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}><p style={{ color: 'var(--color-text-muted)' }}>Loading...</p></div>;
  }

  async function selectPhoto(file: File) {
    setProfileMsg(null);
    if (file.size > 5 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) {
      return setProfileMsg({ type: 'err', text: 'Choose a JPG, PNG or WebP under 5 MB.' });
    }
    setProfileLoading(true);
    try {
      const bitmap = await createImageBitmap(file);
      const side = Math.min(bitmap.width, bitmap.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      canvas.getContext('2d')!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256);
      bitmap.close();
      setAvatarData(canvas.toDataURL('image/jpeg', 0.87));
      setAvatar('');
    } catch { setProfileMsg({ type: 'err', text: 'Could not read this image.' }); }
    finally { setProfileLoading(false); }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileLoading(true);
    setProfileMsg(null);
    try {
      const value = avatar.trim();
      if (value && value !== user?.image) {
        try {
          const parsed = new URL(value);
          if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error();
          const photo = new Image();
          photo.referrerPolicy = 'no-referrer';
          photo.src = value;
          await Promise.race([photo.decode(), new Promise((_, reject) => setTimeout(reject, 8000))]);
        } catch {
          return setProfileMsg({ type: 'err', text: 'Use a working HTTPS image link or upload a picture.' });
        }
      }
      const res = await fetch('/api/user', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, avatar: value, avatarData, bio }),
      });
      const data = await res.json();
      if (!res.ok) return setProfileMsg({ type: 'err', text: data.error ?? 'Could not save profile.' });
      await update({ name: data.name, email: data.email, image: data.avatar });
      setAvatarData('');
      setProfileMsg({ type: 'ok', text: 'Profile updated!' });
    } catch { setProfileMsg({ type: 'err', text: 'Could not save profile. Try again.' }); }
    finally { setProfileLoading(false); }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) return setPasswordMsg({ type: 'err', text: 'New passwords do not match' });
    if (newPassword.length < 8) return setPasswordMsg({ type: 'err', text: 'Password must be at least 8 characters' });
    setPasswordLoading(true);
    setPasswordMsg(null);
    const res = await fetch('/api/user', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    setPasswordLoading(false);
    if (!res.ok) return setPasswordMsg({ type: 'err', text: data.error ?? 'Something went wrong' });
    setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
    setPasswordMsg({ type: 'ok', text: 'Password changed successfully!' });
  }

  async function deleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setDeleteLoading(true);
    setDeleteMsg(null);
    const res = await fetch('/api/user', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: deletePassword }),
    });
    const data = await res.json();
    setDeleteLoading(false);
    if (!res.ok) return setDeleteMsg({ type: 'err', text: data.error ?? 'Something went wrong' });
    await signOut({ callbackUrl: '/login' });
  }

  const msgStyle = (type: 'ok' | 'err') => ({
    padding: '0.6rem 0.9rem',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.875rem',
    background: type === 'ok' ? 'var(--color-surface-offset)' : 'rgba(224,92,92,0.12)',
    color: type === 'ok' ? 'var(--color-accent)' : 'var(--color-danger)',
    marginTop: '0.75rem',
  } as React.CSSProperties);

  return (
    <div className="page-wrap profile-page">
      <div className="profile-heading">
        {avatarData ? <img src={avatarData} width={64} height={64} alt="New avatar" style={{ borderRadius: '50%' }}/> :
          <AvatarImage src={avatar === user?.image ? avatar : null} name={name} size={64}/>}
        <div>
          <h1>{name || 'Your Profile'}{supporter && <Supporter/>}</h1>
          <a href="/donate" style={{color:'var(--color-accent)'}}>{supporter ? 'Thanks for your support! · ' : ''}Donate to Dropzone</a>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>{email}</p>
        </div>
      </div>

      <nav className="page-tabs" aria-label="Account settings">
        {(['profile', 'password', 'notifications', 'delete'] as const).map(key => (
          <button key={key} aria-pressed={activeSection === key} onClick={() => setActiveSection(key)}>
            {{ profile: 'Profile', password: 'Password', notifications: 'Notifications', delete: 'Delete account' }[key]}
          </button>
        ))}
      </nav>

      {/* Profile Section */}
      {activeSection === 'profile' && (
        <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '0.4rem' }}>Display Name</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" required />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '0.4rem' }}>Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" required />
          </div>
          <div>
            <label htmlFor="picture">Profile picture</label>
            <input id="picture" type="file" accept="image/jpeg,image/png,image/webp" disabled={profileLoading}
              onChange={e => { const file = e.target.files?.[0]; if (file) selectPhoto(file); e.target.value = ''; }}/>
            <label htmlFor="avatar-url">Or use an HTTPS image link</label>
            <input id="avatar-url" value={avatar.startsWith('/api/user/avatar?') ? '' : avatar} onChange={e => { setAvatarData(''); setAvatar(e.target.value); }} placeholder="https://…"/>
            {(avatar || avatarData) && <button type="button" className="btn btn-ghost" onClick={() => { setAvatarData(''); setAvatar(''); }}>Remove picture</button>}
          </div>
          <div>
            <label htmlFor="bio">Bio · visible to group members</label>
            <textarea id="bio" rows={3} maxLength={240} disabled={bio === undefined} value={bio ?? ''} onChange={e => setBio(e.target.value)}/>
          </div>
          {profileMsg && <div style={msgStyle(profileMsg.type)}>{profileMsg.text}</div>}
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.25rem' }}>
            <button type="submit" className="btn btn-primary" disabled={profileLoading}>
              {profileLoading ? 'Saving...' : 'Save Changes'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => signOut({ callbackUrl: '/login' })}>Sign Out</button>
          </div>
        </form>
      )}

      {/* Password Section */}
      {activeSection === 'password' && (
        <form onSubmit={savePassword} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '0.4rem' }}>Current Password</label>
            <input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="••••••••" required />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '0.4rem' }}>New Password</label>
            <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Min 8 characters" required />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '0.4rem' }}>Confirm New Password</label>
            <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="••••••••" required />
          </div>
          {passwordMsg && <div style={msgStyle(passwordMsg.type)}>{passwordMsg.text}</div>}
          <button type="submit" className="btn btn-primary" style={{ marginTop: '0.25rem' }} disabled={passwordLoading}>
            {passwordLoading ? 'Updating...' : 'Change Password'}
          </button>
        </form>
      )}

      {/* Notifications Section */}
      {activeSection === 'notifications' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <p style={{ fontSize: '0.78rem', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--color-text-muted)', marginBottom: '0.25rem' }}>
            This device
          </p>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '0.5rem' }}>
            Enable push notifications to get alerted even when dropzone isn't open.
          </p>
          <PushNotificationToggle />
          <NotificationPreferences />
        </div>
      )}

      {/* Delete Account Section */}
      {activeSection === 'delete' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="card" style={{ borderColor: 'rgba(224,92,92,0.3)' }}>
            <p style={{ fontWeight: 600, color: 'var(--color-danger)', marginBottom: '0.5rem' }}>Delete account</p>
            <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>
              This will permanently delete your account, all your posts, reactions, and group memberships. This cannot be undone.
            </p>
          </div>
          {!deleteConfirm ? (
            <button className="btn btn-ghost" style={{ borderColor: 'rgba(224,92,92,0.4)', color: 'var(--color-danger)' }} onClick={() => setDeleteConfirm(true)}>
              I want to delete my account
            </button>
          ) : (
            <form onSubmit={deleteAccount} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '0.4rem' }}>Confirm your password to continue</label>
                <input type="password" value={deletePassword} onChange={e => setDeletePassword(e.target.value)} placeholder="••••••••" required />
              </div>
              {deleteMsg && <div style={msgStyle(deleteMsg.type)}>{deleteMsg.text}</div>}
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button type="submit" className="btn" style={{ background: 'var(--color-danger)', color: '#fff' }} disabled={deleteLoading}>
                  {deleteLoading ? 'Deleting...' : 'Permanently Delete'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => { setDeleteConfirm(false); setDeletePassword(''); }}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
