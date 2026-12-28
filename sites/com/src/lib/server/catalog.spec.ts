import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { catalogCounts, catalogRows, publicLinks, readLinks, catalogResponse, type LinkRow } from './catalog';
import type { StagedRow } from '@senseihq/emaki-posting';

// The catalog: every article of both sites with where it has been posted. The posting state lives in D1 (the desk's
// posts table, read through the `catalog` view); the articles themselves come from the repo.
const migration = (n: string) => readFileSync(new URL(`../../../migrations/${n}`, import.meta.url), 'utf8');
function db() {
  const d = new DatabaseSync(':memory:');
  const runScript = d.exec.bind(d);
  const dir = new URL('../../../migrations/', import.meta.url);
  for (const m of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) runScript(migration(m));
  // The D1 shape the site uses: prepare(sql).bind(...).all() / .first() / .run().
  const prepare = (sql: string) => {
    let args: unknown[] = [];
    const stmt = {
      bind: (...v: unknown[]) => ((args = v), stmt),
      all: async <T>() => ({ results: d.prepare(sql).all(...(args as never[])) as T[] }),
      first: async <T>() => (d.prepare(sql).get(...(args as never[])) ?? null) as T | null,
      run: async () => d.prepare(sql).run(...(args as never[])),
    };
    return stmt;
  };
  return { raw: d, runScript, prepare, batch: async () => [] };
}
const post = (d: ReturnType<typeof db>, slug: string, status: string, url: string | null, id = 'vid', at = '2026-11-20T10:00:00Z') =>
  d.raw.prepare('INSERT INTO posts (slug, channel, content_sha, status, url, external_id, at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(slug, 'youtube', 'sha', status, url, id, at);

const A = (slug: string, date: string, product = 'sensei', youtube = '') =>
  ({ slug, title: slug.replace(/-/g, ' '), date, product, video: 'short', youtube, social: youtube ? { youtube: `https://www.youtube.com/watch?v=${youtube}` } : {} }) as never;
const staged = (slug: string): StagedRow => ({ slug, channel: 'youtube', content_sha: 'abc', staged_by: 'mac', staged_at: '2026-11-27T00:00:00Z', post: { title: slug, media: [{ key: `${slug}/short.mp4`, sha256: 'v', type: 'video/mp4' }] } });

describe('the catalog view', () => {
  // The first video, uploaded by hand (d8CqyKoBFto), was replaced on 2026-11-30 by its dark render; the light one is
  // private, so the catalog links the dark one.
  it('links stop-repeating-yourself\'s dark video, which replaced the one posted by hand', async () => {
    const links = await readLinks(db());
    expect(links).toEqual([
      { slug: 'stop-repeating-yourself', channel: 'youtube', url: 'https://www.youtube.com/watch?v=EXRy3E66fi4', external_id: 'EXRy3E66fi4', posted_at: '2026-11-30T11:35:54Z' },
    ]);
  });

  it('keeps the latest successful post per article and channel, never a failed or dry run', async () => {
    const d = db();
    post(d, 'a', 'failed', null, 'x1', '2026-11-20T09:00:00Z');
    post(d, 'a', 'posted', 'https://www.youtube.com/shorts/one', 'one', '2026-11-20T10:00:00Z');
    post(d, 'a', 'posted', 'https://www.youtube.com/shorts/two', 'two', '2026-11-21T10:00:00Z');
    post(d, 'b', 'dry-run', null);
    const a = (await readLinks(d)).filter((l) => l.slug !== 'stop-repeating-yourself');
    expect(a).toEqual([{ slug: 'a', channel: 'youtube', url: 'https://www.youtube.com/shorts/two', external_id: 'two', posted_at: '2026-11-21T10:00:00Z' }]);
  });

  it('applying the migrations twice adds each video once', () => {
    const d = db();
    d.runScript(migration('0003_catalog.sql'));
    d.runScript(migration('0004_stop-repeating-dark.sql'));
    expect({ ...(d.raw.prepare("SELECT count(*) AS n FROM posts WHERE slug = 'stop-repeating-yourself'").get() as object) }).toEqual({ n: 2 });
  });
});

describe('catalogRows', () => {
  const link = (slug: string, url: string): LinkRow => ({ slug, channel: 'youtube', url, external_id: 'id', posted_at: '2026-11-20T10:00:00Z' });
  const rows = catalogRows({
    articles: [A('future', '2026-12-09'), A('old-org', '2026-11-12', 'rokkit'), A('posted', '2026-11-14'), A('ready', '2026-11-20'), A('in-index', '2026-11-15', 'sensei', 'd8CqyKoBFto')],
    links: [link('posted', 'https://www.youtube.com/shorts/p1')],
    staged: [staged('ready'), staged('posted')],
    schedule: [{ slug: 'future', publish_date: '2026-12-01' }],
    today: '2026-11-28',
  });
  const by = (s: string) => rows.find((r) => r.slug === s)!;

  it('lists every article of both sites, newest first, live or not', () => {
    expect(rows.map((r) => r.slug)).toEqual(['future', 'ready', 'in-index', 'posted', 'old-org']);
    expect(by('old-org')).toMatchObject({ site: 'org', live: true });
    expect(by('future')).toMatchObject({ site: 'com', live: false, date: '2026-12-01' });
  });

  it('a posted article carries its link; otherwise it can be published once its video is staged', () => {
    expect(by('posted').youtube).toEqual({ state: 'posted', url: 'https://www.youtube.com/shorts/p1' });
    expect(by('ready').youtube).toEqual({ state: 'staged' });
    expect(by('old-org').youtube).toEqual({ state: 'not-staged' });
  });

  it('a link already written in the article counts as posted', () => {
    expect(by('in-index').youtube).toEqual({ state: 'posted', url: 'https://www.youtube.com/watch?v=d8CqyKoBFto' });
  });

  it('links a reviewable row to its YouTube review, otherwise to the article preview', () => {
    expect(by('ready').href).toBe('/admin/catalog/ready');
    expect(by('posted').href).toBe('/admin/catalog/posted');
    expect(by('old-org').href).toBe('/admin/preview/old-org');
  });

  // The header counts every video on YouTube, a scheduled article's too (stop-repeating-yourself went up before its
  // date), beside how many live articles have one and how many videos wait for review.
  it('counts every article on YouTube, the live ones on YouTube, and the staged videos', () => {
    const withScheduled = catalogRows({
      articles: [A('early', '2026-12-07', 'sensei', 'd8CqyKoBFto'), A('ready', '2026-11-20'), A('old', '2026-11-12')],
      links: [], staged: [staged('ready')], schedule: [], today: '2026-11-28',
    });
    expect(catalogCounts(withScheduled)).toEqual({ articles: 3, onYouTube: 1, live: 2, liveOnYouTube: 0, staged: 1 });
    expect(catalogCounts(rows)).toEqual({ articles: 5, onYouTube: 2, live: 4, liveOnYouTube: 2, staged: 1 });
  });
});

describe('the public catalog', () => {
  const links: LinkRow[] = [
    { slug: 'live', channel: 'youtube', url: 'https://www.youtube.com/shorts/l', external_id: 'l', posted_at: '' },
    { slug: 'scheduled', channel: 'youtube', url: 'https://www.youtube.com/shorts/s', external_id: 's', posted_at: '' },
  ];

  it('names the links of live articles only, so a scheduled article stays unannounced', () => {
    expect(publicLinks(links, new Set(['live']))).toEqual({ live: { youtube: 'https://www.youtube.com/shorts/l' } });
  });

  it('answers JSON any site may read, cached briefly', async () => {
    const res = catalogResponse(publicLinks(links, new Set(['live'])));
    expect(res.headers.get('content-type')).toBe('application/json');
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    expect(res.headers.get('cache-control')).toMatch(/max-age=\d+/);
    expect(await res.json()).toEqual({ live: { youtube: 'https://www.youtube.com/shorts/l' } });
  });
});
