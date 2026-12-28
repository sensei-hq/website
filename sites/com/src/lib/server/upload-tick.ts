// The scheduler's tick (POST /api/uploads/tick, called hourly by .github/workflows/upload-tick.yml): uploads at most
// one approved, due YouTube video, when its slot in the schedule has come. It can upload only what the owner approved
// in /admin, in the schedule's order; it approves, stages and chooses nothing, so a shared secret guards it.
import type { MediaStore, PostingStore } from '@senseihq/emaki-posting';
import { nextUpload, type Pacing } from './upload-schedule';
import { publishScheduled, type YtCreds } from './youtube';

/** Constant-time check of `Authorization: Bearer <secret>`; no secret configured refuses everything. */
export function authorizedTick(header: string | null | undefined, secret: string | undefined): boolean {
  if (!secret || !header?.startsWith('Bearer ')) return false;
  const a = new TextEncoder().encode(header.slice(7)), b = new TextEncoder().encode(secret);
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diff |= (a[i] ?? 0) ^ b[i];
  return diff === 0;
}

export type TickResult =
  | { paused: true }
  | { nothing: true }
  | { waiting: true; next: string; at: string }
  | { uploaded: string; url: string }
  | { failed: string; error: string };

export async function runTick(o: {
  store: PostingStore; media: MediaStore; creds: YtCreds; articles: { slug: string; date: string }[];
  today: string; now: Date; pacing: Pacing; fetchFn?: typeof fetch;
}): Promise<TickResult> {
  const next = nextUpload(await o.store.readAll(), o.articles, o.today, o.now, o.pacing);
  if (next.reason === 'paused') return { paused: true };
  if (next.reason === 'none') return { nothing: true };
  if (next.reason === 'waiting') return { waiting: true, next: next.item.slug, at: next.at };
  const slug = next.item.slug;
  const before = (await o.store.readAll()).posts.length;
  const r = await publishScheduled({ store: o.store, media: o.media, creds: o.creds, slug, fetchFn: o.fetchFn });
  if (r.ok) return { uploaded: slug, url: r.url };
  // Refused before the upload (a file gone or changed): record it as a failed attempt too, so the gap applies and the
  // video is set aside after MAX_ATTEMPTS instead of being retried every hour ahead of everything else.
  if ((await o.store.readAll()).posts.length === before)
    await o.store.recordPost('scheduler', { slug, channel: 'youtube', content_sha: next.item.content_sha, status: 'failed', detail: r.error });
  return { failed: slug, error: r.error };
}
