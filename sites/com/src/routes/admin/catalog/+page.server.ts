import { env } from '$env/dynamic/private';
import { ARTICLES, today } from '$lib/articles-data';
import { catalogCounts, catalogRows, readLinks } from '$lib/server/catalog';
import { d1Store } from '@senseihq/emaki-posting/cloudflare';

// /admin/catalog: every article of both sites and where it has been posted; a staged video links its review screen.
export const load = async ({ platform }) => {
  const db = platform?.env?.DB;
  if (!db) return { ready: false, rows: [], counts: catalogCounts([]), keys: false };
  const st = await d1Store(db).readAll();
  const rows = catalogRows({ articles: ARTICLES, links: await readLinks(db), staged: st.staged, schedule: st.schedule, today: today() });
  return { ready: true, rows, counts: catalogCounts(rows), keys: Boolean(env.YT_CLIENT_ID && env.YT_CLIENT_SECRET && env.YT_REFRESH_TOKEN) };
};
