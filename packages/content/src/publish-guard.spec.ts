import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { ARTICLES, today } from './articles-data';

// A campaign Short scaffolded from its day script shows placeholder cards, and its close names a logo ('brand') the
// show cannot load. The article's figures and film card are that film, so it must not go out before it is designed.
// An upcoming article whose Short is still a scaffold stays at least a week away (film review, 2026-12-28).
const filmDir = (film: string) => new URL(`./motion/films/${film}/`, import.meta.url);
const scaffolded = (film: string) => {
  const close = new URL('scene-close.json', filmDir(film));
  return existsSync(close) && readFileSync(close, 'utf8').includes('"name": "brand"');
};
const plusDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

describe('publishing guard', () => {
  it('no upcoming article goes out within a week while its Short is a scaffold', () => {
    const day = today();
    const soon = ARTICLES.filter((a) => a.date > day && a.date <= plusDays(day, 7) && scaffolded(`short-${a.slug}`)).map(
      (a) => `${a.slug} (${a.date})`
    );
    expect(soon).toEqual([]);
  });
});
