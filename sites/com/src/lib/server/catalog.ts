// The catalog: every article of both sites with where it has been posted. Articles and their dates come from the repo
// (built into the site); the posting state is D1's `catalog` view over the desk's posts (migrations/0003_catalog.sql).
// /admin/catalog shows it with a Publish button; /api/catalog gives the live articles' links to both sites' pages.
import type { D1 } from '@senseihq/emaki-posting/cloudflare';
import type { StagedRow } from '@senseihq/emaki-posting';
import { siteOf, type ArticleProduct, type ArticleSite } from '@site/content/article-meta';

export interface LinkRow { slug: string; channel: string; url: string; external_id: string | null; posted_at: string }

export const readLinks = (db: D1) =>
  db.prepare('SELECT slug, channel, url, external_id, posted_at FROM catalog ORDER BY slug, channel').all<LinkRow>().then((r) => r.results);

/** Where an article's YouTube video stands: posted (with its link), staged (ready to publish) or not staged yet. */
export type YouTubeState = { state: 'posted'; url: string } | { state: 'staged' } | { state: 'not-staged' };

export interface CatalogRow { slug: string; title: string; site: ArticleSite; date: string; live: boolean; video: string; youtube: YouTubeState; href: string }

interface CatalogArticle { slug: string; title: string; date: string; product: ArticleProduct; video?: string; social?: { youtube?: string } }

export function catalogRows(o: {
  articles: CatalogArticle[]; links: LinkRow[]; staged: StagedRow[]; schedule: { slug: string; publish_date: string }[]; today: string;
}): CatalogRow[] {
  const posted = new Map(o.links.filter((l) => l.channel === 'youtube').map((l) => [l.slug, l.url]));
  const staged = new Set(o.staged.filter((s) => s.channel === 'youtube').map((s) => s.slug));
  const planned = new Map(o.schedule.map((s) => [s.slug, s.publish_date]));
  return o.articles
    .map((a) => {
      const date = planned.get(a.slug) ?? a.date;
      const url = posted.get(a.slug) ?? a.social?.youtube;
      const youtube: YouTubeState = url ? { state: 'posted', url } : staged.has(a.slug) ? { state: 'staged' } : { state: 'not-staged' };
      // The title links the YouTube review screen when one exists; a row with nothing staged
      // has no review screen (it would 404), so it links the article preview instead.
      const href = youtube.state === 'not-staged' ? `/admin/preview/${a.slug}` : `/admin/catalog/${a.slug}`;
      return { slug: a.slug, title: a.title, site: siteOf(a.product), date, live: date <= o.today, video: a.video ?? 'wide', youtube, href };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

/** The catalog header: every article on YouTube (a scheduled one's video can go up early), the live articles that
 *  have one, and the videos staged for review. */
export function catalogCounts(rows: CatalogRow[]) {
  const live = rows.filter((r) => r.live), on = (r: CatalogRow) => r.youtube.state === 'posted';
  return {
    articles: rows.length, onYouTube: rows.filter(on).length, live: live.length, liveOnYouTube: live.filter(on).length,
    staged: rows.filter((r) => r.youtube.state === 'staged').length,
  };
}

/** The links of live articles, by slug: what a public page may show. A scheduled article's link stays unannounced. */
export function publicLinks(links: LinkRow[], live: Set<string>): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const l of links) if (live.has(l.slug)) (out[l.slug] ??= {})[l.channel] = l.url;
  return out;
}

/** The public catalog: readable from any origin (sensei-hq.org reads it), cached for a few minutes. */
export const catalogResponse = (links: Record<string, Record<string, string>>) =>
  new Response(JSON.stringify(links), {
    headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=300' },
  });
