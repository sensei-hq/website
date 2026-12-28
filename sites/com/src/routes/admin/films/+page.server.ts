import { ARTICLES, today } from '$lib/articles-data';
import { REVIEW, articleOf, reviewRows, tally } from '$lib/film-review';

// /admin/films: the film consistency review. Read-only: the issues come from $lib/film-review.json.
export const load = () => {
  const day = today();
  const articles = ARTICLES.map((a) => ({ slug: a.slug, publish_date: a.date }));
  const dates = new Map(articles.map((a) => [a.slug, a.publish_date]));
  return {
    reviewed: REVIEW.reviewed,
    method: REVIEW.method,
    today: day,
    rows: reviewRows(REVIEW.issues, articles, day),
    counts: tally(REVIEW.issues),
    pending: REVIEW.pending.map((film) => {
      const date = dates.get(articleOf(film));
      return { film, article: articleOf(film), date, live: Boolean(date && date <= day) };
    }),
  };
};
