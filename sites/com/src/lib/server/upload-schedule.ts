// Scheduled uploads (/admin/uploads): the approved YouTube backlog goes out one video at a time, a few hours apart, so
// a catch-up never runs into YouTube's daily upload quota. Pure rules over the desk's state; the tick
// (upload-tick.ts) applies them and the admin page shows the plan.
import type { DeskState, StagedRow } from '@senseihq/emaki-posting';

export interface Pacing {
  minHours: number;
  maxHours: number;
}
export const DEFAULT_PACING: Pacing = { minHours: 4, maxHours: 6 };
/** A video that failed this many times is left for a person to look at, so one bad file cannot block the queue. */
export const MAX_ATTEMPTS = 3;

const HOUR = 3600_000;

/** The hours to wait before this video: somewhere in [min, max], the same every time for the same video. */
export function gapHours(slug: string, p: Pacing): number {
  let h = 2166136261;
  for (const ch of slug) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const span = Math.max(0, p.maxHours - p.minHours);
  return p.minHours + Math.round(((h % 1000) / 999) * span * 4) / 4;
}

type Article = { slug: string; date: string };

/** Approved YouTube videos of live articles, not yet on YouTube as staged, oldest article first. */
export function readyToUpload(st: DeskState, articles: Article[], today: string): StagedRow[] {
  const dates = new Map(articles.map((a) => [a.slug, a.date]));
  const yt = (r: { channel: string }) => r.channel === 'youtube';
  return st.staged
    .filter(yt)
    .filter((s) => {
      const date = dates.get(s.slug);
      if (!date || date > today) return false;
      const approved = st.approvals.some((a) => yt(a) && a.slug === s.slug && a.content_sha === s.content_sha && !a.revoked_at);
      const mine = st.posts.filter((p) => yt(p) && p.slug === s.slug && p.content_sha === s.content_sha);
      return approved && !mine.some((p) => p.status === 'posted') && mine.filter((p) => p.status === 'failed').length < MAX_ATTEMPTS;
    })
    .sort((a, b) => dates.get(a.slug)!.localeCompare(dates.get(b.slug)!) || a.slug.localeCompare(b.slug));
}

/** When the last YouTube upload was tried (posted or failed), or null. */
const lastAttempt = (st: DeskState) =>
  st.posts.filter((p) => p.channel === 'youtube' && p.status !== 'dry-run').reduce<number | null>((m, p) => Math.max(m ?? 0, Date.parse(p.at)), null);

export type Next =
  | { reason: 'paused' }
  | { reason: 'none' }
  | { reason: 'waiting'; item: StagedRow; at: string }
  | { reason: 'due'; item: StagedRow; at: string };

/** What the scheduler should do now: upload the next video, wait for its slot, or nothing. */
export function nextUpload(st: DeskState, articles: Article[], today: string, now: Date, p: Pacing): Next {
  if (st.paused) return { reason: 'paused' };
  const [item] = readyToUpload(st, articles, today);
  if (!item) return { reason: 'none' };
  const last = lastAttempt(st);
  const at = last === null ? now.getTime() : Math.max(now.getTime(), last + gapHours(item.slug, p) * HOUR);
  return { reason: at <= now.getTime() ? 'due' : 'waiting', item, at: new Date(at).toISOString() };
}

/** The backlog laid out in time: when each approved video is expected to go, one gap apart. */
export function uploadPlan(st: DeskState, articles: Article[], today: string, now: Date, p: Pacing): { slug: string; at: string }[] {
  if (st.paused) return [];
  const last = lastAttempt(st);
  let t: number | null = last;
  return readyToUpload(st, articles, today).map((s) => {
    t = t === null ? now.getTime() : Math.max(now.getTime(), t + gapHours(s.slug, p) * HOUR);
    return { slug: s.slug, at: new Date(t).toISOString() };
  });
}
