import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { ARTICLES, today } from '$lib/articles-data';
import { readPacing } from '$lib/server/upload-settings';
import { authorizedTick, runTick } from '$lib/server/upload-tick';
import { d1Store, r2Media } from '@senseihq/emaki-posting/cloudflare';

// POST /api/uploads/tick: the scheduler's hourly call (.github/workflows/upload-tick.yml). Uploads at most one
// approved, due YouTube video when its slot has come (lib/server/upload-tick.ts). Guarded by UPLOAD_TICK_SECRET.
export const prerender = false;

export const POST = async ({ request, platform }) => {
  if (!authorizedTick(request.headers.get('authorization'), env.UPLOAD_TICK_SECRET)) return json({ error: 'Not allowed' }, { status: 403 });
  const db = platform?.env?.DB, bucket = platform?.env?.MEDIA;
  if (!db || !bucket) return json({ error: 'No database or media bucket bound' }, { status: 503 });
  if (!env.YT_CLIENT_ID || !env.YT_CLIENT_SECRET || !env.YT_REFRESH_TOKEN) return json({ error: 'The YouTube keys are not set on the site' }, { status: 503 });
  const r = await runTick({
    store: d1Store(db), media: r2Media(bucket),
    creds: { clientId: env.YT_CLIENT_ID, clientSecret: env.YT_CLIENT_SECRET, refreshToken: env.YT_REFRESH_TOKEN },
    articles: ARTICLES.map((a) => ({ slug: a.slug, date: a.date })), today: today(), now: new Date(), pacing: await readPacing(db),
  });
  return json(r, { status: 'failed' in r ? 502 : 200 });
};
