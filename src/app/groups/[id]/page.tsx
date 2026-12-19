'use client';
import AvatarImage from '@/components/AvatarImage';
import { useEffect, useState, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import ChangelogButton from '@/components/ChangelogModal';
import { groupsChanged, readGroupData, useGroupRevision } from '@/lib/groupChanges';
import Link from 'next/link';
import Image from 'next/image';
import PostEmbed from '@/components/PostEmbed';
import UploadedVideo from '@/components/UploadedVideo';
import PullToRefresh from '@/components/PullToRefresh';
import CommentThread from '@/components/CommentThread';
import Lightbox from '@/components/Lightbox';
import { getEmbed, embedLabels } from '@/lib/embed';
import { timeAgo, isoDate, fullDate } from '@/lib/timeAgo';

import { useFeed, filters, type Author, type Reaction, type Post } from './useFeed';
import { Bookmark, Check, Copy, Globe, Link2, Lock, Paperclip, Pencil, Search, Send, Settings, SmilePlus, Trash2, Users, X } from 'lucide-react';
import './feed.css';

interface GroupData { id: string; name: string; emoji: string; inviteCode: string; joinCode?: string; description?: string; role?: string; openInvite?: boolean; isPublic?: boolean; }
interface Member { bio?: string; id: string; name: string; avatar?: string; email: string; role: string; joinedAt: string; }

const REACTION_OPTIONS = ['❤️', '😂', '🔥', '👀', '😮', '👍'];
const EMOJI_OPTIONS = ['🔗','🎮','🎵','🎬','📚','💡','🏆','🌍','🍕','😂','🔥','💬','📸','🎨','⚽','🐦','🚀','🛠️','💎','🌙'];

const ALLOWED_UPLOAD_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'image/jxr', 'image/vnd.ms-photo',
  'video/mp4', 'video/quicktime', 'video/webm', 'video/x-msvideo',
  'video/x-matroska', 'video/mpeg', 'video/3gpp',
]);

function extFor(mime: string): string {
  if (mime === 'image/vnd.ms-photo') return 'jxr';
  return mime.split('/')[1] ?? 'bin';
}

function avatarColor(name: string) {
  const colors = ['#5b6af7','#e05c9a','#f97316','#22c55e','#06b6d4','#a855f7','#eab308','#ef4444'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

function AuthorAvatar({ author }: { author: Author }) {
  const [imgFailed, setImgFailed] = useState(false);
  const initial = (author.name ?? '?')[0].toUpperCase();
  const bg = avatarColor(author.name ?? '');
  if (author.avatar && !imgFailed) {
    return <img src={author.avatar} alt={author.name} onError={() => setImgFailed(true)}
      style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, border: '1.5px solid var(--color-border)' }} />;
  }
  return <div style={{ width: 28, height: 28, borderRadius: '50%', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700, color: '#fff', flexShrink: 0, border: '1.5px solid var(--color-border)' }}>{initial}</div>;
}

const ROLE_BADGE: Record<string, React.CSSProperties> = {
  owner: { background: 'rgba(234,179,8,0.15)', color: '#ca8a04', border: '1px solid rgba(234,179,8,0.3)' },
  admin: { background: 'rgba(65,224,213,0.12)', color: 'var(--color-accent, #5b6af7)', border: '1px solid rgba(91,106,247,0.3)' },
  member: { background: 'var(--color-surface-2)', color: 'var(--color-text-muted)', border: '1px solid var(--color-border)' },
};

function ReactionBreakdown({ reactions, onClose }: { reactions: Reaction[]; onClose: () => void }) {
  const byEmoji: Record<string, string[]> = {};
  reactions.forEach(r => {
    if (!byEmoji[r.emoji]) byEmoji[r.emoji] = [];
    byEmoji[r.emoji].push(r.userName ?? 'Someone');
  });

  return (
    <div onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 150, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
      <div onClick={e => e.stopPropagation()}
        style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-xl)', padding: '1.25rem', minWidth: 260, maxWidth: 360, width: '90vw', boxShadow: '0 12px 40px rgba(0,0,0,0.3)', animation: 'lbZoomIn 0.18s cubic-bezier(0.16,1,0.3,1)' }}>
        <style>{`@keyframes lbZoomIn { from { transform: scale(0.92); opacity: 0; } to { transform: scale(1); opacity: 1; } }`}</style>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
          <h3 style={{ fontWeight: 700, fontSize: '0.95rem' }}>Reactions</h3>
          <button onClick={onClose} style={{ color: 'var(--color-text-muted)', fontSize: '1.1rem', lineHeight: 1 }}>✕</button>
        </div>
        {Object.entries(byEmoji).map(([emoji, names]) => (
          <div key={emoji} style={{ marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.25rem' }}>
              <span style={{ fontSize: '1.1rem' }}>{emoji}</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>{names.length}</span>
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', paddingLeft: '1.75rem' }}>
              {names.slice(0, 8).join(', ')}{names.length > 8 ? ` +${names.length - 8} more` : ''}
            </div>
          </div>
        ))}
        {reactions.length === 0 && <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', textAlign: 'center', padding: '0.5rem 0' }}>No reactions yet.</p>}
      </div>
    </div>
  );
}

export default function GroupPage() {
  const groupId = useParams().id as string;
  return <GroupFeed key={groupId} groupId={groupId} />;
}

function GroupFeed({ groupId }: { groupId: string }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const sessionUser = (session?.user as any);
  const userId = sessionUser?.id;
  const userName: string = sessionUser?.name ?? 'You';
  const userAvatar: string | undefined = sessionUser?.image ?? undefined;

  const [group, setGroup] = useState<GroupData | null>(null);
  const revision = useGroupRevision();
  const [groups, setGroups] = useState<GroupData[]>([]);
  const [showSearch, setShowSearch] = useState(false);
  const [picker, setPicker] = useState<string | null>(null);
  const [postError, setPostError] = useState('');
  const [groupError, setGroupError] = useState(false);
  const { posts, setPosts, loadPosts, published, ready, error, loadMoreRef, loadingMore,
    hasMorePosts, loadMorePosts, filter, setFilter, search, setSearch, toggleSave } = useFeed(groupId, group ? userId : undefined);
  const [editing, setEditing] = useState<Post | null>(null);
  const [updating, setUpdating] = useState(false);
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [posting, setPosting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [sharedId, setSharedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pasteToast, setPasteToast] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const dragDepthRef = useRef(0);

  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [reactionPopupPostId, setReactionPopupPostId] = useState<string | null>(null);

  const [showEdit, setShowEdit] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmoji, setEditEmoji] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editOpenInvite, setEditOpenInvite] = useState(false);
  const [editIsPublic, setEditIsPublic] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [editMsg, setEditMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [showMembers, setShowMembers] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [removingMember, setRemovingMember] = useState<string | null>(null);
  const [addQuery, setAddQuery] = useState('');
  const [addResults, setAddResults] = useState<{ id: string; name: string; avatar?: string }[]>([]);
  const [addLoading, setAddLoading] = useState(false);
  const [addingMember, setAddingMember] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
    if (status !== 'authenticated') return;
    const controller = new AbortController();
    readGroupData('/api/groups', { signal: controller.signal })
      .then(r => {
        if (!r.ok) throw new Error();
        return r.json();
      }).then((gs: GroupData[]) => {
        const current = gs.find(g => g.id === groupId);
        if (!current) return router.push('/groups');
        setGroupError(false);
        setGroups(gs);
        setGroup(current);
      }).catch(() => { if (!controller.signal.aborted) setGroupError(true); });
    return () => controller.abort();
  }, [status, groupId, router, revision]);

  // ── Clipboard paste handler ──────────────────────────────────────────────
  useEffect(() => {
    function handlePaste(e: ClipboardEvent) {
      if (uploading || posting) return;
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind !== 'file') continue;
        const file = item.getAsFile();
        if (!file || !ALLOWED_UPLOAD_TYPES.has(file.type)) continue;

        // A file can't be inserted into a text field, so grab it even when
        // focus is inside an input — text paste is never hijacked.
        const isVideo = file.type.startsWith('video');
        const namedFile = new File([file], `pasted-${isVideo ? 'video' : 'image'}.${extFor(file.type)}`, { type: file.type });
        setUploadFile(namedFile);
        setPasteToast(`📋 ${isVideo ? 'Video' : 'Image'} pasted! (${(namedFile.size / 1024).toFixed(0)} KB)`);
        setTimeout(() => setPasteToast(null), 3000);
        e.preventDefault();
        break;
      }
    }

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [uploading, posting]);
  // ────────────────────────────────────────────────────────────────────────

  // ── Drag & drop handler ─────────────────────────────────────────────────
  function handleDragEnter(e: React.DragEvent) {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setDragOver(true);
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragOver(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    dragDepthRef.current = 0;
    setDragOver(false);

    if (uploading || posting) return;
    const files = Array.from(e.dataTransfer.files ?? []);
    const file = files.find(f => ALLOWED_UPLOAD_TYPES.has(f.type));
    if (file) {
      const isVideo = file.type.startsWith('video');
      setUploadFile(file);
      setPasteToast(`📎 ${isVideo ? 'Video' : 'Image'} dropped! (${(file.size / 1024 / 1024).toFixed(1)} MB)`);
      setTimeout(() => setPasteToast(null), 3000);
    } else if (files.length > 0) {
      setPasteToast('⚠️ Unsupported file type');
      setTimeout(() => setPasteToast(null), 3000);
    }
  }
  // ────────────────────────────────────────────────────────────────────────

  function openEdit() {
    if (!group) return;
    setEditName(group.name); setEditEmoji(group.emoji);
    setEditDesc(group.description ?? ''); setEditOpenInvite(group.openInvite ?? false);
    setEditIsPublic(group.isPublic ?? false);
    setEditMsg(null); setShowEdit(true);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault(); setEditLoading(true); setEditMsg(null);
    const res = await fetch(`/api/groups/${groupId}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editName, emoji: editEmoji, description: editDesc, openInvite: editOpenInvite, isPublic: editIsPublic }),
    });
    const data = await res.json(); setEditLoading(false);
    if (!res.ok) return setEditMsg({ type: 'err', text: data.error ?? 'Something went wrong' });
    groupsChanged();
    setGroup(prev => prev ? { ...prev, name: data.name, emoji: data.emoji, description: data.description, openInvite: data.openInvite, isPublic: data.isPublic } : prev);
    setEditMsg({ type: 'ok', text: 'Group updated!' });
    setTimeout(() => setShowEdit(false), 800);
  }

  async function openMembers() {
    setShowMembers(true);
    if (members.length > 0) return;
    setMembersLoading(true);
    const res = await fetch(`/api/groups/${groupId}/members`);
    if (res.ok) setMembers(await res.json());
    setMembersLoading(false);
  }

  async function removeMember(targetId: string) {
    setRemovingMember(targetId);
    const res = await fetch(`/api/groups/${groupId}/members`, {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: targetId }),
    });
    if (res.ok) setMembers(prev => prev.filter(m => m.id !== targetId));
    setRemovingMember(null);
  }

  async function leaveGroup() {
    const isSoleMember = isOwner && members.length <= 1;
    const message = isSoleMember
      ? 'You\'re the only member left — leaving will permanently delete this group and everything in it. Continue?'
      : isOwner
        ? 'Leaving will hand ownership to the next-longest member of this group. Continue?'
        : 'Leave this group? You\'ll need a new invite to rejoin.';
    if (!confirm(message)) return;

    setLeaving(true);
    const res = await fetch(`/api/groups/${groupId}/leave`, { method: 'POST' });
    setLeaving(false);
    if (res.ok) {
      groupsChanged();
      router.push('/groups');
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.error ?? 'Failed to leave group');
    }
  }

  async function searchUsers(q: string) {
    setAddQuery(q);
    if (!q.trim()) { setAddResults([]); return; }
    setAddLoading(true);
    const res = await fetch(`/api/groups/${groupId}/invite?q=${encodeURIComponent(q.trim())}`);
    if (res.ok) setAddResults(await res.json());
    setAddLoading(false);
  }

  async function addMember(targetId: string) {
    setAddingMember(targetId);
    const res = await fetch(`/api/groups/${groupId}/members`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: targetId }),
    });
    if (res.ok) {
      setAddQuery('');
      setAddResults([]);
      setMembersLoading(true);
      const mres = await fetch(`/api/groups/${groupId}/members`);
      if (mres.ok) setMembers(await mres.json());
      setMembersLoading(false);
    }
    setAddingMember(null);
  }

  async function saveEditPost(event: React.FormEvent) {
    event.preventDefault();
    if (!editing || updating) return;
    setUpdating(true);
    try {
      const res = await fetch('/api/posts/' + editing.id, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: editing.url, note: editing.note ?? '' }),
      });
      const data = await res.json();
      if (!res.ok) return alert(data.error || 'Could not save changes.');
      setPosts(prev => prev.map(p => p.id === editing.id ? { ...p, ...data } : p));
      setEditing(null);
      if (search || filter !== 'All drops') loadPosts();
    } catch { alert('Could not save changes. Try again.'); }
    finally { setUpdating(false); }
  }

  const isLink = /^https?:\/\//i.test(url.trim());
  async function submitPost(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim() || posting || uploading) return;
    setPosting(true);
    setPostError('');
    try {
      const trimmedUrl = isLink ? url.trim() : '';
      const res = await fetch(`/api/groups/${groupId}/posts`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmedUrl, note: isLink ? note.trim() : [url.trim(), note.trim()].filter(Boolean).join('\n') }),
      });
      if (res.ok) {
        const post = await res.json();
        published(post);
        setUrl('');
        setNote('');

        // POV links expire, so start caching immediately.
        if (getEmbed(trimmedUrl).type === 'pov-video') {
          fetch('/api/fetch-pov', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: trimmedUrl }),
          }).catch(() => { /* background — errors are handled by the embed component */ });
        }
      } else setPostError((await res.json()).error || 'Could not share this drop.');
    } catch {
      setPostError('Connection lost. Your draft is still here.');
    } finally {
      setPosting(false);
    }
  }

  function submitUpload() {
    if (!uploadFile || uploading || posting) return;
    setPostError('');
    setUploading(true);
    setUploadProgress(0);

    const fd = new FormData();
    fd.append('file', uploadFile);
    if (note.trim()) fd.append('note', note.trim());

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/groups/${groupId}/upload`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        setUploadProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      setUploading(false);
      setUploadProgress(0);
      if (xhr.status === 201) {
        try {
          const post = JSON.parse(xhr.responseText);
          published(post);
          setUploadFile(null);
          setUrl('');
          setNote('');
        } catch {
          alert('Upload succeeded but response was unreadable.');
        }
      } else {
        try {
          const d = JSON.parse(xhr.responseText);
          alert(d.error ?? 'Upload failed');
        } catch {
          alert('Upload failed');
        }
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setUploadProgress(0);
      alert('Upload failed — network error');
    };

    xhr.send(fd);
  }

  async function deletePost(postId: string) {
    if (!confirm('Delete this post? This cannot be undone.')) return;
    setDeletingId(postId);
    const res = await fetch(`/api/posts/${postId}`, { method: 'DELETE' });
    if (res.ok) {
      setPosts(prev => prev.filter(p => p.id !== postId));
    }
    else { const d = await res.json(); alert(d.error ?? 'Could not delete post'); }
    setDeletingId(null);
  }

  async function sharePost(postId: string) {
    setSharingId(postId);
    const res = await fetch('/api/share', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postId }),
    });
    if (res.ok) {
      const { url: shareUrl } = await res.json();
      await navigator.clipboard.writeText(shareUrl);
      setSharedId(postId);
      setTimeout(() => setSharedId(null), 2500);
    }
    setSharingId(null);
  }

  async function toggleReaction(postId: string, emoji: string) {
    const res = await fetch(`/api/posts/${postId}/reactions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emoji }),
    });
    if (!res.ok) return;
    const change = await res.json();
    setPosts(previous => previous.map(post => {
      if (post.id !== postId) return post;
      const other = post.reactions.filter(r => r.userId !== userId || r.emoji !== emoji);
      return { ...post, reactions: change.removed ? other : [...other, change] };
    }));
  }

  function copyInvite() {
    if (group) {
      navigator.clipboard.writeText(`${window.location.origin}/join/${group.inviteCode}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function copyCode() {
    if (group?.joinCode) {
      navigator.clipboard.writeText(group.joinCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  }

  if (groupError) return <button className="btn btn-ghost" onClick={() => location.reload()}>Could not load groups. Retry</button>;
  if (status === 'loading' || !group) return <div style={{ padding: '2rem', color: 'var(--color-text-muted)' }}>Loading...</div>;

  const isOwner = group.role === 'owner';
  const canEdit = isOwner || group.role === 'admin';
  const canInvite = isOwner || (group.openInvite ?? false);

  return (
    <PullToRefresh onRefresh={loadPosts}>
    <div className="drop-feed"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}>

      {/* Drag & drop overlay */}
      {dragOver && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(3px)', pointerEvents: 'none' }}>
          <div className="card" style={{ padding: '2rem 3rem', textAlign: 'center', border: '2px dashed var(--color-accent, #5b6af7)' }}>
            <p style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📎</p>
            <p style={{ fontWeight: 700, fontSize: '1rem' }}>Drop to upload</p>
            <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Images &amp; video</p>
          </div>
        </div>
      )}

      {/* Paste toast notification */}
      {pasteToast && (
        <div style={{
          position: 'fixed', bottom: '1.5rem', left: '50%', transform: 'translateX(-50%)',
          background: 'var(--color-surface)', border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-full)', padding: '0.5rem 1.1rem',
          fontSize: '0.85rem', fontWeight: 600, zIndex: 200,
          boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
          animation: 'fadeInUp 0.2s cubic-bezier(0.16,1,0.3,1)',
        }}>
          <style>{`@keyframes fadeInUp { from { opacity:0; transform:translateX(-50%) translateY(8px); } to { opacity:1; transform:translateX(-50%) translateY(0); } }`}</style>
          {pasteToast}
        </div>
      )}

      {lightboxSrc && <Lightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />}

      {reactionPopupPostId && (() => {
        const post = posts.find(p => p.id === reactionPopupPostId);
        if (!post) return null;
        return <ReactionBreakdown reactions={post.reactions} onClose={() => setReactionPopupPostId(null)} />;
      })()}

      {/* Edit Modal */}
      {showEdit && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
          onClick={e => { if (e.target === e.currentTarget) setShowEdit(false); }}>
          <div className="card" style={{ width: '100%', maxWidth: 440, maxHeight: '90dvh', overflowY: 'auto', padding: '1.5rem', margin: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 style={{ fontWeight: 700, fontSize: '1rem' }}>Edit Group</h3>
              <button aria-label="Close group settings" onClick={() => setShowEdit(false)} style={{ color: 'var(--color-text-muted)', fontSize: '1.2rem' }}>✕</button>
            </div>
            <form onSubmit={saveEdit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '0.4rem' }}>Group Name</label>
                <input value={editName} onChange={e => setEditName(e.target.value)} placeholder="Group name" required />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '0.4rem' }}>Icon</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.5rem' }}>
                  {EMOJI_OPTIONS.map(em => (
                    <button key={em} type="button" onClick={() => setEditEmoji(em)}
                      style={{ width: 38, height: 38, fontSize: '1.2rem', borderRadius: 'var(--radius-sm)', border: `2px solid ${editEmoji === em ? 'var(--color-accent)' : 'var(--color-border)'}`, background: editEmoji === em ? 'var(--accent-soft)' : 'var(--color-surface-2)', cursor: 'pointer', transition: 'all 0.12s' }}>{em}</button>
                  ))}
                </div>
                <input value={editEmoji} onChange={e => setEditEmoji(e.target.value)} placeholder="Or type any emoji" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '0.4rem' }}>Description <span style={{ opacity: 0.5 }}>(optional)</span></label>
                <input value={editDesc} onChange={e => setEditDesc(e.target.value)} placeholder="What's this group about?" />
              </div>
              {isOwner && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                  <input type="checkbox" checked={editOpenInvite} onChange={e => setEditOpenInvite(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--color-accent, #5b6af7)', cursor: 'pointer' }} />
                  <span>Allow any member to invite others</span>
                </label>
              )}
              {isOwner && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                  <input type="checkbox" checked={editIsPublic} onChange={e => setEditIsPublic(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--color-accent, #5b6af7)', cursor: 'pointer' }} />
                  <span>Public group — any member can find and join it</span>
                </label>
              )}
              {editMsg && (
                <div style={{ padding: '0.6rem 0.9rem', borderRadius: 'var(--radius-sm)', fontSize: '0.875rem', background: editMsg.type === 'ok' ? 'var(--accent-soft)' : 'rgba(224,92,92,0.12)', color: editMsg.type === 'ok' ? 'var(--color-accent)' : 'var(--color-danger)' }}>
                  {editMsg.text}
                </div>
              )}
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button type="submit" className="btn btn-primary" disabled={editLoading}>{editLoading ? 'Saving...' : 'Save Changes'}</button>
                <button type="button" className="btn btn-ghost" onClick={() => setShowEdit(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Members Modal */}
      {showMembers && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', padding: '1rem' }}
          onClick={e => { if (e.target === e.currentTarget) setShowMembers(false); }}>
          <div style={{ width: '100%', maxWidth: 480, background: 'var(--color-surface)', borderRadius: 'var(--radius-xl) var(--radius-xl) var(--radius-lg) var(--radius-lg)', border: '1px solid var(--color-border)', overflow: 'hidden', maxHeight: '70vh', display: 'flex', flexDirection: 'column', animation: 'slideUp 0.2s cubic-bezier(0.16,1,0.3,1)' }}>
            <style>{`@keyframes slideUp { from { transform: translateY(24px); opacity: 0; } to { transform: none; opacity: 1; } }`}</style>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', borderBottom: '1px solid var(--color-border)' }}>
              <div>
                <h3 style={{ fontWeight: 700, fontSize: '1rem' }}>Members</h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{members.length} {members.length === 1 ? 'person' : 'people'} in this group</p>
              </div>
              <button aria-label="Close members" onClick={() => setShowMembers(false)} style={{ color: 'var(--color-text-muted)', fontSize: '1.2rem', lineHeight: 1, padding: '0.25rem' }}>✕</button>
            </div>
            <div style={{ overflowY: 'auto', padding: '0.75rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {membersLoading && <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', padding: '1rem 0', textAlign: 'center' }}>Loading...</p>}
              {members.map(m => (
                <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.5rem', borderRadius: 'var(--radius-sm)' }}>
                  {m.avatar
                    ? <AvatarImage src={m.avatar} name={m.name} size={34}/>
                    : <div style={{ width: 34, height: 34, borderRadius: '50%', background: avatarColor(m.name), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 700, color: '#fff', flexShrink: 0 }}>{m.name[0].toUpperCase()}</div>
                  }
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{m.name}{m.id === userId && <span style={{ fontWeight: 400, color: 'var(--color-text-muted)', fontSize: '0.8rem' }}> (you)</span>}</div>
                    {m.bio && <p style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>{m.bio}</p>}
                    <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>Joined {new Date(m.joinedAt).toLocaleDateString()}</div>
                  </div>
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: 'var(--radius-full)', textTransform: 'capitalize', ...ROLE_BADGE[m.role] ?? ROLE_BADGE.member }}>
                    {m.role}
                  </span>
                  {isOwner && m.id !== userId && (
                    <button onClick={() => removeMember(m.id)} disabled={removingMember === m.id}
                      style={{ fontSize: '0.75rem', padding: '0.25rem 0.55rem', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(224,92,92,0.3)', background: 'rgba(224,92,92,0.08)', color: 'var(--color-danger, #e05c5c)', cursor: 'pointer', flexShrink: 0 }}>
                      {removingMember === m.id ? '...' : 'Remove'}
                    </button>
                  )}
                </div>
              ))}
              {canEdit && (
                <div style={{ borderTop: '1px solid var(--color-border)', marginTop: '0.5rem', paddingTop: '0.75rem' }}>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '0.4rem' }}>Add a member by name</label>
                  <input
                    placeholder="Search users…"
                    value={addQuery}
                    onChange={e => searchUsers(e.target.value)}
                    style={{ width: '100%' }}
                  />
                  {addLoading && <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '0.5rem' }}>Searching…</p>}
                  {addResults.length > 0 && (
                    <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      {addResults.map(u => (
                        <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.35rem 0.5rem', borderRadius: 'var(--radius-sm)', background: 'var(--color-surface-2)' }}>
                          {u.avatar
                            ? <AvatarImage src={u.avatar} name={u.name} size={26}/>
                            : <div style={{ width: 26, height: 26, borderRadius: '50%', background: avatarColor(u.name), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700, color: '#fff', flexShrink: 0 }}>{u.name[0].toUpperCase()}</div>
                          }
                          <span style={{ flex: 1, fontSize: '0.875rem' }}>{u.name}</span>
                          <button className="btn btn-ghost" onClick={() => addMember(u.id)} disabled={addingMember === u.id} style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem' }}>
                            {addingMember === u.id ? '...' : 'Add'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {!addLoading && addQuery.trim() && addResults.length === 0 && (
                    <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '0.5rem' }}>No matches — everyone who can be added is already here.</p>
                  )}
                </div>
              )}
              <div style={{ borderTop: '1px solid var(--color-border)', marginTop: '0.5rem', paddingTop: '0.75rem' }}>
                <button onClick={leaveGroup} disabled={leaving}
                  style={{ width: '100%', fontSize: '0.8rem', padding: '0.5rem', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(224,92,92,0.3)', background: 'rgba(224,92,92,0.08)', color: 'var(--color-danger, #e05c5c)', cursor: 'pointer' }}>
                  {leaving ? 'Leaving…' : isOwner && members.length <= 1 ? 'Delete Group' : 'Leave Group'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <aside className="group-rail">
        <div className="rail-label">Your groups</div>
        {groups.map(g => (
          <Link key={g.id} href={'/groups/' + g.id} aria-current={groupId === g.id ? 'page' : undefined}>
            <span>{g.id === groupId ? group.emoji : g.emoji}</span>
            <span>{g.id === groupId ? group.name : g.name}</span>
          </Link>
        ))}
        <ChangelogButton/>
        <Link className="rail-profile" href="/profile"><AuthorAvatar author={{ id: userId, name: userName, avatar: userAvatar }}/>{userName}<Settings size={17}/></Link>
      </aside>

      <div className="feed-heading">
        <div className="feed-title">
          {group.isPublic ? <Globe size={18} aria-label="Public"/> : <Lock size={17} aria-label="Private"/>}
          <h1>{group.name}</h1>
          <ChangelogButton/>
          <button title="Search drops" aria-expanded={showSearch} onClick={() => { setShowSearch(!showSearch); setSearch(''); }}>
            {showSearch ? <X/> : <Search/>}
          </button>
          <button title="Members" onClick={openMembers}><Users/></button>
          {canEdit && <button title="Edit group" onClick={openEdit}><Settings/></button>}
        </div>
        {group.description && <p>{group.description}</p>}
        {canInvite && <div className="invite-actions">
          <button onClick={copyInvite}><Link2 size={15}/>{copied ? 'Copied!' : 'Copy invite'}</button>
          {group.joinCode && <button onClick={copyCode} title="Copy short invite code"><Copy size={13}/>{copiedCode ? 'Copied!' : group.joinCode}</button>}
        </div>}
        {showSearch && <input autoFocus type="search" placeholder="Search notes, titles, links or people" aria-label="Search drops" value={search} onChange={e => setSearch(e.target.value)}/>}
        <nav className="feed-filters" aria-label="Filter drops">
          {filters.map(f => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>)}
        </nav>
      </div>
      {filter === 'Saved' && <p className="feed-status">Saved to your account in this group.</p>}
      {error && <button className="btn btn-ghost" onClick={loadPosts}>Couldn’t load drops. Retry</button>}

      <form className="drop-composer" onSubmit={e => {
        e.preventDefault();
        if (uploadFile) submitUpload();
        else submitPost(e);
      }}>
        {postError && <p role="alert">{postError}</p>}
        {(uploadFile || isLink || note) && <input aria-label="Optional note" placeholder="Add a note (optional)" value={note} onChange={e => setNote(e.target.value)} disabled={posting || uploading}/>}
        <div className="compose-row">
          {uploadFile ? <>
            <button type="button" title="Remove attachment" onClick={() => setUploadFile(null)} disabled={uploading}><X/></button>
            <span>{uploadFile.name}</span>
            {uploading && <small>{uploadProgress === 100 ? 'Processing…' : uploadProgress + '%'}</small>}
          </> : <>
            <button type="button" title="Attach an image or video" disabled={posting} onClick={() => fileInputRef.current?.click()}><Paperclip/></button>
            <input type="text" maxLength={4000} aria-label="Write a drop or paste a link" placeholder="Write a drop or paste a link…" value={url} disabled={posting} onChange={e => { setUrl(e.target.value); setPostError(''); }} required/>
          </>}
          <button title="Share drop" type="submit" disabled={posting || uploading || (!uploadFile && !url.trim())}>{posting ? 'Sending…' : <Send/>}</button>
        </div>
        <input ref={fileInputRef} type="file" hidden
          accept="video/mp4,video/quicktime,video/webm,video/x-msvideo,video/x-matroska,video/mpeg,video/3gpp,image/jpeg,image/png,image/gif,image/webp,image/jxr,image/vnd.ms-photo,.jxr"
          onChange={e => { const f = e.target.files?.[0]; if (f) setUploadFile(f); e.target.value = ''; }}/>
      </form>

      {!ready && !error && <p className="feed-status">Loading drops…</p>}
      {ready && posts.length === 0 && !error && (
        <div className="feed-empty">
          {filter !== 'All drops' || search ? <>
            <h2>No matching drops</h2>
            <button onClick={() => { setSearch(''); setFilter('All drops'); }}>Show all drops</button>
          </> : <>
            <h2>Start the conversation</h2>
            <p>Write a message, paste a link or drop a photo or clip here.</p>
            {canInvite && <button onClick={copyInvite}>{copied ? 'Invite copied!' : 'Invite a friend'}</button>}
          </>}
        </div>
      )}
      {ready && posts.length > 0 && (
        <div>
          {posts.map(post => {
            const myReactions = new Set(post.reactions.filter(r => r.userId === userId).map(r => r.emoji));
            const reactionCounts: Record<string, number> = {};
            post.reactions.forEach(r => { reactionCounts[r.emoji] = (reactionCounts[r.emoji] ?? 0) + 1; });
            const embed = getEmbed(post.url);
            const hasEmbed = embed.type !== 'none';
            const isMyPost = post.author.id === userId;
            const totalReactions = post.reactions.length;
            return (
              <article key={post.id} className="drop-row" aria-busy={deletingId === post.id}>
                <div className="drop-avatar"><AuthorAvatar author={post.author} /></div>
                <div className="drop-meta">
                  <strong>{post.author.name}</strong>
                  <time dateTime={isoDate(post.createdAt)} title={fullDate(post.createdAt)}>{timeAgo(post.createdAt)}</time>
                  <div className="drop-tools">
                    <button title="Add reaction" aria-expanded={picker === post.id} onClick={() => setPicker(picker === post.id ? null : post.id)}><SmilePlus/></button>
                    <button title="Save drop" aria-pressed={!!post.saved} onClick={() => toggleSave(post.id)}><Bookmark fill={!!post.saved ? 'currentColor' : 'none'}/></button>
                    <button title="Copy share link" disabled={sharingId === post.id} onClick={() => sharePost(post.id)}>{sharedId === post.id ? <Check/> : <Link2/>}</button>
                    {isMyPost && <button title="Edit post" onClick={() => setEditing(post)}><Pencil/></button>}
                    {isMyPost && <button title="Delete post" onClick={() => deletePost(post.id)} disabled={deletingId === post.id}><Trash2/></button>}
                  </div>
                </div>
                {editing?.id === post.id ? (
                  <form className="edit-drop" onSubmit={saveEditPost}>
                    {!!post.url && <input type="url" aria-label="Edit link" value={editing.url} onChange={e => setEditing({ ...editing, url: e.target.value })}/>}
                    <textarea aria-label="Edit text" maxLength={4000} rows={3} value={editing.note ?? ''} onChange={e => setEditing({ ...editing, note: e.target.value })}/>
                    <button className="btn btn-primary" disabled={updating}>Save changes</button>
                    <button type="button" className="btn btn-ghost" disabled={updating} onClick={() => setEditing(null)}>Cancel</button>
                  </form>
                ) : post.note && <p className="drop-note">{post.note}</p>}
                <div className="drop-media">
                  {/* Uploaded video — uses UploadedVideo which handles processing/error/ready states */}
                  {post.uploadType === 'video' && post.uploadUrl && (
                    <UploadedVideo
                      postId={post.id}
                      groupId={groupId}
                      initialStatus={post.uploadStatus}
                      uploadUrl={post.uploadUrl}
                    />
                  )}

                  {post.uploadType === 'image' && post.uploadUrl && (
                    <img
                      src={post.uploadUrl}
                      alt="uploaded"
                      loading="lazy"
                      decoding="async"
                      onClick={() => setLightboxSrc(post.uploadUrl!)}
                      style={{
                        width: '100%',
                        borderRadius: 8,
                        maxHeight: 365,
                        objectFit: 'contain',
                        objectPosition: 'left',
                        marginBottom: '0.5rem',
                        cursor: 'zoom-in',
                      }}
                    />
                  )}

                  {!post.uploadUrl && post.url && (
                    hasEmbed ? <PostEmbed key={post.url} url={post.url} preview={{ title: post.title, description: post.description, image: post.image, siteName: post.siteName }} /> : (
                      <a className="drop-link" href={post.url} target="_blank" rel="noopener noreferrer">
                        {post.image && <Image src={post.image} alt="" width={60} height={60} loading="lazy" unoptimized />}
                        <div>
                          <strong>{post.title || post.url}</strong>
                          <p>{post.siteName || post.url}</p>
                          {post.description && <p>{post.description}</p>}
                        </div>
                      </a>
                    )
                  )}

                  {hasEmbed && post.url && (
                    <a href={post.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'block', marginBottom: '0.4rem' }}>
                      ↗ Open on {embedLabels[embed.type]}
                    </a>
                  )}

                </div>
                <div className="drop-reactions">
                  {REACTION_OPTIONS.filter(emoji => reactionCounts[emoji] || picker === post.id).map(emoji => (
                    <button key={emoji} onClick={() => { setPicker(null); toggleReaction(post.id, emoji); }}
                      style={{ padding: '0.25rem 0.55rem', borderRadius: 20, fontSize: '0.85rem', border: `1px solid ${myReactions.has(emoji) ? 'var(--color-accent)' : 'var(--color-border)'}`, background: myReactions.has(emoji) ? 'var(--accent-soft)' : 'transparent', color: 'var(--color-text)', transition: 'all 0.12s', cursor: 'pointer' }}>
                      {emoji}{reactionCounts[emoji] ? ` ${reactionCounts[emoji]}` : ''}
                    </button>
                  ))}
                  {totalReactions > 0 && (
                    <button
                      onClick={() => setReactionPopupPostId(post.id)}
                      title="See who reacted"
                      style={{ marginLeft: '0.2rem', fontSize: '0.72rem', color: 'var(--color-text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: '0.2rem 0.3rem', borderRadius: 4, transition: 'color 0.12s' }}
                      onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text)')}
                      onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
                    >
                      {totalReactions} reaction{totalReactions !== 1 ? 's' : ''} ›
                    </button>
                  )}
                </div>

                <CommentThread
                  postId={post.id}
                  groupId={groupId}
                  currentUserId={userId}
                  currentUserName={userName}
                  currentUserAvatar={userAvatar}
                  postAuthorId={post.author.id}
                  userRole={group.role}
                  preview={post.comments}
                  initialCount={post._count?.comments ?? 0}
                />
              </article>
            );
          })}
          {hasMorePosts && (
            <div ref={loadMoreRef} style={{ textAlign: 'center', padding: '1rem 0 0.5rem' }}>
              <button onClick={loadMorePosts} disabled={loadingMore}
                style={{ background: 'var(--color-surface-2)', color: 'var(--color-text)', border: '1px solid var(--color-border)', borderRadius: 8, padding: '0.6rem 1.25rem', fontSize: '0.875rem', fontWeight: 600, cursor: loadingMore ? 'wait' : 'pointer', opacity: loadingMore ? 0.6 : 1 }}>
                {loadingMore ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
    </PullToRefresh>
  );
}
