import { fail } from '@sveltejs/kit';
import { ARTICLES, today } from '$lib/articles-data';
import { readPacing, validPacing, writePacing } from '$lib/server/upload-settings';
import { gapHours, MAX_ATTEMPTS, nextUpload, uploadPlan } from '$lib/server/upload-schedule';
import { d1Store } from '@senseihq/emaki-posting/cloudflare';
import type { DeskState } from '@senseihq/emaki-posting';

// /admin/uploads: scheduled YouTube uploads. The approved backlog goes out one video every few hours (the tick,
// /api/uploads/tick, runs hourly); this page sets the gap, shows the plan, and approves the backlog in one go.
const articles = () => ARTICLES.map((a) => ({ slug: a.slug, date: a.date, title: a.title }));

/** Staged YouTube videos of live articles that are not approved for what is staged (nor on YouTube as staged). */
function awaiting(st: DeskState, day: string) {
  const live = new Map(articles().filter((a) => a.date <= day).map((a) => [a.slug, a]));
  return st.staged
    .filter((s) => s.channel === 'youtube' && live.has(s.slug))
    .filter((s) => !st.approvals.some((a) => a.channel === 'youtube' && a.slug === s.slug && a.content_sha === s.content_sha && !a.revoked_at))
    .filter((s) => !st.posts.some((p) => p.channel === 'youtube' && p.slug === s.slug && p.content_sha === s.content_sha && p.status === 'posted'))
    .map((s) => ({ slug: s.slug, content_sha: s.content_sha, title: live.get(s.slug)!.title, date: live.get(s.slug)!.date, short: Boolean(s.post.short) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.slug.localeCompare(b.slug));
}

export const load = async ({ platform }) => {
  const db = platform?.env?.DB;
  const day = today();
  if (!db) return { ready: false as const, today: day };
  const st = await d1Store(db).readAll();
  const pacing = await readPacing(db), now = new Date();
  const titles = new Map(articles().map((a) => [a.slug, a]));
  const next = nextUpload(st, articles(), day, now, pacing);
  const plan = uploadPlan(st, articles(), day, now, pacing).map((p) => ({ ...p, title: titles.get(p.slug)?.title ?? p.slug, date: titles.get(p.slug)?.date ?? '', gap: gapHours(p.slug, pacing) }));
  const recent = st.posts.filter((p) => p.channel === 'youtube').slice(-12).reverse()
    .map((p) => ({ slug: p.slug, status: p.status, url: p.url ?? '', detail: p.detail ?? '', at: p.at }));
  const failedOut = st.staged.filter((s) => s.channel === 'youtube' && st.posts.filter((p) => p.slug === s.slug && p.content_sha === s.content_sha && p.status === 'failed').length >= MAX_ATTEMPTS
    && !st.posts.some((p) => p.slug === s.slug && p.content_sha === s.content_sha && p.status === 'posted')).map((s) => s.slug);
  return {
    ready: true as const, today: day, paused: st.paused, pacing, plan, recent, setAside: failedOut, maxAttempts: MAX_ATTEMPTS,
    awaiting: awaiting(st, day), next: next.reason === 'paused' || next.reason === 'none' ? { reason: next.reason } : { reason: next.reason, slug: next.item.slug, at: next.at },
  };
};

const who = (locals: App.Locals) => locals.caller?.id ?? 'unknown';
export const actions = {
  pacing: async ({ request, platform, locals }) => {
    const db = platform?.env?.DB;
    if (!db) return fail(503, { error: 'No database bound' });
    if (locals.caller?.role !== 'admin') return fail(403, { error: 'Only an admin can change the schedule' });
    const f = await request.formData();
    const p = validPacing(Number(f.get('min')), Number(f.get('max')));
    if (typeof p === 'string') return fail(400, { error: p });
    await writePacing(db, p);
    await d1Store(db).audit(who(locals), `upload gap ${p.minHours}–${p.maxHours} h`);
    return { ok: `One upload every ${p.minHours}–${p.maxHours} hours` };
  },
  approveAll: async ({ platform, locals }) => {
    const db = platform?.env?.DB;
    if (!db) return fail(503, { error: 'No database bound' });
    if (locals.caller?.role !== 'admin') return fail(403, { error: 'Only an admin can approve' });
    const store = d1Store(db);
    const list = awaiting(await store.readAll(), today());
    let n = 0;
    for (const a of list) if (await store.approve(who(locals), a.slug, 'youtube', a.content_sha)) n++;
    return { ok: `Approved ${n} for YouTube; they go out on the schedule below` };
  },
};
