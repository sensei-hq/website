import { fail } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { ARTICLES, today } from '$lib/articles-data';
import { catalogRows, readLinks } from '$lib/server/catalog';
import { publishStaged } from '$lib/server/youtube';
import { d1Store, r2Media } from '@senseihq/emaki-posting/cloudflare';
import type { StagedPost } from '@senseihq/emaki-posting';

// /admin/catalog: every article of both sites, where it has been posted, and a Publish button for a staged video.
export const load = async ({ platform }) => {
  const db = platform?.env?.DB;
  if (!db) return { ready: false, rows: [], staged: {} as Record<string, StagedPost>, keys: false };
  const st = await d1Store(db).readAll();
  const rows = catalogRows({ articles: ARTICLES, links: await readLinks(db), staged: st.staged, schedule: st.schedule, today: today() });
  // What exactly would go out, for the staged ones: reviewed here before publishing.
  const staged: Record<string, StagedPost> = Object.fromEntries(st.staged.filter((s) => s.channel === 'youtube').map((s) => [s.slug, s.post]));
  return { ready: true, rows, staged, keys: Boolean(env.YT_CLIENT_ID && env.YT_CLIENT_SECRET && env.YT_REFRESH_TOKEN) };
};

export const actions = {
  publish: async ({ request, platform, locals }) => {
    const db = platform?.env?.DB, bucket = platform?.env?.MEDIA;
    if (!db || !bucket) return fail(503, { error: 'No database or media bucket bound' });
    if (locals.caller?.role !== 'admin') return fail(403, { error: 'Only an admin can publish' });
    if (!env.YT_CLIENT_ID || !env.YT_CLIENT_SECRET || !env.YT_REFRESH_TOKEN) return fail(503, { error: 'The YouTube keys are not set on the site' });
    const slug = String((await request.formData()).get('slug') ?? '');
    if (!ARTICLES.some((a) => a.slug === slug)) return fail(400, { error: 'No such article' });
    const r = await publishStaged({
      store: d1Store(db), media: r2Media(bucket), actor: locals.caller.id, slug,
      creds: { clientId: env.YT_CLIENT_ID, clientSecret: env.YT_CLIENT_SECRET, refreshToken: env.YT_REFRESH_TOKEN },
    });
    return r.ok ? { ok: `Published ${slug} to YouTube`, url: r.url } : fail(502, { error: r.error });
  },
};
