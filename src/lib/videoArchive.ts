import { count } from '@/lib/count';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, stat, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { resolvePovDownloadUrl } from './pov';
import { prisma } from './prisma';
import { allowed, slowDown } from './limits';
import { archiveKey, attachCached, preflight, publish, StorageFull } from './quota';

const run = promisify(execFile);
const hosts = {
  medal: ['medal.tv'], streamable: ['streamable.com'],
  pov: ['povshare.cc'],
  fb: ['facebook.com', 'm.facebook.com', 'fb.watch'],
  tt: ['tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com', 'm.tiktok.com'],
};
type Source = keyof typeof hosts;
const dir = join(process.cwd(), 'public', 'uploads');
const maxBytes = 200 * 1024 * 1024;
const maxJobs = 2;
const cooldown = 10 * 60_000;

// Shared across Next route bundles in the standalone server. Jobs are disposable:
// after a restart only verified, atomically published archives count as complete.
function createQueue() {
  return {
    running: 0,
    waiting: [] as Array<() => Promise<void>>,
    pending: new Set<string>(),
    failed: new Map<string, { until: number; message: string }>(),
    verified: new Map<string, string>(),
  };
}
const runtime = globalThis as typeof globalThis & { dropzoneArchives?: ReturnType<typeof createQueue> };
const jobs = runtime.dropzoneArchives ??= createQueue();

function drain() {
  while (jobs.running < maxJobs && jobs.waiting.length) {
    const task = jobs.waiting.shift()!;
    jobs.running++;
    void task().finally(() => { jobs.running--; drain(); });
  }
}

async function playable(file: string) {
  try {
    const { stdout } = await run('ffprobe', [
      '-v', 'error', '-select_streams', 'v:0', '-show_entries',
      'stream=codec_name,width,height:format=duration', '-of', 'json', file,
    ], { timeout: 10000 });
    const info = JSON.parse(stdout);
    const stream = info.streams?.[0];
    return stream?.codec_name === 'h264' && stream.width > 0 && stream.height > 0 &&
      Number(info.format?.duration) > 0;
  } catch { return false; }
}

type ArchivePost = { mediaKey: string | null; id: string; groupId: string; authorId: string; url: string };
async function processVideo(post: ArchivePost, filename: string) {
  const { url } = post;
  const direct = resolvePovDownloadUrl(url);
  await preflight(post, 1);
  await mkdir(dir, { recursive: true });
  const stem = join(dir, '.archive-' + randomUUID());
  const input = stem + '.source.mp4';
  const temp = stem + '.encode.mp4';
  try {
    if (direct) {
      const res = await fetch(direct, { signal: AbortSignal.timeout(180000), redirect: 'error' });
      if (!res.ok || !res.body || Number(res.headers.get('content-length')) > maxBytes) throw new Error('Unavailable');
      let total = 0;
      await pipeline(res.body as any, async function* (stream: AsyncIterable<Uint8Array>) {
        for await (const chunk of stream) {
          if ((total += chunk.length) > maxBytes) throw new Error('Video too large');
          yield chunk;
        }
      }, createWriteStream(input));
    } else await run('yt-dlp', [
      '--no-playlist', '--no-progress', '--no-part', '--max-filesize', String(maxBytes),
      '-f', 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best',
      '--merge-output-format', 'mp4', '-o', input, '--', url.replace(/^https?:\/\/www\.streamable\.com\//i, 'https://streamable.com/'),
    ], { timeout: 180000 });
    if ((await stat(input)).size > maxBytes) throw new Error('Video too large');
    await run('ffmpeg', [
      '-nostdin', '-loglevel', 'error', '-i', input,
      '-map', '0:v:0', '-map', '0:a:0?', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
      '-c:v', 'libx264', '-threads', '2', '-preset', 'fast', '-crf', '23',
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', temp,
    ], { timeout: 300000 });
    if (!await playable(temp)) throw new Error('Invalid output');
    await unlink(input).catch(() => {});
    await publish(post, temp, filename, tx => tx.post.update({
      where: { id: post.id, url }, data: { mediaKey: filename },
    }), post.id);
  } finally {
    await Promise.allSettled([unlink(input), unlink(temp)]);
  }
}

export async function archiveStatus(source: Source, url: string, post?: ArchivePost, start = false, retry = false) {
  const parsed = new URL(url);
  if (parsed.port || parsed.username || parsed.password || !['http:', 'https:'].includes(parsed.protocol) ||
      !hosts[source].includes(parsed.hostname.replace(/^www\./, ''))) throw new Error('Unsupported source');
  const filename = archiveKey(url);
  if (!filename || !filename.startsWith(source + '_')) throw new Error('Unsupported clip');
  const output = join(dir, filename);
  const pending = { status: 'pending' };
  if (jobs.pending.has(filename)) return pending;
  const file = await stat(output).catch(() => null);
  if (file?.size) {
    const version = file.mtimeMs + '-' + file.size;
    if (jobs.verified.get(filename) === version || await playable(output)) {
      if (jobs.verified.size >= 2000) jobs.verified.clear();
      jobs.verified.set(filename, version);
      if (post) {
        try { await attachCached(post, filename, file.size); }
        catch (error) {
          if (error instanceof StorageFull) return { status: 'error', error: error.message };
          throw error;
        }
      }
      return { status: 'ready', url: '/api/uploads/' + filename + '?v=' + version };
    }
  }

  if (jobs.pending.has(filename)) return pending;
  const failureKey = filename + ':' + post?.id;
  const failure = jobs.failed.get(failureKey);
  if (!retry && failure && failure.until > Date.now()) return { status: 'error', error: failure.message };
  if (!start || !post) return { status: 'not_started' };
  if (jobs.waiting.length >= 24) return { status: 'error', error: 'The video queue is full. Try again shortly.' };
  if (!await allowed('archive', post.authorId, 12)) {
    return { status: 'error', error: 'Archive limit reached. Wait a minute, then retry.' };
  }
  if (jobs.pending.has(filename)) return pending;
  jobs.pending.add(filename);
  jobs.failed.delete(failureKey);
  jobs.waiting.push(async () => {
    try {
      await processVideo(post, filename);
      await count('archive');
    } catch (error) {
      // Avoid logging private post URLs or downloader arguments.
      console.warn('[archive]', source, 'failed', (error as NodeJS.ErrnoException).code ?? 'media');
      if (jobs.failed.size >= 1000) jobs.failed.clear();
      jobs.failed.set(failureKey, {
        until: Date.now() + cooldown,
        message: error instanceof StorageFull ? error.message : 'This clip could not be archived. It may be private or unavailable.',
      });
    } finally {
      jobs.pending.delete(filename);
    }
  });
  drain();
  return pending;
}

export async function handleArchive(req: NextRequest, source: Source) {
  const start = req.method === 'POST';
  const userId = (await getServerSession(authOptions))?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (start && !await allowed('archive-request', userId, 30)) return slowDown();
  try {
    const body = start ? await req.json() : null;
    const url = start ? body.url : req.nextUrl.searchParams.get('url');
    if (typeof url !== 'string') throw new Error();
    const id = start ? body.postId : req.nextUrl.searchParams.get('postId');
    const post = await prisma.post.findFirst({
      where: { id: typeof id === 'string' ? id : undefined, url, group: { members: { some: { userId } } } },
      select: { id: true, groupId: true, authorId: true, url: true, mediaKey: true },
    });
    if (!post) return NextResponse.json({ error: 'Clip not found in your groups.' }, { status: 404 });
    const data = await archiveStatus(source, url, post, start, body?.retry === true);
    return NextResponse.json(data, {
      status: start && data.status === 'pending' ? 202 : 200,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch {
    return NextResponse.json({ error: 'Invalid video URL' }, { status: 400 });
  }
}
