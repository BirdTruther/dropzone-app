import { fetchLinkPreview } from './og';
import { archiveSource } from './embed';
import { archiveStatus } from './videoArchive';

export async function dropContent(body: { url?: string; note?: string }, upload = false) {
  const url = typeof body.url === 'string' ? body.url.trim() : '';
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if ((!url && !note && !upload) || note.length > 4000 || (upload && url)) return null;
  if (url) {
    try {
      if (!['http:', 'https:'].includes(new URL(url).protocol)) return null;
    } catch { return null; }
  }
  const preview = url ? await fetchLinkPreview(url) : null;
  return {
    url, mediaKey: archiveSource(url) ? '' : null, note: note || null, title: preview?.title ?? null, description: preview?.description ?? null,
    image: preview?.image ?? null, siteName: preview?.siteName ?? null,
  };
}

export function queueArchive(post: { mediaKey: string | null; id: string; authorId: string; groupId: string; url: string }) {
  const source = archiveSource(post.url);
  if (source) void archiveStatus(source, post.url, post, true).catch(() => {});
}
