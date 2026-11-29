import { error, fail } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { ARTICLES, today } from '$lib/articles-data';
import { siteOf } from '$lib/article-meta';
import { readLinks } from '$lib/server/catalog';
import { publishStaged } from '$lib/server/youtube';
import { reviewOf } from '$lib/review';
import { d1Store, r2Media } from '@senseihq/emaki-posting/cloudflare';

// /admin/catalog/<slug>: the staged YouTube video of one article, full screen as YouTube will show it, and Publish.
export const load = async ({ params, platform }) => {
  const article = ARTICLES.find((a) => a.slug === params.slug);
  const db = platform?.env?.DB;
  if (!article || !db) error(404, 'Nothing staged for this article');
  const [st, links] = await Promise.all([d1Store(db).readAll(), readLinks(db)]);
  const staged = st.staged.find((s) => s.slug === article.slug && s.channel === 'youtube');
  const posted = links.find((l) => l.slug === article.slug && l.channel === 'youtube')?.url ?? '';
  if (!staged && !posted) error(404, 'Nothing staged for this article');
  return {
    slug: article.slug, article: { title: article.title, date: article.date, site: siteOf(article.product), live: article.date <= today() },
    review: staged ? reviewOf(staged.post) : null, stagedAt: staged?.staged_at ?? '', posted,
    keys: Boolean(env.YT_CLIENT_ID && env.YT_CLIENT_SECRET && env.YT_REFRESH_TOKEN),
  };
};

export const actions = {
  publish: async ({ params, platform, locals }) => {
    const db = platform?.env?.DB, bucket = platform?.env?.MEDIA;
    if (!db || !bucket) return fail(503, { error: 'No database or media bucket bound' });
    if (locals.caller?.role !== 'admin') return fail(403, { error: 'Only an admin can publish' });
    if (!env.YT_CLIENT_ID || !env.YT_CLIENT_SECRET || !env.YT_REFRESH_TOKEN) return fail(503, { error: 'The YouTube keys are not set on the site' });
    if (!ARTICLES.some((a) => a.slug === params.slug)) return fail(400, { error: 'No such article' });
    const r = await publishStaged({
      store: d1Store(db), media: r2Media(bucket), actor: locals.caller.id, slug: params.slug,
      creds: { clientId: env.YT_CLIENT_ID, clientSecret: env.YT_CLIENT_SECRET, refreshToken: env.YT_REFRESH_TOKEN },
    });
    return r.ok ? { ok: 'Published to YouTube', url: r.url } : fail(502, { error: r.error });
  },
};
