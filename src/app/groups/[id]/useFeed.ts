import { useCallback, useEffect, useRef, useState } from 'react';
import { readGroupData } from '@/lib/groupChanges';
import type { Comment } from '@/components/CommentThread';

export interface Author { supporter?: boolean; id: string; name: string; avatar?: string }
export interface Reaction { id: string; emoji: string; userId: string; userName?: string }
export interface Post {
  saved?: boolean; id: string; url: string; title?: string; description?: string; image?: string;
  siteName?: string; note?: string; uploadUrl?: string; uploadType?: string;
  uploadStatus?: string | null;
  createdAt: string; author: Author; reactions: Reaction[];
  _count?: { comments: number };
  comments?: Comment[];
}
type Cursor = { before: string; beforeId: string };
export const filters = ['All drops', 'Links', 'Videos', 'Images', 'Saved'] as const;
type Filter = typeof filters[number];

export function useFeed(groupId: string, userId?: string) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [filter, setFilter] = useState<Filter>('All drops');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState(false);
  const [ready, setReady] = useState(false);
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController>();
  const loaded = useRef(0);
  const saveUrl = '/api/groups/' + groupId + '/saved';
  const saving = useRef(new Set<string>());

  async function toggleSave(id: string) {
    if (saving.current.has(id)) return;
    saving.current.add(id);
    const saved = !posts.find(p => p.id === id)?.saved;
    try {
      const response = await fetch(saveUrl, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [id], saved }),
      });
      if (!response.ok) throw new Error();
      setPosts(prev => prev.map(p => p.id === id ? { ...p, saved } : p));
      if (filter === 'Saved') await read();
    } catch { alert('Could not update bookmarks. Try again.'); }
    finally { saving.current.delete(id); }
  }

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const read = useCallback(async (after?: Cursor) => {
    if (!userId) return;
    if (after && request.current) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoadingMore(!!after);
    const params = new URLSearchParams({ filter, q: query, limit: String(after ? 25 : Math.max(25, loaded.current)) });
    if (after) Object.entries(after).forEach(([k, v]) => params.set(k, v));
    try {
      const response = await readGroupData('/api/groups/' + groupId + '/posts?' + params, { signal: controller.signal });
      if (!response.ok) throw new Error();
      const page: { posts: Post[]; nextCursor: Cursor | null } = await response.json();
      if (controller.signal.aborted) return;
      setPosts(previous => after ? [...previous, ...page.posts] : page.posts);
      loaded.current = (after ? loaded.current : 0) + page.posts.length;
      setCursor(page.nextCursor);
      setError(false);
      setReady(true);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (request.current === controller) {
        request.current = undefined;
        setLoadingMore(false);
      }
    }
  }, [groupId, userId, filter, query]);

  const loadPosts = useCallback(() => read(), [read]);
  useEffect(() => {
    loaded.current = 0;
    setReady(false);
    setError(false);
    setPosts([]);
    setCursor(null);
    loadPosts();
    const refresh = () => {
      // A refresh is capped at 100. Never discard deeper pages mid-scroll.
      if (!document.hidden && !request.current && loaded.current <= 100) loadPosts();
    };
    const timer = setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      request.current?.abort();
      request.current = undefined;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [loadPosts]);

  useEffect(() => {
    if (!cursor || !loadMoreRef.current || error || loadingMore) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) read(cursor);
    }, { rootMargin: '400px' });
    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [cursor, read, error, loadingMore]);

  // Migrate only this account's local bookmarks. Leave the key intact on
  // failure so a later visit can retry. Server inserts are idempotent.
  useEffect(() => {
    if (!userId) return;
    const key = 'dropzone:saved:' + userId + ':' + groupId;
    const controller = new AbortController();
    async function migrate() {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const ids: unknown = JSON.parse(raw);
      if (!Array.isArray(ids)) return;
      for (let i = 0; i < ids.length; i += 200) {
        const response = await fetch(saveUrl, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: ids.slice(i, i + 200), saved: true }),
          signal: controller.signal,
        });
        if (!response.ok) return;
      }
      if (controller.signal.aborted) return;
      localStorage.removeItem(key);
      loadPosts();
    }
    migrate().catch(() => {});
    return () => controller.abort();
  }, [userId, groupId, saveUrl, loadPosts]);

  function published(post: Post) {
    setFilter('All drops');
    setSearch('');
    setQuery('');
    setPosts(prev => [post, ...prev.filter(p => p.id !== post.id)]);
    window.scrollTo(0, 0);
    if (filter === 'All drops' && !query) loadPosts();
  }

  return { posts, setPosts, loadPosts, published, ready, error, loadMoreRef, loadingMore,
    hasMorePosts: !!cursor, loadMorePosts: () => cursor && read(cursor),
    filter, setFilter, search, setSearch, toggleSave };
}
