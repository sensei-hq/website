// The film consistency review (/admin/films): what each designed film still gets wrong on screen, scene by scene,
// and the Shorts still waiting for their design. The issues live in film-review.json; mark one `fixed` (with a note
// naming the commit) when its fix lands.
import data from './film-review.json';

export type Severity = 'high' | 'medium' | 'low';
export type Status = 'open' | 'fixed' | 'wontfix';

export interface Issue {
  id: string;
  film: string;
  scene: string;
  /** The scene's place in the film, 1-based: the show's ?slide=. */
  slide: number;
  orientation: 'landscape' | 'portrait' | 'both';
  category: string;
  severity: Severity;
  what: string;
  where?: string;
  status: Status;
  note?: string;
}

export interface Review {
  reviewed: string;
  method: string;
  pending: string[];
  issues: Issue[];
}

export const REVIEW = data as Review;

const RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

/** The show at the issue's scene; an issue seen in both orientations opens landscape. */
export const showHref = (i: Pick<Issue, 'film' | 'orientation' | 'slide'>) =>
  `/show/${i.film}?o=${i.orientation === 'portrait' ? 'portrait' : 'landscape'}&slide=${i.slide}`;

/** The article a film belongs to: a Short film is short-<slug>. */
export const articleOf = (film: string) => film.replace(/^short-/, '');

export function tally(issues: Issue[]) {
  const open = issues.filter((i) => i.status === 'open');
  return {
    high: open.filter((i) => i.severity === 'high').length,
    medium: open.filter((i) => i.severity === 'medium').length,
    low: open.filter((i) => i.severity === 'low').length,
    open: open.length,
    fixed: issues.filter((i) => i.status === 'fixed').length,
    total: issues.length,
  };
}

export interface FilmRow {
  film: string;
  article: string;
  live: boolean;
  publishDate?: string;
  issues: Issue[];
  counts: ReturnType<typeof tally>;
}

/** One row per film, its issues most severe first; films with open high issues first, then by open count. */
export function reviewRows(issues: Issue[], articles: { slug: string; publish_date: string }[], today: string): FilmRow[] {
  const dates = new Map(articles.map((a) => [a.slug, a.publish_date]));
  const films = [...new Set(issues.map((i) => i.film))];
  return films
    .map((film) => {
      const own = issues
        .filter((i) => i.film === film)
        .sort((a, b) => Number(a.status !== 'open') - Number(b.status !== 'open') || RANK[a.severity] - RANK[b.severity] || a.slide - b.slide);
      const article = articleOf(film);
      const publishDate = dates.get(article);
      return { film, article, publishDate, live: Boolean(publishDate && publishDate <= today), issues: own, counts: tally(own) };
    })
    .sort((a, b) => b.counts.high - a.counts.high || b.counts.open - a.counts.open || a.film.localeCompare(b.film));
}
