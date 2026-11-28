import { published } from '$lib/articles-data';
import { catalogResponse, publicLinks, readLinks } from '$lib/server/catalog';

// /api/catalog (public): where each live article of either site has been posted, as { slug: { youtube: url } }.
// The prebuilt article pages read it in the browser, so a video published from /admin shows without a rebuild.
export const prerender = false;

export const GET = async ({ platform }) => {
  const db = platform?.env?.DB;
  if (!db) return catalogResponse({});
  const live = new Set(published().map((a) => a.slug));
  return catalogResponse(publicLinks(await readLinks(db), live));
};
