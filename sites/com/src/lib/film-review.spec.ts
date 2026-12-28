import { describe, expect, it } from 'vitest';
import { REVIEW, reviewRows, showHref, tally, type Issue } from './film-review';

const issue = (o: Partial<Issue>): Issue => ({
  id: 'x#1', film: 'sensei-relay', scene: 'review', slide: 5, orientation: 'portrait', category: 'overlap/clip',
  severity: 'high', what: 'A card is cut.', status: 'open', ...o,
});

describe('film review', () => {
  it('opens an issue in the show at its scene and orientation', () => {
    expect(showHref(issue({}))).toBe('/show/sensei-relay?o=portrait&slide=5');
    expect(showHref(issue({ orientation: 'both' }))).toBe('/show/sensei-relay?o=landscape&slide=5');
  });

  it('puts films with open high issues first, then by open count, and marks the live ones', () => {
    const rows = reviewRows(
      [
        issue({ id: 'a#1', film: 'a', severity: 'low' }),
        issue({ id: 'a#2', film: 'a', severity: 'low' }),
        issue({ id: 'b#1', film: 'b', severity: 'high' }),
        issue({ id: 'c#1', film: 'c', severity: 'high', status: 'fixed' }),
      ],
      [{ slug: 'b', publish_date: '2026-12-01' }, { slug: 'a', publish_date: '2027-01-05' }],
      '2026-12-28',
    );
    expect(rows.map((r) => r.film)).toEqual(['b', 'a', 'c']);
    expect(rows.find((r) => r.film === 'b')!.live).toBe(true);
    expect(rows.find((r) => r.film === 'a')!.live).toBe(false);
    // A Short film (short-<slug>) is live with its article.
    const short = reviewRows([issue({ film: 'short-b' })], [{ slug: 'b', publish_date: '2026-12-01' }], '2026-12-28');
    expect(short[0]).toMatchObject({ film: 'short-b', article: 'b', live: true });
  });

  it('counts open issues by severity, and fixed ones', () => {
    expect(tally([issue({ severity: 'high' }), issue({ severity: 'low' }), issue({ status: 'fixed' })])).toEqual({
      high: 1, medium: 0, low: 1, open: 2, fixed: 1, total: 3,
    });
  });

  it('carries every reviewed film and the pending ones, each issue at a real slide', () => {
    expect(REVIEW.pending).toHaveLength(14);
    expect(new Set(REVIEW.issues.map((i) => i.film)).size).toBeGreaterThanOrEqual(40);
    for (const i of REVIEW.issues) {
      expect(i.slide, i.id).toBeGreaterThan(0);
      expect(new Set(REVIEW.issues.filter((j) => j.id === i.id)).size, `unique ${i.id}`).toBe(1);
    }
  });
});
