import { createHash } from 'node:crypto';
import { basename, join } from 'node:path';
import { rename, stat } from 'node:fs/promises';
import { Prisma } from '@prisma/client';
import { archiveSource } from './embed';
import { povCacheFilename } from './pov';
import { prisma } from './prisma';
import { formatBytes, getUploadsSize, MAX_VOLUME_SIZE, parsePositiveNumber } from './storage';

const GiB = 1024 ** 3;
const userCap = GiB * parsePositiveNumber(process.env.MAX_USER_STORAGE_GB, 5);
const groupCap = GiB * parsePositiveNumber(process.env.MAX_GROUP_STORAGE_GB, 10);
const dir = join(process.cwd(), 'public', 'uploads');

export class StorageFull extends Error {}
export function archiveKey(url: string) {
  const source = url && archiveSource(url);
  if (!source) return null;
  if (source === 'pov') return povCacheFilename(url);
  return source + '_' + createHash('sha256').update(url).digest('hex').slice(0, 16) + '.mp4';
}

type Owner = { authorId: string; groupId: string };
async function check(db: Prisma.TransactionClient, owner: Owner, bytes: number, exclude?: string, filename?: string) {
  const rows = await db.post.findMany({
    where: { OR: [{ authorId: owner.authorId }, { groupId: owner.groupId }], id: exclude ? { not: exclude } : undefined },
    select: { authorId: true, groupId: true, uploadUrl: true, url: true, mediaKey: true },
  });
  // Count pre-upgrade archives and uploads too. Repeated links share one file per scope.
  const sizes = new Map<string, number>();
  const personal = new Set<string>(), group = new Set<string>();
  for (const row of rows) {
    const key = row.uploadUrl ? basename(row.uploadUrl) : row.mediaKey ?? (row.url && archiveKey(row.url));
    if (!key) continue;
    if (!sizes.has(key)) {
      const file = await stat(join(dir, key)).catch((e) => { if (e.code !== 'ENOENT') throw e; });
      sizes.set(key, file?.size ?? 0);
    }
    if (row.authorId === owner.authorId) personal.add(key);
    if (row.groupId === owner.groupId) group.add(key);
  }
  for (const [label, keys, cap] of [['Your', personal, userCap], ['This group’s', group, groupCap]] as const) {
    let total = filename && keys.has(filename) ? 0 : bytes;
    for (const key of keys) total += sizes.get(key)!;
    if (total > cap) throw new StorageFull(label + ' storage limit is ' + formatBytes(cap) + '. Remove older media or try a smaller clip.');
  }
}

export async function preflight(owner: Owner, bytes: number) {
  await check(prisma, owner, bytes);
  if ((await getUploadsSize()) + bytes > MAX_VOLUME_SIZE) throw new StorageFull('Server storage is full. Please contact the admin.');
}

// A new reference to a cached file still needs room in its own group and account.
// Null marks old posts which already counted toward the quota before the upgrade.
export async function attachCached(post: Owner & { id: string; url: string; mediaKey: string | null }, filename: string, size: number) {
  if (post.mediaKey === filename) return;
  await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(843201)`;
    if (post.mediaKey !== null) await check(tx, post, size, post.id, filename);
    await tx.post.update({ where: { id: post.id, url: post.url }, data: { mediaKey: filename } });
  }, { timeout: 30000, maxWait: 30000 });
}

// Only final publication is serialized. No network requests or encoding inside the lock.
export function publish<T>(owner: Owner, temp: string, filename: string, save: (tx: Prisma.TransactionClient) => Promise<T>, postId?: string) {
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(843201)`;
    const { size } = await stat(temp);
    await check(tx, owner, size, postId, filename);
    if (await getUploadsSize() > MAX_VOLUME_SIZE) throw new StorageFull('Server storage is full. Please contact the admin.');
    const result = await save(tx);
    await rename(temp, join(dir, filename));
    return result;
  }, { timeout: 30000, maxWait: 30000 });
}
